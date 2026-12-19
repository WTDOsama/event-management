const nodemailer = require('nodemailer');
const { isValidTimeZone } = require('./dateTime');

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[character]);
}

function eventDate(event) {
  const timeZone = isValidTimeZone(event.timezone) ? event.timezone : 'UTC';
  return new Date(event.startAt || event.date).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone,
  });
}

function emailLayout({ title, greeting, body, ticket, event, qrCode }) {
  const qrAttachment = qrCode ? '<div style="margin:22px 0;text-align:center"><img src="cid:ticket-qr" width="150" height="150" alt="Ticket QR code" style="display:inline-block"/><p style="color:#777;font-size:12px">Scan this code at the entrance</p></div>' : '';
  return `<!doctype html><html><body style="margin:0;background:#f5f6fa;font-family:Arial,sans-serif;color:#24263a"><div style="max-width:580px;margin:30px auto;background:white;border-radius:16px;overflow:hidden;border:1px solid #e7e8ef"><div style="padding:24px 30px;background:#6c5ce7;color:white"><div style="font-size:24px;font-weight:bold">gatherly.</div></div><div style="padding:30px"><h1 style="font-size:24px;margin:0 0 12px">${escapeHtml(title)}</h1><p style="color:#666;line-height:1.6">${escapeHtml(greeting)}</p>${body}<div style="margin:22px 0;padding:18px;background:#f7f6ff;border-radius:12px"><h2 style="font-size:17px;margin:0 0 12px">${escapeHtml(event.title)}</h2><p style="margin:7px 0;color:#555;font-size:14px"><strong>Date:</strong> ${escapeHtml(eventDate(event))}</p><p style="margin:7px 0;color:#555;font-size:14px"><strong>Time:</strong> ${escapeHtml(event.time)} (${escapeHtml(event.timezone || 'UTC')})</p><p style="margin:7px 0;color:#555;font-size:14px"><strong>Venue:</strong> ${escapeHtml(event.venue)}, ${escapeHtml(event.city)}</p>${ticket ? `<p style="margin:12px 0 0;color:#6c5ce7;font-family:monospace;font-size:16px"><strong>Ticket:</strong> ${escapeHtml(ticket)}</p>` : ''}</div>${qrAttachment}<p style="color:#888;font-size:12px;line-height:1.6">Please arrive 15–30 minutes early and have your digital ticket ready.</p></div><div style="padding:18px 30px;background:#fafafd;color:#999;font-size:11px;text-align:center">Sent by Gatherly · Make every moment count.</div></div></body></html>`;
}

async function deliver(mail) {
  const client = getTransporter();
  if (!client) {
    console.info(`Email delivery skipped (SMTP is not configured): ${mail.subject}`);
    return false;
  }
  try {
    await client.sendMail({ from: process.env.EMAIL_FROM || 'Gatherly <no-reply@gatherly.app>', ...mail });
    return true;
  } catch (error) {
    console.error('Email delivery failed:', error.message);
    return false;
  }
}

async function sendConfirmationEmail({ event, registration }) {
  const html = emailLayout({
    title: 'Your ticket is confirmed!',
    greeting: `Hi ${registration.attendeeName}, you’re going to ${event.title}. Here are your event details and digital ticket.`,
    body: `<p style="color:#666;line-height:1.6">Quantity: <strong>${registration.quantity}</strong></p>`,
    ticket: registration.ticketNumber,
    event,
    qrCode: registration.qrCode,
  });
  const attachments = registration.qrCode?.includes(';base64,') ? [{
    filename: `${registration.ticketNumber}-qr.png`,
    content: registration.qrCode.split(';base64,')[1],
    encoding: 'base64',
    cid: 'ticket-qr',
  }] : [];
  return deliver({
    to: registration.attendeeEmail,
    subject: `Your ticket for ${event.title} · ${registration.ticketNumber}`,
    text: `Hi ${registration.attendeeName}, your ticket ${registration.ticketNumber} for ${event.title} is confirmed. ${eventDate(event)} at ${event.time} (${event.timezone || 'UTC'}), ${event.venue}, ${event.city}.`,
    html,
    attachments,
  });
}

async function sendReminderEmail({ event, registration }) {
  const html = emailLayout({
    title: 'Your event is tomorrow!',
    greeting: `Hi ${registration.attendeeName}, this is a friendly reminder that ${event.title} is coming up soon.`,
    body: '',
    ticket: registration.ticketNumber,
    event,
    qrCode: registration.qrCode,
  });
  const attachments = registration.qrCode?.includes(';base64,') ? [{
    filename: `${registration.ticketNumber}-qr.png`,
    content: registration.qrCode.split(';base64,')[1], encoding: 'base64', cid: 'ticket-qr',
  }] : [];
  return deliver({
    to: registration.attendeeEmail,
    subject: `Reminder: ${event.title} is coming up`,
    text: `Reminder: ${event.title} on ${eventDate(event)} at ${event.time} (${event.timezone || 'UTC'}). Ticket ${registration.ticketNumber}.`,
    html,
    attachments,
  });
}

module.exports = { sendConfirmationEmail, sendReminderEmail };
