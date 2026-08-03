require('dotenv').config();
const express = require('express');
const { sequelize } = require('./models');
const twilioRoutes = require('./transports/twilio/routes');
const whatsappRoutes = require('./transports/whatsapp/routes');
const healthRoutes = require('./routes/health');

const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:4200'] }));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use('/health', healthRoutes);
app.use('/twilio', twilioRoutes);
app.use('/whatsapp', whatsappRoutes);
app.use('/api', apiRoutes);

async function start() {
  try {
    await sequelize.authenticate();
    console.log('Database connected.');

    await sequelize.sync({ alter: true });
    console.log('Tables synced.');

    const server = await app.listen(PORT);
    console.log(`NeverMiss AI server running on port ${PORT}`);
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
}

start();
