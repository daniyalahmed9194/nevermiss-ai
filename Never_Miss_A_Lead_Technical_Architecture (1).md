# "Never Miss a Lead" — Technical Architecture & Build Plan

---

## 1. Purpose (Concise)

A missed inbound call to a small business (HVAC, law firm, dental, med spa) is a lead that, in most cases, goes to a competitor within minutes. This system automatically detects a missed call, texts the caller back within ~60 seconds, runs an AI-driven SMS conversation to understand their need and push them toward booking, and notifies the business owner — with zero manual work on the client's end after a one-time 15-minute setup.

**How it helps the client:**
- Recovers revenue that was previously lost silently (no call = no follow-up, ever, in most small shops today)
- Feels instant and "high-tech" to the customer without the business hiring a receptionist
- Requires no new hardware, no new app, no training — it rides on their existing business number
- Gives the owner a live feed of leads instead of a voicemail box nobody checks

**How it helps you (the builder):** one core engine, reused across every niche, with only the "wrapper" (system prompt, intake questions, script) swapped per vertical — so v1 built for HVAC becomes a Law Firm product in hours, not weeks.

---

## 2. The End Product — What You're Actually Building

Think of this as three layers. Build them in this order and nothing above line 1 ever needs rework when you add a new niche.

```
┌─────────────────────────────────────────────┐
│  LAYER 3 — Niche Wrapper (per vertical)      │  ← swappable config
│  system prompt, question tree, booking rules │
├─────────────────────────────────────────────┤
│  LAYER 2 — Client Config (per customer)      │  ← swappable data
│  business hours, services, pricing, owner #  │
├─────────────────────────────────────────────┤
│  LAYER 1 — Core Engine (built once)          │  ← never touched again
│  call detection → SMS → AI → booking → alert │
└─────────────────────────────────────────────┘
```

If you build Layer 1 correctly, Layers 2 and 3 are just JSON/database rows, not code changes. This is the single most important architectural decision — design the core engine so a new niche or new client is a config insert, not a redeploy.

### 2.1 Core Engine Components

1. **Call Detection Service** — listens for missed-call events on the client's business number
2. **SMS Conversation Engine** — an AI agent that texts the caller, asks questions, extracts intent, and drives toward booking
3. **Booking/Scheduling Layer** — either a calendar link handoff or a "collected preferred time → owner confirms" flow
4. **Owner Notification Service** — real-time alert (SMS/email/push) when a lead comes in or books
5. **Lead/Conversation Store** — every call, text thread, and outcome logged per client
6. **Client Config Store** — the per-business and per-niche settings that shape the AI's behavior
7. **Admin Dashboard (v1 can skip — see Section 5)** — where you (or eventually the client) view leads

---

## 3. How the Missed-Call Trigger Actually Works

This is the part people get wrong first, so let's be precise about the phone infrastructure — because "Apple SMS" and "mobile SMS apps" are not things you integrate with directly. Here's what's real:

### 3.1 You do NOT integrate with iMessage / the client's personal phone app

You cannot programmatically hook into a business owner's physical iPhone Messages app or iMessage. There is no API for that, and there shouldn't be — it's a private, sandboxed OS feature. What you actually do instead:

**You provision a dedicated business SMS/voice number (via Twilio) that becomes (or forwards from) the number the client already advertises.**

Two implementation paths for the client's existing number:

| Approach | How it works | Pros | Cons |
|---|---|---|---|
| **A. Call forwarding (recommended for v1)** | Client keeps their existing number/carrier. They set up "forward if unanswered / busy / after N rings" to your Twilio number. | Zero disruption, no porting, works with any carrier, done in 5 min by the client on their phone | Client's outbound Caller ID stays the same; only *inbound missed calls* route to you |
| **B. Full number port to Twilio** | Client's number is fully migrated to Twilio; Twilio becomes their real business line | Total control, can also power the AI voice layer later (v2) | Bigger ask, porting takes days, riskier to sell early |

**v1 build decision: go with Approach A (conditional call forwarding).** It's the lowest-friction ask during onboarding and is exactly what most "missed call text back" competitors do under the hood.

### 3.2 The actual trigger mechanism

