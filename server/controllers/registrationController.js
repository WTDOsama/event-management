const QRCode = require('qrcode');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const { makeTicketNumber, csvCell } = require('../utils/helpers');
const { sendConfirmationEmail } = require('../utils/email');
const { eventEnd } = require('../utils/dateTime');

async function releaseSeats(eventId, quantity) {
  if (!eventId) return;
  await Event.findOneAndUpdate(
    { _id: eventId, $expr: { $gte: ['$registeredCount', quantity] } },
    { $inc: { registeredCount: -quantity } },
  );
}

function canManageEvent(user, event) {
  return user.role === 'admin' || (event && event.organizer?.toString() === user._id.toString());
}

function eventHasEnded(event) {
  return (event.endAt || eventEnd(event)) < new Date();
}

const createRegistration = asyncHandler(async (req, res) => {
  const { eventId, attendeeName, attendeeEmail } = req.body;
  const quantity = Number(req.body.quantity || 1);
  const event = await Event.findOne({ _id: eventId, status: 'published' });
  if (!event) return res.status(404).json({ message: 'This event is not available.' });
  if (eventHasEnded(event)) return res.status(400).json({ message: 'Registration for past events is closed.' });

  const duplicate = await Registration.findOne({
    user: req.user._id,
    event: eventId,
    status: { $in: ['confirmed', 'checked-in'] },
  });
  if (duplicate) return res.status(409).json({ message: 'You already have an active ticket for this event.' });

  // Atomically increment only when the order fits, preventing overselling under concurrency.
  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      $expr: { $lte: [{ $add: ['$registeredCount', quantity] }, '$capacity'] },
    },
    { $inc: { registeredCount: quantity } },
    { returnDocument: 'after' },
  );
  if (!updatedEvent) return res.status(409).json({ message: 'Not enough seats are available for this order.' });

  let registration;
  try {
    const ticketNumber = makeTicketNumber();
    const qrValue = JSON.stringify({ v: 1, ticket: ticketNumber, event: eventId });
    const qrCode = await QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      color: { dark: '#22263a', light: '#ffffff' },
    });
    registration = await Registration.create({
      user: req.user._id,
      event: eventId,
      attendeeName: attendeeName.trim(),
      attendeeEmail: attendeeEmail.toLowerCase().trim(),
      quantity,
      ticketNumber,
      qrValue,
      qrCode,
      activeKey: `${req.user._id}:${eventId}`,
      status: 'confirmed',
    });
  } catch (error) {
    await releaseSeats(eventId, quantity);
    if (error.code === 11000) {
      const duplicateActiveTicket = error.keyPattern?.activeKey || error.message.includes('activeKey');
      return res.status(409).json({
        message: duplicateActiveTicket ? 'You already have an active ticket for this event.' : 'A unique ticket could not be issued. Please try again.',
      });
    }
    throw error;
  }

  // A mail failure never rolls back a valid ticket; delivery is reported separately.
  let emailSent = false;
  try {
    emailSent = await sendConfirmationEmail({ event: updatedEvent, registration });
    registration.emailSent = emailSent;
    await registration.save();
  } catch (emailError) {
    console.error('Post-registration email update failed:', emailError.message);
  }
  return res.status(201).json({
    registration,
    emailSent,
    message: emailSent ? 'Registration confirmed and email sent.' : 'Registration confirmed. Email delivery is not configured.',
  });
});

const getMyRegistrations = asyncHandler(async (req, res) => {
  const registrations = await Registration.find({ user: req.user._id })
    .populate({ path: 'event', populate: { path: 'organizer', select: 'name location bio avatar' } })
    .sort({ createdAt: -1 });
  res.json({ registrations });
});

