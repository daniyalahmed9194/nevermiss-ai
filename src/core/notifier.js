const { getSender } = require('../transports');

async function notifyOwner(client, lead, conversationHistory, isEscalation) {
  const fields = lead.extracted_fields || {};
  const fieldSummary = Object.entries(fields)
    .map(([key, val]) => `${formatFieldName(key)}: ${val}`)
    .join(', ');

  const prefix = isEscalation ? 'URGENT LEAD' : 'New lead';

  const ownerMessage = `${prefix} from ${lead.caller_number}: ${fieldSummary || 'Details in conversation'}. Reply to this lead or call them back.`;

  console.log(`[NOTIFY] Owner alert for ${client.business_name}: ${ownerMessage}`);

  if (client.owner_phone) {
    const sender = getSender(client.channel);
    await sender.send(client, client.owner_phone, ownerMessage);
  }

  if (client.owner_email) {
    console.log(`[EMAIL] Would send email to ${client.owner_email} (not implemented yet)`);
  }
}

function formatFieldName(field) {
  return field.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

module.exports = { notifyOwner };