1. Customer calls the client's business number.
2. Client doesn't answer within N rings (or line is busy, or after-hours).
3. Carrier-level conditional forwarding kicks in and routes the call to your **Twilio number**.
4. Twilio receives the call and fires a **webhook** to your backend (a `voice` webhook hitting your API, e.g. `POST /twilio/voice-status`).
5. Your backend responds with TwiML — you can either:
   - Immediately play a short message ("Thanks for calling — we'll text you right now") and hang up, or
   - Let it ring through to voicemail on Twilio (optional, not needed for v1)
6. In parallel, your backend captures the call metadata from the webhook payload:
   - `From` (caller's phone number — this is your lead's contact)
   - `To` (which client number was called — tells you *which client* this lead belongs to)
   - `CallStatus` (no-answer / busy / failed)
   - `CallDuration`, timestamp
7. Your backend immediately triggers the **first outbound SMS** to the `From` number via the Twilio Messaging API, using that client's Layer 3/2 config.

This is the entire "how do we fetch info from the call" answer: **you don't need call *content*, you only need call *metadata*** — who called, which business they called, and that it went unanswered. That's enough to start the SMS thread. You are not transcribing the call or doing voice AI in v1.

### 3.3 Why Twilio specifically

- Native missed-call/status webhooks out of the box
- One platform for both voice number provisioning AND SMS sending — no need to stitch two vendors together
- A2P 10DLC registration (required by US carriers for business SMS at scale) is handled through Twilio's compliance flow
- Per-client number provisioning is a simple API call, which matters a lot once you're managing 10+ clients

---

## 4. The SMS Conversation Engine (The "AI Part")

This is Layer 1 + Layer 3 working together. Two things happen the moment the missed-call webhook fires:

### 4.1 Message 1 — Instant acknowledgment (not AI-generated, template-based)

Sent within seconds, before any AI reasoning, so the customer feels the instant response:

> "Hi! Sorry we missed your call — this is [Business Name]. What can we help you with today?"

Keep this templated (not an LLM call) so latency is near-zero and reliability is 100%. Speed here is the entire value proposition.

### 4.2 Message 2 onward — AI-driven conversation

When the customer replies, **that inbound SMS also hits a Twilio webhook** (`POST /twilio/sms-inbound`), and now your AI conversation engine takes over.

**Conversation design (this is your Level 2 agent, refined per your last conversation):**

Instead of a rigid multiple-choice script, the agent:
1. Reads the customer's free-text reply
2. Extracts the **problem/intent** (keyword + entity extraction via the LLM itself — no separate NLP pipeline needed, just a well-structured prompt)
3. Asks a **targeted follow-up** based on what was extracted, not a generic next question
4. Repeats until it has enough info to either (a) hand off a booking action or (b) flag for the owner to call back personally

**Minimum information the agent needs to extract before booking, per niche:**

| Niche | Must-extract fields |
|---|---|
| HVAC | Problem type (no cooling/heating, leak, noise, install quote), urgency (same-day vs flexible), address/service area, unit age if known |
| Law Firm | Case type (family, injury, criminal, etc.), urgency/deadline, whether they've spoken to another attorney, best callback time |
| Dental | New vs existing patient, reason (pain, cleaning, cosmetic), insurance y/n, preferred day/time |
| Med Spa | Service interest (injectables, laser, facial, etc.), first-time vs returning, preferred day/time |

This table **is** your Layer 3 wrapper — it's config data, not code. Each niche gets a JSON block like:

```json
{
  "niche": "hvac",
  "required_fields": ["problem_type", "urgency", "service_address", "unit_age"],
  "system_prompt": "You are a friendly dispatcher for {business_name}, an HVAC company...",
  "booking_trigger": "all_required_fields_collected",
  "escalation_keywords": ["emergency", "gas smell", "no heat", "flooding"]
}
```

### 4.3 Booking handoff (v1 — keep this simple)

Two viable v1 approaches, pick ONE to start:

- **Calendar-link handoff:** once required fields are collected, the agent sends a scheduling link (Calendly/Cal.com) pre-filled with what it knows. Fastest to build.
- **Manual confirm:** the agent collects 2-3 preferred time windows via text, notifies the owner with a summary, and the owner confirms by replying. Zero third-party scheduling dependency, but slightly more manual.

**Recommendation: manual confirm for v1.** It avoids a calendar-integration dependency in week one and still feels white-glove to the client. Add calendar-link automation as a fast-follow.

### 4.4 Owner notification

The moment the agent has a qualified lead (or hits an escalation keyword like "emergency"), fire an owner alert via SMS (and optionally email):