const cancelRegistration = asyncHandler(async (req, res) => {
  const registration = await Registration.findById(req.params.id).populate('event');
  if (!registration) return res.status(404).json({ message: 'Registration not found.' });
  if (registration.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You can only cancel your own registrations.' });
  }
  if (registration.status === 'cancelled') return res.status(400).json({ message: 'This registration is already cancelled.' });
  if (registration.status === 'checked-in') return res.status(400).json({ message: 'Checked-in tickets cannot be cancelled.' });

  const eventId = registration.event?._id || registration.event;
  // Compare-and-set ensures only one concurrent cancellation releases seats.
  const cancelled = await Registration.findOneAndUpdate(
    { _id: registration._id, status: registration.status },
    { $set: { status: 'cancelled', cancelledAt: new Date() }, $unset: { activeKey: 1 } },
    { returnDocument: 'after' },
  );
  if (!cancelled) return res.status(409).json({ message: 'This registration changed. Please refresh and try again.' });
  await releaseSeats(eventId, registration.quantity);
  res.json({ message: 'Registration cancelled and seats released.', registration: cancelled });
});

const checkInAttendee = asyncHandler(async (req, res) => {
  const registration = await Registration.findById(req.params.id).populate('event');
  if (!registration) return res.status(404).json({ message: 'Registration not found.' });
  if (!canManageEvent(req.user, registration.event)) {
    return res.status(403).json({ message: 'You cannot check in attendees for this event.' });
  }
  if (registration.status === 'cancelled') return res.status(400).json({ message: 'Cancelled tickets are not valid for entry.' });
  if (registration.status === 'checked-in') return res.json({ message: 'Attendee is already checked in.', registration });

  const checkedIn = await Registration.findOneAndUpdate(
    { _id: registration._id, status: 'confirmed' },
    { $set: { status: 'checked-in', checkedInAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!checkedIn) return res.status(409).json({ message: 'This ticket changed. Please refresh and try again.' });
  res.json({ message: 'Attendee checked in successfully.', registration: checkedIn });
});

const verifyTicket = asyncHandler(async (req, res) => {
  const registration = await Registration.findOne({ ticketNumber: req.params.ticketNumber.toUpperCase() }).populate('event');
  if (!registration) return res.status(404).json({ valid: false, message: 'Ticket not found.' });
  res.json({
    valid: registration.status !== 'cancelled',
    registrationId: registration._id,
    status: registration.status,
    ticketNumber: registration.ticketNumber,
    attendeeName: registration.attendeeName,
    quantity: registration.quantity,
    checkedInAt: registration.checkedInAt,
    event: registration.event ? {
      id: registration.event._id,
      title: registration.event.title,
      date: registration.event.date,
      time: registration.event.time,
      venue: registration.event.venue,
      city: registration.event.city,
    } : null,
  });
});

async function findEventForManager(req, res) {
  const event = await Event.findById(req.params.eventId);
  if (!event) {
    res.status(404).json({ message: 'Event not found.' });
    return null;
  }
  if (!canManageEvent(req.user, event)) {
    res.status(403).json({ message: 'You cannot manage attendees for this event.' });
    return null;
  }
  return event;
}

const getEventAttendees = asyncHandler(async (req, res) => {
  const event = await findEventForManager(req, res);
  if (!event) return;
  const registrations = await Registration.find({ event: event._id, status: { $ne: 'cancelled' } })
    .populate('user', 'name email')
    .sort({ createdAt: -1 });
  res.json({ event, registrations });
});

const exportAttendees = asyncHandler(async (req, res) => {
  const event = await findEventForManager(req, res);
  if (!event) return;
  const registrations = await Registration.find({ event: event._id, status: { $ne: 'cancelled' } }).sort({ createdAt: -1 });
  const rows = [
    ['Ticket number', 'Attendee', 'Email', 'Quantity', 'Status', 'Registered at', 'Checked in at'],
    ...registrations.map((item) => [
      item.ticketNumber, item.attendeeName, item.attendeeEmail, item.quantity,
      item.status, item.createdAt.toISOString(), item.checkedInAt?.toISOString() || '',
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const filename = `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendees.csv`;
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"` });
  res.send(`\uFEFF${csv}`);
});

module.exports = {
  createRegistration,
  getMyRegistrations,
  cancelRegistration,
  checkInAttendee,
  verifyTicket,
  getEventAttendees,
  exportAttendees,
};
