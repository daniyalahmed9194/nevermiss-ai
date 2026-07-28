const { Client, NicheWrapper, Lead, Message } = require('../models');
const { sendSMS, generateTwiML } = require('./twilioClient');

async function handleMissedCall(webhookData) {
  const callerNumber = webhookData.From;
  const twilioNumber = webhookData.To || webhookData.Called;

  console.log(`[MISSED CALL] From: ${callerNumber} To: ${twilioNumber}`);

  const client = await Client.findOne({
    where: { twilio_number: twilioNumber, active: true },
    include: [NicheWrapper],
  });

  if (!client) {
    console.log(`[WARN] No client found for Twilio number: ${twilioNumber}`);
    return generateTwiML('Sorry, this number is not currently in service.');
  }

  let lead = await Lead.findOne({
    where: { caller_number: callerNumber, client_id: client.id, status: ['new', 'in_progress', 'qualified'] },
    order: [['created_at', 'DESC']],
  });

  if (!lead) {
    lead = await Lead.create({ client_id: client.id, caller_number: callerNumber });
    console.log(`[NEW LEAD] ID: ${lead.id} for client: ${client.business_name}`);
  }

  const firstMessage = `Hi! Sorry we missed your call — this is ${client.business_name}. What can we help you with today?`;

  await Message.create({ lead_id: lead.id, direction: 'outbound', body: firstMessage });
  await sendSMS(callerNumber, firstMessage);
  await lead.update({ status: 'in_progress' });

  console.log(`[SMS SENT] First message to ${callerNumber}`);

  return generateTwiML(
    `Thanks for calling ${client.business_name}. We'll text you right now to help you out.`
  );
}

module.exports = { handleMissedCall };
