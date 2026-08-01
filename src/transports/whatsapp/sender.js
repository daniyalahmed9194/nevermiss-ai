const axios = require('axios');

const GRAPH_API_URL = 'https://graph.facebook.com/v21.0';

async function send(clientRecord, to, body) {
  const phoneNumberId = clientRecord.whatsapp_phone_number_id || process.env.META_PHONE_NUMBER_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  if (!accessToken) {
    console.log(`[MOCK WHATSAPP] To: ${to} | Body: ${body}`);
    return { status: 'mock_sent' };
  }

  const response = await axios.post(
    `${GRAPH_API_URL}/${phoneNumberId}/messages`,
    {
      messaging_product: 'whatsapp',
      to: to,
      type: 'text',
      text: { body },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  console.log(`[WHATSAPP SENT] To: ${to} | Message ID: ${response.data.messages?.[0]?.id}`);
  return response.data;
}

async function sendTemplate(clientRecord, to, templateName, languageCode, parameters) {
  const phoneNumberId = clientRecord.whatsapp_phone_number_id || process.env.META_PHONE_NUMBER_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  if (!accessToken) {
    console.log(`[MOCK WHATSAPP TEMPLATE] To: ${to} | Template: ${templateName} | Params: ${JSON.stringify(parameters)}`);
    return { status: 'mock_sent' };
  }

  const components = [];
  if (parameters && parameters.length > 0) {
    components.push({
      type: 'body',
      parameters: parameters.map((p) => ({ type: 'text', text: p })),
    });
  }

  const response = await axios.post(
    `${GRAPH_API_URL}/${phoneNumberId}/messages`,
    {
      messaging_product: 'whatsapp',
      to: to,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode || 'en_US' },
        components,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  console.log(`[WHATSAPP TEMPLATE SENT] To: ${to} | Template: ${templateName}`);
  return response.data;
}

module.exports = { send, sendTemplate };
