function escapeRegExp(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pick(source, fields) {
  return Object.fromEntries(fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]));
}

function csvCell(value) {
  let text = String(value ?? '');
  // Mitigate spreadsheet formula injection when opening exported CSV files.
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function makeTicketNumber() {
  const crypto = require('crypto');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let index = 0; index < 6; index += 1) code += chars[bytes[index] % chars.length];
  return `GTH-${code}`;
}

module.exports = { escapeRegExp, pick, csvCell, makeTicketNumber };
