const express = require('express');
const router = express.Router();
const { parseVoiceWebhook, parseSmsWebhook } = require('./webhookParser');
const { send, generateTwiML } = require('./sender');
const { findClientByNumber, findOrCreateLead, getConversationHistory, saveMessage } = require('../../core/leadManager');
const { processInboundMessage } = require('../../core/conversationEngine');
const { startBookingFlow } = require('../../core/bookingService');
const { notifyOwner } = require('../../core/notifier');

router.post('/voice', async (req, res) => {
  try {
    const { from, to, callStatus } = parseVoiceWebhook(req.body);
    console.log(`[WEBHOOK] Voice event received: from=${from} to=${to} status=${callStatus}`);

    const client = await findClientByNumber(to, 'sms');

    if (!client) {
      console.log(`[WARN] No client found for Twilio number: ${to}`);
      res.type('text/xml');
      res.send(generateTwiML('Sorry, this number is not currently in service.'));
      return;
    }

    const lead = await findOrCreateLead(client.id, from);
    console.log(`[LEAD] ID: ${lead.id} for client: ${client.business_name}`);

    const firstMessage = `Hi! Sorry we missed your call — this is ${client.business_name}. What can we help you with today?`;
    await saveMessage(lead.id, 'outbound', firstMessage);
    await send(client, from, firstMessage);
    await lead.update({ status: 'in_progress' });

    console.log(`[SMS SENT] First message to ${from}`);

    res.type('text/xml');
    res.send(generateTwiML(`Thanks for calling ${client.business_name}. We'll text you right now to help you out.`));
  } catch (err) {
    console.error('[ERROR] Voice webhook failed:', err);
    res.status(500).send('<Response><Say>An error occurred.</Say></Response>');
  }
});

router.post('/sms', async (req, res) => {
  try {
    const { from, to, body } = parseSmsWebhook(req.body);
    console.log(`[WEBHOOK] SMS event received: from=${from} to=${to} body=${body}`);

    const client = await findClientByNumber(to, 'sms');

    if (!client) {
      console.log(`[WARN] No client found for Twilio number: ${to}`);
      res.type('text/xml');
      res.send('<Response></Response>');
      return;
    }

    let lead = await findOrCreateLead(client.id, from);

    if (lead.status === 'new') {
      await lead.update({ status: 'in_progress' });
      const firstMessage = `Hi! This is ${client.business_name}. What can we help you with today?`;
      await saveMessage(lead.id, 'outbound', firstMessage);
      await send(client, from, firstMessage);
      res.type('text/xml');
      res.send('<Response></Response>');
      return;
    }

    await saveMessage(lead.id, 'inbound', body);

    const conversationHistory = await getConversationHistory(lead.id);
    const result = await processInboundMessage(client, client.NicheWrapper, lead, conversationHistory, body);

    await saveMessage(lead.id, 'outbound', result.reply);
    await send(client, from, result.reply);

    if (result.isEscalation) {
      await lead.update({ status: 'qualified' });
      await notifyOwner(client, lead, conversationHistory, true);
    } else {
      if (result.extractedFields) {
        const merged = { ...lead.extracted_fields, ...result.extractedFields };
        await lead.update({ extracted_fields: merged });
        lead.extracted_fields = merged;
      }

      if (result.allFieldsCollected) {
        await lead.update({ status: 'qualified' });
        await startBookingFlow(client, lead);
        const allMessages = await getConversationHistory(lead.id);
        await notifyOwner(client, lead, allMessages, false);
      }
    }

    res.type('text/xml');
    res.send('<Response></Response>');
  } catch (err) {
    console.error('[ERROR] SMS webhook failed:', err);
    res.type('text/xml');
    res.send('<Response></Response>');
  }
});

module.exports = router;
