process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-with-sufficient-length';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('../server');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const signToken = require('../utils/token');

let mongo;
let users;
let tokens;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('gatherly-integration'));
  await Promise.all([User.init(), Event.init(), Registration.init()]);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({}), Registration.deleteMany({})]);
  const password = await bcrypt.hash('password123', 4);
  const [organizer, attendee, secondAttendee, admin] = await User.create([
    { name: 'Olivia Organizer', email: 'organizer@test.com', password, role: 'organizer' },
    { name: 'Alex Attendee', email: 'attendee@test.com', password, role: 'attendee' },
    { name: 'Sam Second', email: 'second@test.com', password, role: 'attendee' },
    { name: 'Admin User', email: 'admin@test.com', password, role: 'admin' },
  ]);
  users = { organizer, attendee, secondAttendee, admin };
  tokens = Object.fromEntries(Object.entries(users).map(([key, user]) => [key, signToken(user)]));
});

function eventData(overrides = {}) {
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return {
    organizer: users.organizer._id,
    title: 'Test Technology Meetup',
    description: 'A practical integration test event with enough description text.',
    category: 'Technology',
    date,
    endDate: date,
    time: '18:00',
    endTime: '21:00',
    venue: 'Test Hall',
    city: 'Test City',
    address: '1 Test Street',
    capacity: 2,
    price: 10,
    status: 'published',
    ...overrides,
  };
}

function registerFor(token, eventId, quantity = 1) {
  return request(app).post('/api/registrations').set('Authorization', `Bearer ${token}`).send({
    eventId,
    attendeeName: 'Test Attendee',
    attendeeEmail: 'attendee@test.com',
    quantity,
  });
}

test('authentication, validation and profile workflows', async () => {
  const registered = await request(app).post('/api/auth/register').send({
    name: 'New Person', email: 'new@test.com', password: 'secret12',
  });
  assert.equal(registered.status, 201);
  assert.ok(registered.body.token);
  assert.equal(registered.body.user.password, undefined);

  const duplicate = await request(app).post('/api/auth/register').send({
    name: 'New Person', email: 'new@test.com', password: 'secret12',
  });
  assert.equal(duplicate.status, 409);

  const wrongPassword = await request(app).post('/api/auth/login').send({ email: 'attendee@test.com', password: 'wrong-password' });
  assert.equal(wrongPassword.status, 401);

  const login = await request(app).post('/api/auth/login').send({ email: 'attendee@test.com', password: 'password123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const profile = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.email, 'attendee@test.com');

  const updated = await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${login.body.token}`).send({ location: 'Gaza', bio: 'Community member' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.user.location, 'Gaza');

  const preference = await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${login.body.token}`).send({ preferences: { reminders: false, newsletter: true } });
  assert.equal(preference.status, 200);
  assert.equal(preference.body.user.preferences.reminders, false);
  assert.equal(preference.body.user.preferences.newsletter, true);

  const invalid = await request(app).post('/api/auth/register').send({ name: 'X', email: 'not-an-email', password: '1' });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.errors.length >= 3);
});

