export function detectTimezone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export function isValidTimezone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch { return false; }
}

function partsInZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
}

export function zonedDateTimeToUtc(dateValue, timeValue = '09:00', timeZone = detectTimezone()) {
  if (!isValidTimezone(timeZone)) throw new Error('Choose a valid timezone.');
  const date = String(dateValue).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(timeValue));
  if (!match || !time) throw new Error('Choose a valid event date and time.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(time[1]);
  const minute = Number(time[2]);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const expected = { year, month, day, hour, minute };
  let timestamp = wallClockAsUtc;
  for (let pass = 0; pass < 3; pass += 1) {
    const actual = partsInZone(new Date(timestamp), timeZone);
    const representedAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const adjusted = wallClockAsUtc - (representedAsUtc - timestamp);
    if (adjusted === timestamp) break;
    timestamp = adjusted;
  }
  const result = partsInZone(new Date(timestamp), timeZone);
  if (!Object.entries(expected).every(([key, value]) => result[key] === value)) {
    throw new Error('That local time does not exist because of a daylight-saving transition.');
  }
  return new Date(timestamp);
}

export function eventTimezone(event) {
  return event.timezone || detectTimezone();
}

export function getEventStart(event) {
  if (event.startAt) return new Date(event.startAt);
  return zonedDateTimeToUtc(event.date, event.time, eventTimezone(event));
}

export function getEventEnd(event) {
  if (event.endAt) return new Date(event.endAt);
  return zonedDateTimeToUtc(event.endDate || event.date, event.endTime || event.time, eventTimezone(event));
}
