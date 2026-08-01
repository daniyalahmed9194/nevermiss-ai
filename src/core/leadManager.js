const { Client, NicheWrapper, Lead, Message } = require('../models');

async function findClientByNumber(number, channel) {
  const whereClause = { active: true };

  if (channel === 'whatsapp') {
    whereClause.whatsapp_phone_number_id = number;
  } else {
    whereClause.twilio_number = number;
  }

  return Client.findOne({
    where: whereClause,
    include: [NicheWrapper],
  });
}

async function findOrCreateLead(clientId, callerNumber) {
  let lead = await Lead.findOne({
    where: {
      caller_number: callerNumber,
      client_id: clientId,
      status: ['new', 'in_progress', 'qualified'],
    },
    order: [['created_at', 'DESC']],
  });

  if (!lead) {
    lead = await Lead.create({
      client_id: clientId,
      caller_number: callerNumber,
    });
  }

  return lead;
}

async function getConversationHistory(leadId) {
  return Message.findAll({
    where: { lead_id: leadId },
    order: [['created_at', 'ASC']],
  });
}

async function saveMessage(leadId, direction, body) {
  return Message.create({ lead_id: leadId, direction, body });
}

module.exports = { findClientByNumber, findOrCreateLead, getConversationHistory, saveMessage };