test('event CRUD enforces validation and organizer permissions', async () => {
  const created = await request(app).post('/api/events').set('Authorization', `Bearer ${tokens.organizer}`).send(eventData({ organizer: undefined }));
  assert.equal(created.status, 201);
  assert.equal(created.body.event.registeredCount, 0);
  assert.equal(created.body.event.organizer._id, users.organizer._id.toString());

  const firstEvent = await request(app).post('/api/events').set('Authorization', `Bearer ${tokens.attendee}`).send(eventData({ title: 'Attendee Created Event' }));
  assert.equal(firstEvent.status, 201);
  assert.equal(firstEvent.body.userRole, 'organizer');
  assert.equal((await User.findById(users.attendee._id)).role, 'organizer');

  await User.updateOne({ _id: users.secondAttendee._id }, { role: 'organizer' });
  const forbidden = await request(app).put(`/api/events/${created.body.event.id}`).set('Authorization', `Bearer ${tokens.secondAttendee}`).send({ title: 'Not Allowed Title' });
  assert.equal(forbidden.status, 403);

  const invalid = await request(app).post('/api/events').set('Authorization', `Bearer ${tokens.organizer}`).send(eventData({ capacity: 0 }));
  assert.equal(invalid.status, 400);

  const list = await request(app).get('/api/events?search=Technology&timeframe=all');
  assert.equal(list.status, 200);
  assert.equal(list.body.pagination.total, 2);

  const updated = await request(app).put(`/api/events/${created.body.event.id}`).set('Authorization', `Bearer ${tokens.organizer}`).send({ title: 'Updated Technology Meetup' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.event.title, 'Updated Technology Meetup');
});

test('simultaneous requests cannot sell the same final seat twice', async () => {
  const event = await Event.create(eventData({ capacity: 1 }));
  const responses = await Promise.all([
    registerFor(tokens.attendee, event._id.toString()),
    registerFor(tokens.secondAttendee, event._id.toString()),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  assert.equal((await Event.findById(event._id)).registeredCount, 1);
  assert.equal(await Registration.countDocuments({ event: event._id }), 1);
});

test('unique active ticket index prevents concurrent duplicate registrations', async () => {
  const event = await Event.create(eventData({ capacity: 3 }));
  const responses = await Promise.all([
    registerFor(tokens.attendee, event._id.toString()),
    registerFor(tokens.attendee, event._id.toString()),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  assert.equal((await Event.findById(event._id)).registeredCount, 1);
  assert.equal(await Registration.countDocuments({ event: event._id, user: users.attendee._id }), 1);
});

test('concurrent cancellation releases seats once and allows re-registration', async () => {
  const event = await Event.create(eventData({ capacity: 2 }));
  const created = await registerFor(tokens.attendee, event._id.toString());
  assert.equal(created.status, 201);
  const ticketId = created.body.registration.id;

  const cancellations = await Promise.all([
    request(app).delete(`/api/registrations/${ticketId}`).set('Authorization', `Bearer ${tokens.attendee}`),
    request(app).delete(`/api/registrations/${ticketId}`).set('Authorization', `Bearer ${tokens.attendee}`),
  ]);
  assert.equal(cancellations.filter((response) => response.status === 200).length, 1);
  assert.ok(cancellations.some((response) => [400, 409].includes(response.status)));
  assert.equal((await Event.findById(event._id)).registeredCount, 0);

  const again = await registerFor(tokens.attendee, event._id.toString());
  assert.equal(again.status, 201);
  assert.equal((await Event.findById(event._id)).registeredCount, 1);
});

test('QR verification, role-based check-in and CSV export work together', async () => {
  const event = await Event.create(eventData());
  const created = await registerFor(tokens.attendee, event._id.toString());
  const registration = created.body.registration;
  assert.equal(created.body.emailSent, false);
  assert.ok(registration.qrCode.startsWith('data:image/png;base64,'));

  const verification = await request(app).get(`/api/registrations/verify/${registration.ticketNumber}`);
  assert.equal(verification.status, 200);
  assert.equal(verification.body.valid, true);
  assert.equal(verification.body.event.title, event.title);

  const forbidden = await request(app).patch(`/api/registrations/${registration.id}/check-in`).set('Authorization', `Bearer ${tokens.attendee}`).send({});
  assert.equal(forbidden.status, 403);

  const checkedIn = await request(app).patch(`/api/registrations/${registration.id}/check-in`).set('Authorization', `Bearer ${tokens.organizer}`).send({});
  assert.equal(checkedIn.status, 200);
  assert.equal(checkedIn.body.registration.status, 'checked-in');

  await Registration.updateOne({ _id: registration.id }, { attendeeName: '=2+2' });
  const attendees = await request(app).get(`/api/registrations/event/${event._id}/attendees`).set('Authorization', `Bearer ${tokens.organizer}`);
  assert.equal(attendees.status, 200);
  assert.equal(attendees.body.registrations.length, 1);

  const csv = await request(app).get(`/api/registrations/event/${event._id}/export`).set('Authorization', `Bearer ${tokens.organizer}`);
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.ok(csv.text.includes(registration.ticketNumber));
  assert.ok(csv.text.includes('"\'=2+2"'), 'CSV export must neutralize spreadsheet formulas');

  const cancelCheckedIn = await request(app).delete(`/api/registrations/${registration.id}`).set('Authorization', `Bearer ${tokens.attendee}`);
  assert.equal(cancelCheckedIn.status, 400);
});

test('admin analytics are protected and aggregate event data', async () => {
  const event = await Event.create(eventData({ registeredCount: 2, capacity: 4, price: 15 }));
  await Registration.create({
    user: users.attendee._id, event: event._id, attendeeName: users.attendee.name,
    attendeeEmail: users.attendee.email, quantity: 2, ticketNumber: 'GTH-ADMIN1',
    qrValue: 'admin-analytics-ticket', activeKey: `admin-analytics:${event._id}`,
  });
  const forbidden = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${tokens.attendee}`);
  assert.equal(forbidden.status, 403);

  const stats = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${tokens.admin}`);
  assert.equal(stats.status, 200);
  assert.equal(stats.body.totals.events, 1);
  assert.equal(stats.body.totals.registrations, 2);
  assert.equal(stats.body.totals.revenue, 30);
  assert.equal(stats.body.totals.occupancy, 50);
  assert.equal(stats.body.range, '365');
  assert.equal(stats.body.activity.length, 12);
  assert.equal(stats.body.activity.reduce((sum, item) => sum + item.registrations, 0), 2);

  const weekly = await request(app).get('/api/admin/stats?range=7').set('Authorization', `Bearer ${tokens.admin}`);
  assert.equal(weekly.status, 200);
  assert.equal(weekly.body.activity.length, 7);
  assert.equal(weekly.body.activity.reduce((sum, item) => sum + item.registrations, 0), 2);

  const monthly = await request(app).get('/api/admin/stats?range=30').set('Authorization', `Bearer ${tokens.admin}`);
  assert.equal(monthly.status, 200);
  assert.equal(monthly.body.activity.length, 30);
  assert.equal(monthly.body.activity.reduce((sum, item) => sum + item.registrations, 0), 2);
});
