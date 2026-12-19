const Event = require('../models/Event');
const Registration = require('../models/Registration');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegExp, pick } = require('../utils/helpers');

const eventFields = [
  'title', 'description', 'longDescription', 'category', 'date', 'endDate', 'time', 'endTime', 'timezone',
  'venue', 'city', 'address', 'capacity', 'price', 'image', 'status', 'featured', 'tags', 'agenda',
];

const listEvents = asyncHandler(async (req, res) => {
  const {
    search = '', category = '', city = '', timeframe = 'upcoming', price = 'all',
    sort = 'recommended', page = 1, limit = 12,
  } = req.query;
  const filter = { status: 'published' };
  const query = String(search).slice(0, 100).trim();
  if (query) {
    const regex = new RegExp(escapeRegExp(query), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { category: regex }, { city: regex }, { venue: regex }];
  }
  if (category && category !== 'All events') filter.category = String(category).slice(0, 60);
  if (city) filter.city = String(city).slice(0, 100);
  const now = new Date();
  if (timeframe === 'past') filter.endAt = { $lt: now };
  else if (timeframe !== 'all') filter.endAt = { $gte: now };
  if (price === 'free') filter.price = 0;
  if (price === 'paid') filter.price = { $gt: 0 };

  const sortOptions = {
    recommended: { featured: -1, registeredCount: -1, createdAt: -1 },
    date: { startAt: 1 },
    popular: { registeredCount: -1 },
    'price-low': { price: 1, startAt: 1 },
    'price-high': { price: -1, startAt: 1 },
  };
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 12));
  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('organizer', 'name location bio avatar')
      .sort(sortOptions[sort] || sortOptions.recommended)
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize),
    Event.countDocuments(filter),
  ]);
  res.json({ events, pagination: { page: currentPage, limit: pageSize, total, pages: Math.ceil(total / pageSize) } });
});

const getMyEvents = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { organizer: req.user._id };
  const events = await Event.find(filter).populate('organizer', 'name location bio avatar').sort({ createdAt: -1 });
  res.json({ events });
});

const getEvent = asyncHandler(async (req, res) => {
  const event = await Event.findOne({ _id: req.params.id, status: 'published' }).populate('organizer', 'name location bio avatar');
  if (!event) return res.status(404).json({ message: 'Event not found.' });
  res.json({ event });
});

const createEvent = asyncHandler(async (req, res) => {
  // Every user can host. The first event promotes attendee to organizer, never admin.
  if (req.user.role === 'attendee') {
    await User.updateOne({ _id: req.user._id }, { role: 'organizer' });
    req.user.role = 'organizer';
  }
  const data = pick(req.body, eventFields);
  const event = await Event.create({
    ...data,
    endDate: data.endDate || data.date,
    organizer: req.user._id,
    registeredCount: 0,
    rating: 0,
    reviews: 0,
  });
  await event.populate('organizer', 'name location bio avatar');
  res.status(201).json({ event, userRole: req.user.role, message: 'Event created successfully.' });
});

const updateEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found.' });
  const isOwner = event.organizer.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You can only edit your own events.' });
  }
  const updates = pick(req.body, eventFields);
  if (updates.capacity !== undefined && Number(updates.capacity) < event.registeredCount) {
    return res.status(400).json({ message: `Capacity cannot be lower than the ${event.registeredCount} seats already registered.` });
  }
  Object.assign(event, updates);
  if (updates.date && !updates.endDate) event.endDate = updates.date;
  await event.save();
  await event.populate('organizer', 'name location bio avatar');
  res.json({ event, message: 'Event updated successfully.' });
});

const deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found.' });
  const isOwner = event.organizer.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You can only delete your own events.' });
  }
  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();
  res.json({ message: 'Event and its registrations were deleted.' });
});

module.exports = { listEvents, getMyEvents, getEvent, createEvent, updateEvent, deleteEvent };
