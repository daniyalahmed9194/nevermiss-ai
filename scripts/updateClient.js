require('dotenv').config();
const { sequelize, Client } = require('../src/models');

async function update() {
  await sequelize.authenticate();

  await Client.update(
    { whatsapp_phone_number_id: '1197051750164176' },
    { where: { business_name: "Dr. Ahmed Dental Clinic" } }
  );

  console.log('Client updated with new phone number ID.');
  await sequelize.close();
}

update().catch(console.error);
