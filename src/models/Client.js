const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Client = sequelize.define('Client', {
  business_name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  niche: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  channel: {
    type: DataTypes.ENUM('sms', 'whatsapp'),
    defaultValue: 'sms',
  },
  twilio_number: {
    type: DataTypes.STRING(20),
  },
  whatsapp_phone_number_id: {
    type: DataTypes.STRING,
  },
  owner_phone: {
    type: DataTypes.STRING(20),
    allowNull: false,
  },
  owner_email: {
    type: DataTypes.STRING,
  },
  business_hours: {
    type: DataTypes.JSONB,
    defaultValue: {
      mon: '9:00-17:00',
      tue: '9:00-17:00',
      wed: '9:00-17:00',
      thu: '9:00-17:00',
      fri: '9:00-17:00',
      sat: 'closed',
      sun: 'closed',
    },
  },
  config_json: {
    type: DataTypes.JSONB,
    defaultValue: {},
  },
  active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  dashboard_username: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: true,
  },
  dashboard_password_hash: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  role: {
    type: DataTypes.ENUM('client', 'admin'),
    defaultValue: 'client',
  },
}, {
  tableName: 'clients',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Client;
