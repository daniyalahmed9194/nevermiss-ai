const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Client, Lead, Message } = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { getSender } = require('../transports');
const { saveMessage } = require('../core/leadManager');

const router = express.Router();

router.post('/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const client = await Client.findOne({ where: { dashboard_username: username } });
  if (!client || !client.dashboard_password_hash) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, client.dashboard_password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { clientId: client.id, role: client.role },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({
    token,
    role: client.role,
    clientId: client.id,
    businessName: client.business_name,
  });
});

router.get('/clients', authenticate, requireAdmin, async (req, res) => {
  const clients = await Client.findAll({
    attributes: ['id', 'business_name', 'niche', 'channel', 'active'],
  });
  res.json(clients);
});

router.get('/clients/:id/leads', authenticate, async (req, res) => {
  const clientId = parseInt(req.params.id);
  if (req.user.role !== 'admin' && req.user.clientId !== clientId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const leads = await Lead.findAll({
    where: { client_id: clientId },
    order: [['updated_at', 'DESC']],
    include: [{
      model: Message,
      limit: 1,
      order: [['created_at', 'DESC']],
      attributes: ['body', 'direction', 'created_at'],
    }],
  });
  res.json(leads);
});

router.get('/leads/:id/messages', authenticate, async (req, res) => {
  const lead = await Lead.findByPk(req.params.id);
  if (!lead) {
    return res.status(404).json({ error: 'Lead not found' });
  }
  if (req.user.role !== 'admin' && req.user.clientId !== lead.client_id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const messages = await Message.findAll({
    where: { lead_id: lead.id },
    order: [['created_at', 'ASC']],
  });
  res.json(messages);
});

router.post('/leads/:id/reply', authenticate, async (req, res) => {
  const { body } = req.body;
  if (!body) {
    return res.status(400).json({ error: 'Message body required' });
  }

  const lead = await Lead.findByPk(req.params.id);
  if (!lead) {
    return res.status(404).json({ error: 'Lead not found' });
  }
  if (req.user.role !== 'admin' && req.user.clientId !== lead.client_id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const client = await Client.findByPk(lead.client_id);
  const sender = getSender(client.channel);
  await sender.send(client, lead.caller_number, body);

  const message = await saveMessage(lead.id, 'outbound', body);
  res.json(message);
});

module.exports = router;
