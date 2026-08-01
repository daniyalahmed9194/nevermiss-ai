const twilioSender = require('./twilio/sender');
const whatsappSender = require('./whatsapp/sender');

function getSender(channel) {
  if (channel === 'whatsapp') {
    return whatsappSender;
  }
  return twilioSender;
}

module.exports = { getSender };
