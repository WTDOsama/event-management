process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'email-integration-test-secret-with-sufficient-length';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');
const { app } = require('../server');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const signToken = require('../utils/token');
const { sendEventReminders } = require('../utils/reminders');

let mongo;
let smtp;
let messages;

before(async () => {
  messages = [];
  smtp = new SMTPServer({
    logger: false,
    disabledCommands: ['STARTTLS'], // Local test only; production SMTP keeps certificate validation enabled.
    onAuth(auth, _session, callback) { callback(null, { user: auth.username }); },
    onData(stream, _session, callback) {
      simpleParser(stream).then((message) => { messages.push(message); callback(); }).catch(callback);
    },
  });
  await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(smtp.server.address().port);
  process.env.SMTP_USER = 'test@gatherly.local';
  process.env.SMTP_PASS = 'local-test-password';
  process.env.EMAIL_FROM = 'Gatherly Tests <tests@gatherly.local>';

  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('gatherly-email-integration'));
  await Promise.all([User.init(), Event.init(), Registration.init()]);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  if (smtp) await new Promise((resolve) => smtp.close(resolve));
});

beforeEach(async () => {
  messages = [];
  await Promise.all([User.deleteMany({}), Event.deleteMany({}), Registration.deleteMany({})]);
});

async function makeUser(name, email, preferences = {}) {
  return User.create({ name, email, password: 'password123', preferences });
}

function eventData(organizer, overrides = {}) {
  return {
    organizer: organizer._id,
    title: 'Gaza Technology Meetup',
    description: 'A practical event for testing confirmation email and reminder delivery.',
    category: 'Technology',
    date: '2027-07-10', endDate: '2027-07-10',
    time: '09:00', endTime: '11:00', timezone: 'Asia/Gaza',
    venue: 'Community Hall', city: 'Gaza', address: '1 Test Street',
    capacity: 20, price: 0, status: 'published',
    ...overrides,
  };
}

test('registration sends a real SMTP confirmation with event details, ticket and QR attachment', async () => {
  const organizer = await makeUser('Olivia Organizer', 'organizer@email.test');
  const attendee = await makeUser('Alex Attendee', 'attendee@email.test');
  const event = await Event.create(eventData(organizer));
  assert.equal(event.startAt.toISOString(), '2027-07-10T06:00:00.000Z');

  const response = await request(app).post('/api/registrations')
    .set('Authorization', `Bearer ${signToken(attendee)}`)
    .send({ eventId: event._id, attendeeName: attendee.name, attendeeEmail: attendee.email, quantity: 1 });

  assert.equal(response.status, 201);
  assert.equal(response.body.registration.emailSent, true);
  assert.equal(messages.length, 1);
  const message = messages[0];
  assert.equal(message.to.text, attendee.email);
  assert.match(message.subject, /Gaza Technology Meetup/);
  assert.match(message.subject, new RegExp(response.body.registration.ticketNumber));
  assert.match(message.text, /09:00 \(Asia\/Gaza\)/);
  assert.match(message.html, /Gaza Technology Meetup/);
  assert.match(message.html, new RegExp(response.body.registration.ticketNumber));
  assert.equal(message.attachments.length, 1);
  assert.match(message.attachments[0].filename, /-qr\.png$/);
  assert.ok(message.attachments[0].content.length > 100);
  assert.equal((await Registration.findById(response.body.registration.id)).emailSent, true);
});

test('24-hour reminders honor opt-out, send through SMTP and never repeat', async () => {
  const organizer = await makeUser('Olivia Organizer', 'organizer@email.test');
  const enabled = await makeUser('Enabled Attendee', 'enabled@email.test', { reminders: true });
  const disabled = await makeUser('Disabled Attendee', 'disabled@email.test', { reminders: false });
  const event = await Event.create(eventData(organizer, {
    date: '2027-01-16', endDate: '2027-01-16', time: '14:00', endTime: '16:00',
  }));
  const now = new Date('2027-01-15T12:00:00.000Z');
  assert.equal(event.startAt.toISOString(), '2027-01-16T12:00:00.000Z');

  const registrations = await Registration.create([
    {
      user: enabled._id, event: event._id, attendeeName: enabled.name, attendeeEmail: enabled.email,
      quantity: 1, ticketNumber: 'GTH-MAIL01', qrValue: 'enabled-ticket', activeKey: `enabled:${event._id}`,
    },
    {
      user: disabled._id, event: event._id, attendeeName: disabled.name, attendeeEmail: disabled.email,
      quantity: 1, ticketNumber: 'GTH-MAIL02', qrValue: 'disabled-ticket', activeKey: `disabled:${event._id}`,
    },
  ]);

  const first = await sendEventReminders({ now });
  assert.deepEqual(first, { sent: 1, skipped: 1 });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to.text, enabled.email);
  assert.match(messages[0].subject, /^Reminder: Gaza Technology Meetup/);
  assert.match(messages[0].text, /14:00 \(Asia\/Gaza\)/);
  assert.equal((await Registration.findById(registrations[0]._id)).reminderSent, true);
  assert.equal((await Registration.findById(registrations[1]._id)).reminderSent, false);

  const second = await sendEventReminders({ now });
  assert.deepEqual(second, { sent: 0, skipped: 1 });
  assert.equal(messages.length, 1);
});
