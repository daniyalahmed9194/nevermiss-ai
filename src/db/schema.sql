-- Never Miss a Lead — Database Schema

CREATE TABLE IF NOT EXISTS clients (
    id SERIAL PRIMARY KEY,
    business_name VARCHAR(255) NOT NULL,
    niche VARCHAR(100) NOT NULL,
    channel VARCHAR(20) DEFAULT 'sms' CHECK (channel IN ('sms', 'whatsapp')),
    twilio_number VARCHAR(20),
    whatsapp_phone_number_id VARCHAR(255),
    owner_phone VARCHAR(20) NOT NULL,
    owner_email VARCHAR(255),
    business_hours JSONB DEFAULT '{"mon":"9:00-17:00","tue":"9:00-17:00","wed":"9:00-17:00","thu":"9:00-17:00","fri":"9:00-17:00","sat":"closed","sun":"closed"}',
    config_json JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS niche_wrappers (
    id SERIAL PRIMARY KEY,
    niche VARCHAR(100) UNIQUE NOT NULL,
    system_prompt_template TEXT NOT NULL,
    required_fields JSONB NOT NULL,
    escalation_keywords JSONB DEFAULT '[]',
    booking_message_template TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(id),
    caller_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'new' CHECK (status IN ('new','in_progress','qualified','booked','lost')),
    extracted_fields JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    lead_id INTEGER REFERENCES leads(id),
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound','outbound')),
    body TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    lead_id INTEGER REFERENCES leads(id),
    preferred_times JSONB,
    confirmed_time TIMESTAMP,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled')),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_leads_client_id ON leads(client_id);
CREATE INDEX idx_leads_caller_number ON leads(caller_number);
CREATE INDEX idx_messages_lead_id ON messages(lead_id);
CREATE INDEX idx_bookings_lead_id ON bookings(lead_id);
