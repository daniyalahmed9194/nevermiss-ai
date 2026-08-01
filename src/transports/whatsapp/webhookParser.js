function parseInboundMessage(body) {
  const entry = body.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;

  if (!value?.messages || value.messages.length === 0) {
    return null;
  }

  const message = value.messages[0];
  const contact = value.contacts?.[0];
  const metadata = value.metadata;

  return {
    from: message.from,
    to: metadata?.phone_number_id,
    body: message.text?.body || '',
    messageId: message.id,
    timestamp: message.timestamp,
    contactName: contact?.profile?.name,
    phoneNumberId: metadata?.phone_number_id,
    displayPhoneNumber: metadata?.display_phone_number,
  };
}

function isStatusUpdate(body) {
  const entry = body.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;
  return value?.statuses && value.statuses.length > 0 && (!value?.messages || value.messages.length === 0);
}

module.exports = { parseInboundMessage, isStatusUpdate };
