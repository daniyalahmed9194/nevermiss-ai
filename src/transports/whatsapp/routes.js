const express = require('express');
const router = express.Router();
const { parseInboundMessage, isStatusUpdate } = require('./webhookParser');
const { send } = require('./sender');
const { findClientByNumber, findOrCreateLead, getConversationHistory, saveMessage } = require('../../core/leadManager');
const { processInboundMessage } = require('../../core/conversationEngine');
const { startBookingFlow } = require('../../core/bookingService');
const { notifyOwner } = require('../../core/notifier');

router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    console.log('[WHATSAPP] Webhook verified');
    res.status(200).send(challenge);
  } else {
    console.log('[WHATSAPP] Webhook verification failed');
    res.sendStatus(403);
  }
});

router.post('/webhook', async (req, res) => {
  try {
    if (isStatusUpdate(req.body)) {
      res.sendStatus(200);
      return;
    }

    const parsed = parseInboundMessage(req.body);

    if (!parsed) {
      res.sendStatus(200);
      return;
    }

    console.log(`[WEBHOOK] WhatsApp message received: from=${parsed.from} body=${parsed.body}`);

    const client = await findClientByNumber(parsed.phoneNumberId, 'whatsapp');

    if (!client) {
      console.log(`[WARN] No client found for WhatsApp phone number ID: ${parsed.phoneNumberId}`);
      res.sendStatus(200);
      return;
    }

    let lead = await findOrCreateLead(client.id, parsed.from);

    if (lead.status === 'new') {
      await lead.update({ status: 'in_progress' });
      const firstMessage = `Hi! This is ${client.business_name}. What can we help you with today?`;
      await saveMessage(lead.id, 'outbound', firstMessage);
      await send(client, parsed.from, firstMessage);
      await saveMessage(lead.id, 'inbound', parsed.body);
      res.sendStatus(200);
      return;
    }

    await saveMessage(lead.id, 'inbound', parsed.body);

    const conversationHistory = await getConversationHistory(lead.id);
    const result = await processInboundMessage(client, client.NicheWrapper, lead, conversationHistory, parsed.body);

    await saveMessage(lead.id, 'outbound', result.reply);
    await send(client, parsed.from, result.reply);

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

    res.sendStatus(200);
  } catch (err) {
    if (err.response) {
      console.error('[ERROR] WhatsApp webhook failed:', err.response.status, JSON.stringify(err.response.data));
    } else {
      console.error('[ERROR] WhatsApp webhook failed:', err.message);
    }
    res.sendStatus(200);
  }
});

module.exports = router;
