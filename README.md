# NeverMiss AI

Missed-call text-back automation for small businesses. Detects missed calls, instantly texts the caller, runs an AI-driven conversation to qualify the lead, and notifies the business owner — zero manual work after setup.

**Two markets, one engine:**
- **US** — SMS/Voice via Twilio
- **Pakistan** — WhatsApp via Meta Cloud API

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│  LAYER 3 — Niche Wrapper (per vertical)          │  ← swappable config
│  system prompt, question tree, booking rules     │
├─────────────────────────────────────────────────┤
│  LAYER 2 — Client Config (per customer)          │  ← swappable data
│  business hours, services, pricing, owner #      │
├─────────────────────────────────────────────────┤
│  LAYER 1 — Core Engine (built once)              │  ← never touched again
│  message handling → AI → booking → owner alert   │
└─────────────────────────────────────────────────┘
```

Adding a new niche (dental, law firm, med spa) = a database insert, not a code change.
Adding a new client = a database insert, not a code change.

---

## Project Structure

```
src/
├── core/                              # Shared engine (platform-agnostic)
│   ├── conversationEngine.js          # AI conversation logic, field extraction, escalation
│   ├── leadManager.js                 # Create/find leads, save messages
│   ├── bookingService.js              # Booking flow (channel-aware)
│   └── notifier.js                    # Owner alerts (channel-aware)
│
├── transports/                        # Platform-specific code
│   ├── index.js                       # getSender('sms' | 'whatsapp') registry
│   ├── twilio/                        # US market
│   │   ├── routes.js                  # POST /twilio/voice, POST /twilio/sms
│   │   ├── sender.js                  # sendSMS(), generateTwiML()
│   │   └── webhookParser.js           # Normalize Twilio webhook payloads
│   └── whatsapp/                      # Pakistan market
│       ├── routes.js                  # GET & POST /whatsapp/webhook
│       ├── sender.js                  # sendWhatsApp(), sendTemplate()
│       └── webhookParser.js           # Normalize Meta webhook payloads
│
├── models/                            # Sequelize models
│   ├── Client.js                      # Business client (channel, niche, config)
│   ├── NicheWrapper.js                # Per-vertical AI config
│   ├── Lead.js                        # Incoming leads
│   ├── Message.js                     # Conversation messages
│   ├── Booking.js                     # Booking records
│   └── index.js                       # Associations
│
├── config/
│   └── database.js                    # Sequelize/Postgres connection
│
├── routes/
│   └── health.js                      # GET /health
│
└── index.js                           # Express app entry point

scripts/
├── initDb.js                          # Run raw SQL schema
└── seed.js                            # Seed niche wrappers + sample clients
```

---

## How It Works

### SMS Flow (US — Twilio)

```
Customer calls business → no answer → call forwards to Twilio number
    │
    ▼
Twilio webhook → POST /twilio/voice
    │
    ├── Plays "Thanks for calling, we'll text you now"
    ├── Creates lead in database
    └── Sends instant SMS: "Sorry we missed your call..."
    
Customer replies via SMS → POST /twilio/sms
    │
    ▼
Core Engine processes message
    │
    ├── Extracts fields (problem type, urgency, address, etc.)
    ├── Checks for escalation keywords (emergency, gas leak, etc.)
    ├── Generates AI response with targeted follow-up
    └── When all required fields collected → booking flow + owner alert
```

### WhatsApp Flow (Pakistan — Meta Cloud API)

```
Customer sends WhatsApp message to business number
    │
    ▼
Meta webhook → POST /whatsapp/webhook
    │
    ▼
Same Core Engine processes message
    │
    ├── Same field extraction
    ├── Same escalation detection
    ├── Same AI response logic
    └── Same booking + owner notification
```

The only difference is the transport layer — the core engine never knows whether it's handling SMS or WhatsApp.

---

## Data Model

```
clients
├── id, business_name, niche
├── channel ('sms' | 'whatsapp')
├── twilio_number                      # For SMS clients
├── whatsapp_phone_number_id           # For WhatsApp clients
├── owner_phone, owner_email
├── business_hours (JSONB)
└── config_json (JSONB)

niche_wrappers
├── niche (unique)
├── system_prompt_template
├── required_fields (JSONB)
├── escalation_keywords (JSONB)
└── booking_message_template

leads
├── id, client_id, caller_number
├── status (new → in_progress → qualified → booked/lost)
└── extracted_fields (JSONB)

messages
├── id, lead_id
├── direction (inbound/outbound)
└── body

bookings
├── id, lead_id
├── preferred_times (JSONB)
├── confirmed_time
└── status (pending → confirmed/cancelled)
```

---

## Supported Niches

Each niche is a database row with its own system prompt, required fields, and escalation keywords:

| Niche | Required Fields | Escalation Keywords |
|-------|----------------|-------------------|
| **HVAC** | problem_type, urgency, service_address | emergency, gas smell, gas leak, no heat, flooding |
| **Law Firm** | case_type, urgency, callback_time | arrested, court date tomorrow, restraining order |
| **Dental** | patient_type, reason, insurance, preferred_time | severe pain, knocked out tooth, dental emergency |
| **Med Spa** | service_interest, patient_type, preferred_time | allergic reaction, adverse reaction |

Adding a new niche = inserting a row into `niche_wrappers`. No code changes.

---

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL
- Twilio account (for US SMS) and/or Meta Business account (for WhatsApp)

### Installation

```bash
git clone <repo-url>
cd nevermiss-ai
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

```env
# Server
PORT=3000

# PostgreSQL
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/nevermiss

# Twilio (US market)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

# Meta WhatsApp Business API (Pakistan market)
META_ACCESS_TOKEN=
META_APP_SECRET=
META_VERIFY_TOKEN=nevermiss_verify_2026
META_PHONE_NUMBER_ID=

# Claude API
CLAUDE_API_KEY=
```

### Database Setup

```bash
# Option 1: Let Sequelize auto-sync (development)
npm start

# Option 2: Run raw SQL schema
npm run db:init

# Seed sample data (niche wrappers + test clients)
npm run db:seed
```

### Running

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

### Exposing for Webhooks (Development)

```bash
# In a separate terminal
ngrok http 3000
```

Then set the ngrok URL in:
- **Twilio Console** → Phone Number → Voice/SMS webhook URLs
- **Meta Developer Portal** → WhatsApp → Configure Webhooks → Callback URL

---

## API Endpoints

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Server health check |

### Twilio (US SMS)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/twilio/voice` | Missed call webhook |
| POST | `/twilio/sms` | Inbound SMS webhook |

### WhatsApp (Pakistan)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/whatsapp/webhook` | Meta webhook verification |
| POST | `/whatsapp/webhook` | Inbound WhatsApp messages |

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Backend | Node.js + Express |
| Database | PostgreSQL + Sequelize ORM |
| SMS/Voice | Twilio API |
| WhatsApp | Meta Cloud API |
| AI (planned) | Claude API |
| HTTP Client | Axios |
