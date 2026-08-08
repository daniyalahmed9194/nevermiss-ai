require('dotenv').config();
const { Client, sequelize } = require('../src/models');

const PHONE_NUMBER_ID = process.env.META_PHONE_NUMBER_ID;
const target = process.argv[2];

const clients = {
  dental: 'Dr. Ahmed Dental Clinic',
  law: 'Hassan & Associates Law Firm',
};

async function switchDemo() {
  if (!target || !clients[target]) {
    console.log('Usage: node scripts/switchDemo.js [dental|law]');
    console.log('  dental → activates Dr. Ahmed Dental Clinic');
    console.log('  law    → activates Hassan & Associates Law Firm');
    process.exit(1);
  }

  const activeName = clients[target];

  await Client.update({ active: false }, { where: { whatsapp_phone_number_id: PHONE_NUMBER_ID } });
  await Client.update({ active: true }, { where: { business_name: activeName } });

  console.log(`✓ Switched to: ${activeName}`);
  console.log(`  All messages to +92 341 4428732 will now be handled as ${target === 'law' ? 'a law firm' : 'a dental clinic'}`);

  await sequelize.close();
}

switchDemo().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
