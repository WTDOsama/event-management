import { getEventEnd, getEventStart } from './timezone';

export const parseDate = (date) => {
  if (date instanceof Date) return date;
  const value = String(date);
  const day = value.includes('T') ? value.slice(0, 10) : value;
  return new Date(`${day}T12:00:00`);
};

export function formatDate(date, options = {}) {
  if (!date) return '';
  return parseDate(date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', ...options,
  });
}

export function formatLongDate(date) {
  return formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function getDateParts(date) {
  const parsed = parseDate(date);
  return {
    month: parsed.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: parsed.toLocaleDateString('en-US', { day: '2-digit' }),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'short' }),
  };
}

export function formatTime(time) {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes);
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function formatPrice(price) {
  return Number(price) === 0 ? 'Free' : `$${Number(price).toFixed(Number(price) % 1 ? 2 : 0)}`;
}

export function seatsLeft(event) {
  return Math.max(0, Number(event.capacity) - Number(event.registeredCount || 0));
}

export function isPastEvent(event) {
  try { return getEventEnd(event) < new Date(); } catch { return false; }
}

export function eventDateTime(event) {
  return getEventStart(event);
}

export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'G';
}

export function makeTicketNumber() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
  return `GTH-${code}`;
}

export function downloadFile(content, filename, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportAttendeesCsv(event, registrations) {
  const escape = (value) => {
    let text = String(value ?? '');
    if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const rows = [
    ['Ticket number', 'Attendee', 'Email', 'Quantity', 'Status', 'Registered at'],
    ...registrations.map((registration) => [
      registration.ticketNumber,
      registration.attendeeName,
      registration.attendeeEmail,
      registration.quantity,
      registration.status,
      registration.registeredAt,
    ]),
  ];
  const csv = rows.map((row) => row.map(escape).join(',')).join('\n');
  downloadFile(csv, `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendees.csv`, 'text/csv;charset=utf-8');
}

export function downloadCalendarEvent(event) {
  const toICSDate = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = toICSDate(getEventStart(event));
  const end = toICSDate(getEventEnd(event));
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gatherly//Events//EN', 'BEGIN:VEVENT',
    `UID:${event.id}@gatherly.app`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${event.title}`,
    `DESCRIPTION:${event.description.replaceAll('\n', ' ')}`,
    `LOCATION:${event.venue}, ${event.address}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  downloadFile(ics, `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`, 'text/calendar;charset=utf-8');
}
