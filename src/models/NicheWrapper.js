const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const NicheWrapper = sequelize.define('NicheWrapper', {
  niche: {
    type: DataTypes.STRING(100),
    unique: true,
    allowNull: false,
  },
  system_prompt_template: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  required_fields: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  escalation_keywords: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
  booking_message_template: {
    type: DataTypes.TEXT,
  },
}, {
  tableName: 'niche_wrappers',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = NicheWrapper;