> "🔥 New lead from [caller number]: AC not cooling, wants same-day service, address: [X]. Full convo: [link]."

This is a second, separate Twilio-send from a business-facing number or the same number — your choice — but architecturally it's just another outbound message triggered by an event (fields-complete or escalation-keyword-matched), not a new subsystem.

---

## 5. System Architecture (v1, Path B — full custom, no GHL)

```
Client's Phone Number
        │ (conditional forward on no-answer)
        ▼
   Twilio Number (per client)
        │
        ├── Voice webhook ──► Your Backend API ──► logs call, triggers Msg 1 (template)
        │
        └── SMS webhook ─────► Your Backend API
                                     │
                                     ├─► Load Client Config (Layer 2) + Niche Wrapper (Layer 3)
                                     │
                                     ├─► Call Claude/LLM API with conversation history + system prompt
                                     │
                                     ├─► Store turn in Conversation DB
                                     │
                                     ├─► If required_fields complete → trigger booking flow + owner alert
                                     │
                                     └─► Send AI reply via Twilio Messaging API
```

**Suggested stack:**

| Component | Recommendation | Why |
|---|---|---|
| Backend | Node.js (Express/Fastify) or Python (FastAPI) | Whichever you're faster in — this is a webhook-driven CRUD app, not exotic |
| Database | Postgres | Relational fits Clients → Conversations → Messages cleanly; easy to add niches as rows not schemas |
| AI | Claude API (Sonnet-class) | Strong instruction-following for the extraction + conversation task; you already have the config/prompt pattern from Layer 3 |
| SMS/Voice | Twilio | Covered in Section 3.3 |
| Hosting | Railway / Render / Fly.io for v1 | Fast to ship, don't over-engineer infra for a 1-week build |
| Scheduling (fast-follow) | Cal.com API | Open-source-friendly, easy embed/link generation |

**Data model (minimum viable):**

- `clients` — id, business_name, niche, twilio_number, owner_phone, business_hours, config_json
- `niche_wrappers` — niche, system_prompt_template, required_fields, escalation_keywords
- `leads` — id, client_id, caller_number, status (new/in_progress/qualified/booked/lost), created_at
- `messages` — id, lead_id, direction (in/out), body, timestamp
- `bookings` — id, lead_id, preferred_times, confirmed_time, status

This schema is deliberately niche-agnostic — `niche_wrappers` is the only place vertical-specific logic lives, which is what lets you launch Law Firm or Dental without touching `clients`, `leads`, `messages`, or `bookings`.

---

## 6. Build Order (to avoid rework)

Build in this exact sequence — each step is usable/demoable on its own, and nothing later forces you to rebuild something earlier:

1. **Twilio number provisioning + webhook skeleton** — prove you can receive a missed-call webhook and log it
2. **Message 1 (templated instant reply)** — prove the "we saw you called" text fires reliably and fast
3. **Inbound SMS webhook + raw AI reply (no config yet)** — prove the LLM conversation loop works end-to-end with one hardcoded HVAC prompt
4. **Client Config table (Layer 2)** — move business name, hours, owner phone out of hardcoded values into DB rows
5. **Niche Wrapper table (Layer 3)** — move the system prompt + required_fields out of hardcoded values into DB rows; this is the moment your engine becomes multi-niche
6. **Required-field extraction + completion trigger** — the agent now knows when it has "enough" to act
7. **Manual-confirm booking flow + owner alert** — the actual conversion event
8. **Second niche wrapper (Law Firm) as a config-only test** — if this requires code changes, go back and fix Step 5's abstraction before selling to anyone

Steps 1–3 prove the pipeline. Steps 4–5 are what make this a *product* instead of a one-off script. Step 8 is your validation checkpoint that the wrapper architecture actually works before you scale past HVAC.

---

## 7. What's Deliberately Out of Scope for v1

