const twilio = require('twilio');

let client = null;

function getClient() {
  if (!client && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
  return client;
}

async function send(clientRecord, to, body) {
  const twilioClient = getClient();
  const from = clientRecord.twilio_number || process.env.TWILIO_PHONE_NUMBER;

  if (!twilioClient) {
    console.log(`[MOCK SMS] To: ${to} | From: ${from} | Body: ${body}`);
    return { sid: 'mock_' + Date.now(), status: 'mock_sent' };
  }

  const message = await twilioClient.messages.create({ body, from, to });
  return message;
}

function generateTwiML(sayText) {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();
  if (sayText) {
    response.say(sayText);
  }
  response.hangup();
  return response.toString();
}

module.exports = { send, generateTwiML };
