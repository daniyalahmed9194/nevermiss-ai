const express = require('express');
const router = express.Router();
const { handleMissedCall } = require('../services/callHandler');
const { handleInboundSMS } = require('../services/smsEngine');

router.post('/voice', async (req, res) => {
  try {
    console.log('[WEBHOOK] Voice event received:', {
      from: req.body.From,
      to: req.body.To || req.body.Called,
      status: req.body.CallStatus,
    });

    const twiml = await handleMissedCall(req.body);
    res.type('text/xml');
    res.send(twiml);
  } catch (err) {
    console.error('[ERROR] Voice webhook failed:', err);
    res.status(500).send('<Response><Say>An error occurred.</Say></Response>');
  }
});

router.post('/sms', async (req, res) => {
  try {
    console.log('[WEBHOOK] SMS event received:', {
      from: req.body.From,
      to: req.body.To,
      body: req.body.Body,
    });

    await handleInboundSMS(req.body);

    res.type('text/xml');
    res.send('<Response></Response>');
  } catch (err) {
    console.error('[ERROR] SMS webhook failed:', err);
    res.type('text/xml');
    res.send('<Response></Response>');
  }
});

module.exports = router;
