const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

async function main() {
  await mongoose.connect(process.env.MONGO_LOCAL_URI);
  const Settings = mongoose.connection.collection('hackathonsettings');
  const s = await Settings.findOne({ key: 'default' });
  console.log('round1Deadline:', s.round1Deadline);
  console.log('round1Open:', s.round1Open);
  console.log('eventSchedule:', s.eventSchedule);
  console.log('Current Date.now():', new Date());
  await mongoose.disconnect();
}

main().catch(console.error);
