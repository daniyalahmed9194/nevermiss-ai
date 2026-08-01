const { Booking } = require('../models');
const { getSender } = require('../transports');
const { saveMessage } = require('./leadManager');

async function startBookingFlow(client, lead) {
  const bookingMsg = `Great news — I've got all the details for ${client.business_name}. What times work best for you? You can give me 2-3 options like "Monday morning" or "Tuesday after 2pm" and we'll get you locked in.`;

  await saveMessage(lead.id, 'outbound', bookingMsg);
  const sender = getSender(client.channel);
  await sender.send(client, lead.caller_number, bookingMsg);

  console.log(`[BOOKING] Started booking flow for lead ${lead.id}`);
}

async function handleBookingTimes(lead, preferredTimes) {
  const booking = await Booking.create({ lead_id: lead.id, preferred_times: preferredTimes });
  console.log(`[BOOKING] Created booking ${booking.id} with times:`, preferredTimes);
  return booking;
}

async function confirmBooking(bookingId, confirmedTime) {
  const booking = await Booking.findByPk(bookingId);
  await booking.update({ confirmed_time: confirmedTime, status: 'confirmed' });
  console.log(`[BOOKING] Confirmed booking ${bookingId} for ${confirmedTime}`);
  return booking;
}

module.exports = { startBookingFlow, handleBookingTimes, confirmBooking };
