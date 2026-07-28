const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Lead = sequelize.define('Lead', {
  caller_number: {
    type: DataTypes.STRING(20),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('new', 'in_progress', 'qualified', 'booked', 'lost'),
    defaultValue: 'new',
  },
  extracted_fields: {
    type: DataTypes.JSONB,
    defaultValue: {},
  },
}, {
  tableName: 'leads',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Lead;
