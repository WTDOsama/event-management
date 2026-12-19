function isValidTimeZone(timeZone) {
  if (!timeZone || typeof timeZone !== 'string' || timeZone.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function dateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
}

/** Convert an IANA-zoned wall-clock date/time to an absolute UTC Date. */
function zonedDateTimeToUtc(dateValue, timeValue = '09:00', timeZone = 'UTC') {
  if (!isValidTimeZone(timeZone)) throw new Error('Choose a valid IANA timezone, such as Asia/Gaza or Europe/London.');
  const isoDate = dateValue instanceof Date ? dateValue.toISOString().slice(0, 10) : String(dateValue).slice(0, 10);
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(timeValue));
  if (!dateMatch || !timeMatch || Number.isNaN(new Date(`${isoDate}T00:00:00Z`).getTime())) {
    throw new Error('Choose a valid event date and time.');
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const expected = { year, month, day, hour, minute };
  let timestamp = wallClockAsUtc;

  // Two passes handle offsets that change between the initial guess and the result.
  for (let pass = 0; pass < 3; pass += 1) {
    const actual = dateParts(new Date(timestamp), timeZone);
    const representedAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const offset = representedAsUtc - timestamp;
    const adjusted = wallClockAsUtc - offset;
    if (adjusted === timestamp) break;
    timestamp = adjusted;
  }

  const result = dateParts(new Date(timestamp), timeZone);
  const matches = Object.entries(expected).every(([key, value]) => result[key] === value);
  if (!matches) throw new Error('That local time does not exist because of a daylight-saving transition. Choose another time.');
  return new Date(timestamp);
}

function eventStart(event) {
  return zonedDateTimeToUtc(event.startDate || event.date, event.time, event.timezone || 'UTC');
}

function eventEnd(event) {
  return zonedDateTimeToUtc(event.endDate || event.date, event.endTime || event.time || '23:59', event.timezone || 'UTC');
}

module.exports = { isValidTimeZone, zonedDateTimeToUtc, eventStart, eventEnd };
