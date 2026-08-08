require('dotenv').config();
const bcrypt = require('bcrypt');
const { sequelize, Client, NicheWrapper, Lead, Message } = require('../src/models');

async function seed() {
  try {
    await sequelize.authenticate();
    console.log('Database connected.');

    await sequelize.sync({ alter: true });
    console.log('Tables synced.');

    // Seed niche wrappers
    const niches = [
      {
        niche: 'hvac',
        system_prompt_template: "You are a friendly, professional dispatcher for {business_name}, an HVAC company. Your job is to understand the customer's HVAC problem, determine urgency, and collect their service address so the team can schedule a visit. Be warm but efficient. Do not provide pricing or technical advice — just gather the information needed to book a service call. If the customer mentions an emergency (gas smell, no heat in freezing weather, flooding), immediately flag it as urgent.",
        required_fields: ['problem_type', 'urgency', 'service_address'],
        escalation_keywords: ['emergency', 'gas smell', 'gas leak', 'no heat', 'flooding', 'carbon monoxide', 'co detector'],
        booking_message_template: "Great — I have everything I need to get a technician out to you. Let me pass this to the {business_name} team and they'll confirm your appointment shortly.",
      },
      {
        niche: 'law_firm',
        system_prompt_template: "You are a professional, empathetic intake coordinator for {business_name}, a law firm. Your job is to understand what kind of legal matter the caller needs help with, determine if there are any urgent deadlines, and find the best time for an attorney to call them back. Be reassuring but do not give legal advice. Maintain strict confidentiality in tone. If the caller mentions an arrest, active court date, or restraining order, flag as urgent immediately.",
        required_fields: ['case_type', 'urgency', 'callback_time'],
        escalation_keywords: ['arrested', 'court date tomorrow', 'restraining order', 'emergency custody', 'detained', 'jail'],
        booking_message_template: "Thank you for sharing that with us. I'm going to pass this along to one of our attorneys at {business_name}. They'll reach out to you at your preferred time.",
      },
      {
        niche: 'dental',
        system_prompt_template: "You are a friendly front desk coordinator for {business_name}, a dental practice. Your job is to find out if the caller is a new or existing patient, what they need (pain, cleaning, cosmetic work), whether they have insurance, and when they'd like to come in. Be warm and put them at ease. If they mention severe pain or a dental emergency, flag as urgent.",
        required_fields: ['patient_type', 'reason', 'insurance', 'preferred_time'],
        escalation_keywords: ['severe pain', 'knocked out tooth', 'swelling', "bleeding won't stop", 'dental emergency', 'abscess'],
        booking_message_template: "I've got all the details. Let me check availability with the {business_name} team and we'll get back to you shortly to confirm your appointment.",
      },
      {
        niche: 'med_spa',
        system_prompt_template: "You are a warm, knowledgeable receptionist for {business_name}, a medical spa. Your job is to find out what service the caller is interested in (injectables, laser treatments, facials, body contouring, etc.), whether they're a new or returning client, and when they'd like to come in. Be inviting and professional. Do not provide medical advice or pricing — just gather enough to book a consultation.",
        required_fields: ['service_interest', 'patient_type', 'preferred_time'],
        escalation_keywords: ['allergic reaction', 'swelling after treatment', 'emergency', 'adverse reaction'],
        booking_message_template: "Wonderful — I have everything I need. The {business_name} team will reach out shortly to confirm your appointment. We look forward to seeing you!",
      },
    ];

    for (const niche of niches) {
      await NicheWrapper.findOrCreate({
        where: { niche: niche.niche },
        defaults: niche,
      });
    }
    console.log('Niche wrappers seeded.');

    const bobHash = await bcrypt.hash('bob123', 10);
    const ahmedHash = await bcrypt.hash('ahmed123', 10);
    const adminHash = await bcrypt.hash('admin123', 10);

    // Seed sample HVAC client
    const [bobClient] = await Client.findOrCreate({
      where: { business_name: "Bob's HVAC" },
      defaults: {
        business_name: "Bob's HVAC",
        niche: 'hvac',
        twilio_number: '+15551234567',
        owner_phone: '+15559876543',
        owner_email: 'bob@bobshvac.com',
        business_hours: {
          mon: '8:00-18:00', tue: '8:00-18:00', wed: '8:00-18:00',
          thu: '8:00-18:00', fri: '8:00-18:00', sat: '9:00-14:00', sun: 'closed',
        },
        config_json: { service_area: 'Springfield metro area', response_time: 'same-day available' },
        dashboard_username: 'bob',
        dashboard_password_hash: bobHash,
        role: 'client',
      },
    });
    await bobClient.update({ dashboard_username: 'bob', dashboard_password_hash: bobHash, role: 'client' });
    console.log("Sample client (Bob's HVAC) seeded.");

    // Seed sample WhatsApp client (Pakistan)
    const [ahmedClient] = await Client.findOrCreate({
      where: { business_name: 'Dr. Ahmed Dental Clinic' },
      defaults: {
        business_name: 'Dr. Ahmed Dental Clinic',
        niche: 'dental',
        channel: 'whatsapp',
        whatsapp_phone_number_id: '1324949944026078',
        owner_phone: '+923001234567',
        owner_email: 'dr.ahmed@clinic.pk',
        business_hours: {
          mon: '10:00-18:00', tue: '10:00-18:00', wed: '10:00-18:00',
          thu: '10:00-18:00', fri: '10:00-18:00', sat: '10:00-14:00', sun: 'closed',
        },
        config_json: { location: 'Lahore', languages: ['English', 'Urdu'] },
        dashboard_username: 'ahmed',
        dashboard_password_hash: ahmedHash,
        role: 'client',
      },
    });
    await ahmedClient.update({ dashboard_username: 'ahmed', dashboard_password_hash: ahmedHash, role: 'client' });
    console.log("Sample WhatsApp client (Dr. Ahmed Dental Clinic) seeded.");

    // Seed admin user
    const [adminClient] = await Client.findOrCreate({
      where: { business_name: 'NeverMiss AI Admin' },
      defaults: {
        business_name: 'NeverMiss AI Admin',
        niche: 'hvac',
        owner_phone: '+10000000000',
        dashboard_username: 'admin',
        dashboard_password_hash: adminHash,
        role: 'admin',
        active: true,
      },
    });
    await adminClient.update({ dashboard_username: 'admin', dashboard_password_hash: adminHash, role: 'admin' });
    console.log('Admin user seeded.');

    // Seed demo law firm client (same WhatsApp number, inactive by default)
    await Client.findOrCreate({
      where: { business_name: 'Hassan & Associates Law Firm' },
      defaults: {
        business_name: 'Hassan & Associates Law Firm',
        niche: 'law_firm',
        channel: 'whatsapp',
        whatsapp_phone_number_id: process.env.META_PHONE_NUMBER_ID,
        owner_phone: '+923134139194',
        owner_email: 'hassan@hassanlaw.pk',
        active: false,
        business_hours: {
          mon: '9:00-17:00', tue: '9:00-17:00', wed: '9:00-17:00',
          thu: '9:00-17:00', fri: '9:00-13:00', sat: 'closed', sun: 'closed',
        },
        config_json: { location: 'Lahore', languages: ['English', 'Urdu'], specializations: ['Family Law', 'Criminal Defense', 'Corporate Law'] },
      },
    });
    console.log('Demo WhatsApp client (Hassan & Associates Law Firm) seeded.');

    // Seed sample leads and messages for Bob's HVAC
    const [bobLead1] = await Lead.findOrCreate({
      where: { client_id: bobClient.id, caller_number: '+15551110001' },
      defaults: {
        client_id: bobClient.id,
        caller_number: '+15551110001',
        status: 'in_progress',
        extracted_fields: { problem_type: 'AC not cooling', urgency: 'moderate' },
      },
    });

    const bobLead1Messages = [
      { lead_id: bobLead1.id, direction: 'outbound', body: "Hi! Thanks for reaching out to Bob's HVAC. Sorry we missed your call! How can we help you today?" },
      { lead_id: bobLead1.id, direction: 'inbound', body: 'My AC stopped cooling. Its been really hot and the house is getting uncomfortable.' },
      { lead_id: bobLead1.id, direction: 'outbound', body: "I'm sorry to hear that! That sounds really uncomfortable. Can you tell me how urgent this is — is it a complete breakdown or is it just not cooling as well as usual?" },
      { lead_id: bobLead1.id, direction: 'inbound', body: 'Its still blowing air but not cold. Been like this for 2 days.' },
      { lead_id: bobLead1.id, direction: 'outbound', body: "Got it — so it's blowing warm air. That's usually fixable! Could you share your service address so we can schedule a technician to come take a look?" },
    ];

    for (const msg of bobLead1Messages) {
      await Message.findOrCreate({
        where: { lead_id: msg.lead_id, body: msg.body },
        defaults: msg,
      });
    }

    const [bobLead2] = await Lead.findOrCreate({
      where: { client_id: bobClient.id, caller_number: '+15551110002' },
      defaults: {
        client_id: bobClient.id,
        caller_number: '+15551110002',
        status: 'qualified',
        extracted_fields: { problem_type: 'Furnace making noise', urgency: 'high', service_address: '742 Evergreen Terrace' },
      },
    });

    const bobLead2Messages = [
      { lead_id: bobLead2.id, direction: 'outbound', body: "Hi! Thanks for reaching out to Bob's HVAC. How can we help?" },
      { lead_id: bobLead2.id, direction: 'inbound', body: 'My furnace is making a loud banging noise and I smell something weird.' },
      { lead_id: bobLead2.id, direction: 'outbound', body: "That definitely needs attention! Can you describe the smell — is it like gas or something burning?" },
      { lead_id: bobLead2.id, direction: 'inbound', body: 'More like burning. Not gas. Address is 742 Evergreen Terrace.' },
      { lead_id: bobLead2.id, direction: 'outbound', body: "Thank you. I've flagged this as urgent and our team will reach out shortly to schedule a same-day visit." },
    ];

    for (const msg of bobLead2Messages) {
      await Message.findOrCreate({
        where: { lead_id: msg.lead_id, body: msg.body },
        defaults: msg,
      });
    }

    // Seed sample leads and messages for Dr. Ahmed
    const [ahmedLead1] = await Lead.findOrCreate({
      where: { client_id: ahmedClient.id, caller_number: '+923211234567' },
      defaults: {
        client_id: ahmedClient.id,
        caller_number: '+923211234567',
        status: 'in_progress',
        extracted_fields: { patient_type: 'new', reason: 'teeth cleaning' },
      },
    });

    const ahmedLead1Messages = [
      { lead_id: ahmedLead1.id, direction: 'outbound', body: 'Assalam u Alaikum! Thank you for contacting Dr. Ahmed Dental Clinic. How can we help you today?' },
      { lead_id: ahmedLead1.id, direction: 'inbound', body: 'Hi, I want to book an appointment for teeth cleaning. Im a new patient.' },
      { lead_id: ahmedLead1.id, direction: 'outbound', body: 'Welcome! We would love to help you with that. Do you have dental insurance, and when would be a convenient time for you to come in?' },
    ];

    for (const msg of ahmedLead1Messages) {
      await Message.findOrCreate({
        where: { lead_id: msg.lead_id, body: msg.body },
        defaults: msg,
      });
    }

    console.log('Sample leads and messages seeded.');
    console.log('Seeding complete!');
  } catch (err) {
    console.error('Seeding error:', err.message);
  } finally {
    await sequelize.close();
  }
}

seed();