- Voice AI / live call answering (that's Level 3, future upsell)
- Full knowledge base per client (15-min intake form is enough for Layer 2 config)
- Client-facing dashboard (you can view leads via DB/admin tool for the first several clients)
- Calendar auto-booking (manual confirm first, automate once demand justifies it)
- Number porting (start with call forwarding only)

Keeping these out is what makes the 1-week timeline realistic — every one of them is an additive layer on top of a working core, not a prerequisite for it.

---

## 8. Testing From Pakistan With a US Client — Twilio Logistics

Twilio is not restricted by geography — you can sign up, fund, and build from Pakistan with no issue. What matters is understanding the *testing* account vs the *going-live* account, since they behave differently.

### 8.1 What works immediately, no restrictions

- Signing up from Pakistan — no location gating
- Funding via international credit/debit card
- Buying a US local number from a Pakistan-based account
- Full dev/testing on a **free trial account**

### 8.2 Twilio's free tier — how it actually works (not a Stripe-style sandbox)

- **No credit card required to start.**
- It is **not** a fake-money sandbox the way Stripe test mode is. Twilio's trial gives you **product-specific free units** (e.g., a set number of free SMS messages and free voice minutes) rather than a shared dollar balance — it's a real account with small real usage caps.
- **Trial accounts expire after 30 days.**
- **Before you can even buy a number, you must add a Verified Caller ID** — your own phone number, verified via OTP. All outbound trial SMS can only go to numbers you've manually verified this way. In practice: for the entire dev phase, you (or a friend) are the "test customer."
- Twilio also provides a **Virtual Phone** inside the console — a simulated device with its own number — so you can send/receive test messages without even needing a second real phone.

**Net effect: the entire engineering build (call trigger → SMS webhook → AI conversation → config layers → booking/alert) is achievable at $0**, aside from small Claude API token costs during dev. Real Twilio spend only begins once you're testing with an actual client's number and real customer traffic.

### 8.3 Going live with a real US client (where cost + compliance start)

- Requires a **paid account** (trial accounts cannot register for A2P 10DLC)
- Requires **A2P 10DLC registration** before sending automated SMS to US consumers at any real volume — carrier review typically takes 10–15 days, so start this the moment you sign a client, not after
- The "Sole Proprietor" fast-track registration path is **US/Canada-residents only** — as a Pakistan-based builder, you'll register the compliance profile under **your client's business identity** (their legal business name + EIN), since they are the actual "brand" sending messages to their own customers
- At scale (multiple clients), look at Twilio's **ISV (Independent Software Vendor) onboarding path** — you register once as the platform, then onboard each client's brand under that relationship with lighter per-client friction, matching your agency/reseller model
- Ongoing cost per live client is small and usage-based: roughly $1–2/month number rental plus fractions of a cent per SMS/minute — not a large upfront cost

---

## 9. Phased Dev Roadmap (Cost-Zero Until Real-Client Launch)

**Phase 0 — Setup (Day 1, $0)**
- Create Twilio trial account (no card needed)
- Verify your own number as Caller ID
- Grab a free Twilio trial number
- Stand up backend skeleton (Node/Python) and expose it locally via `ngrok` / `Cloudflare Tunnel` (free) so Twilio can reach it without deploying anywhere yet

**Phase 1 — Prove the trigger pipeline (Days 2–3, $0)**
- Point the trial number's Voice webhook at `/twilio/voice-status`
- Call it from your own phone, let it ring out → confirm the missed-call webhook payload is received and logged
- Send the templated Message 1 ("sorry we missed you") back to your own verified number
- This validates the entire Section 3 trigger mechanism, for free

**Phase 2 — AI conversation loop (Days 3–5, ~$0 + small Claude API cost)**
- Wire the inbound SMS webhook `/twilio/sms-inbound`
- Hardcode one HVAC system prompt, no config tables yet
- Text the trial number from your own phone; confirm the AI extracts intent and replies correctly

**Phase 3 — Client Config + Niche Wrapper tables (Days 5–7, $0)**
- Move business name/hours/owner phone into the `clients` table
- Move system prompt/required_fields into the `niche_wrappers` table
- Re-run the same test conversation, now fully DB-driven instead of hardcoded

**Phase 4 — Booking + owner alert (Days 7–8, $0)**
- Build the manual-confirm flow: agent collects preferred times, texts a summary to "owner" (still your own verified number in testing)
- Completes the full end-to-end loop, still entirely inside free trial units

**Phase 5 — Second niche wrapper sanity check (Days 8–9, $0)**
- Swap in a Law Firm config and re-run the same conversation
- Validates the Layer 3 abstraction actually holds up as config-only, before any real spend

**Phase 6 — Upgrade only when a real client is ready (cost begins here)**
- Add a payment method, fund a small balance
- Buy a real US local number for that client
- Kick off A2P 10DLC registration under the client's business identity immediately (10–15 day carrier review)
- Ongoing spend from this point is small and usage-based, not a large upfront cost
