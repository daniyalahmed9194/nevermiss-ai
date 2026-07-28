const sequelize = require('../config/database');
const Client = require('./Client');
const NicheWrapper = require('./NicheWrapper');
const Lead = require('./Lead');
const Message = require('./Message');
const Booking = require('./Booking');

// Associations
Client.hasMany(Lead, { foreignKey: 'client_id' });
Lead.belongsTo(Client, { foreignKey: 'client_id' });

Lead.hasMany(Message, { foreignKey: 'lead_id' });
Message.belongsTo(Lead, { foreignKey: 'lead_id' });

Lead.hasOne(Booking, { foreignKey: 'lead_id' });
Booking.belongsTo(Lead, { foreignKey: 'lead_id' });

Client.belongsTo(NicheWrapper, { foreignKey: 'niche', targetKey: 'niche' });
NicheWrapper.hasMany(Client, { foreignKey: 'niche', sourceKey: 'niche' });

module.exports = { sequelize, Client, NicheWrapper, Lead, Message, Booking };
