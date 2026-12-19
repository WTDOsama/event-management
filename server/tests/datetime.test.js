const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isValidTimeZone, zonedDateTimeToUtc } = require('../utils/dateTime');

test('IANA timezones convert wall-clock event times to the correct UTC instant', () => {
  assert.equal(zonedDateTimeToUtc('2027-01-15', '09:00', 'UTC').toISOString(), '2027-01-15T09:00:00.000Z');
  assert.equal(zonedDateTimeToUtc('2027-01-15', '09:00', 'Asia/Gaza').toISOString(), '2027-01-15T07:00:00.000Z');
  assert.equal(zonedDateTimeToUtc('2027-07-15', '09:00', 'Asia/Gaza').toISOString(), '2027-07-15T06:00:00.000Z');
  assert.equal(zonedDateTimeToUtc('2027-01-15', '09:00', 'America/New_York').toISOString(), '2027-01-15T14:00:00.000Z');
  assert.equal(zonedDateTimeToUtc('2027-07-15', '09:00', 'America/New_York').toISOString(), '2027-07-15T13:00:00.000Z');
});

test('invalid zones and nonexistent daylight-saving times are rejected', () => {
  assert.equal(isValidTimeZone('Asia/Gaza'), true);
  assert.equal(isValidTimeZone('Not/A_Zone'), false);
  assert.throws(() => zonedDateTimeToUtc('2027-01-15', '09:00', 'Not/A_Zone'), /valid IANA timezone/);
  assert.throws(() => zonedDateTimeToUtc('2027-03-14', '02:30', 'America/New_York'), /does not exist/);
});
