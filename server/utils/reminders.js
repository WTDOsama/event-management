const cron = require('node-cron');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { sendReminderEmail } = require('./email');
const { eventStart } = require('./dateTime');

async function sendEventReminders({ now = new Date(), deliverReminder = sendReminderEmail } = {}) {
  const earliestDate = new Date(now.getTime() + 22 * 60 * 60 * 1000);
  const latestDate = new Date(now.getTime() + 26 * 60 * 60 * 1000);
  const candidateEvents = await Event.find({
    status: 'published',
    startAt: { $gte: earliestDate, $lte: latestDate },
  }).select('_id');
  if (!candidateEvents.length) return { sent: 0, skipped: 0 };

  const registrations = await Registration.find({
    event: { $in: candidateEvents.map((event) => event._id) },
    status: 'confirmed',
    reminderSent: false,
  }).populate('event').populate('user', 'preferences');

  let sent = 0;
  let skipped = 0;
  for (const registration of registrations) {
    if (!registration.event) continue;
    if (registration.user?.preferences?.reminders === false) { skipped += 1; continue; }
    const hoursUntil = (eventStart(registration.event) - now) / (60 * 60 * 1000);
    if (hoursUntil < 23 || hoursUntil > 25) { skipped += 1; continue; }
    const delivered = await deliverReminder({ event: registration.event, registration });
    if (delivered) {
      registration.reminderSent = true;
      await registration.save();
      sent += 1;
    }
  }
  return { sent, skipped };
}

function startReminderScheduler() {
  const expression = process.env.REMINDER_CRON || '0 * * * *';
  return cron.schedule(expression, async () => {
    try {
      const result = await sendEventReminders();
      if (result.sent) console.log(`Event reminders sent: ${result.sent}`);
    } catch (error) {
      console.error('Reminder job failed:', error.message);
    }
  });
}

module.exports = { sendEventReminders, startReminderScheduler };
