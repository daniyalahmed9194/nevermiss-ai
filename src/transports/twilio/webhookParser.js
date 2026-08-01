function parseVoiceWebhook(body) {
  return {
    from: body.From,
    to: body.To || body.Called,
    callStatus: body.CallStatus,
  };
}

function parseSmsWebhook(body) {
  return {
    from: body.From,
    to: body.To,
    body: body.Body,
  };
}

module.exports = { parseVoiceWebhook, parseSmsWebhook };
