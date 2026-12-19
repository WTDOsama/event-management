const mongoose = require('mongoose');
const { isValidTimeZone, eventStart, eventEnd } = require('../utils/dateTime');

const agendaSchema = new mongoose.Schema({
  time: { type: String, required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
}, { _id: false });

const eventSchema = new mongoose.Schema({
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: [true, 'Event title is required'], trim: true, minlength: 5, maxlength: 80 },
  description: { type: String, required: [true, 'Description is required'], trim: true, minlength: 20, maxlength: 600 },
  longDescription: { type: String, trim: true, maxlength: 5000, default: '' },
  category: { type: String, required: true, trim: true, maxlength: 60, index: true },
  date: { type: Date, required: [true, 'Event date is required'], index: true },
  endDate: { type: Date, default: null },
  time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: '23:59' },
  timezone: {
    type: String, default: 'UTC', trim: true,
    validate: { validator: isValidTimeZone, message: 'Choose a valid IANA timezone.' },
  },
  startAt: { type: Date, index: true },
  endAt: { type: Date, index: true },
  venue: { type: String, required: true, trim: true, maxlength: 160 },
  city: { type: String, required: true, trim: true, maxlength: 100, index: true },
  address: { type: String, required: true, trim: true, maxlength: 240 },
  capacity: { type: Number, required: true, min: 1, max: 100000 },
  registeredCount: { type: Number, default: 0, min: 0 },
  price: { type: Number, default: 0, min: 0, max: 100000 },
  image: { type: String, default: '/images/networking.jpg', maxlength: 1000 },
  status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
  featured: { type: Boolean, default: false },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviews: { type: Number, default: 0, min: 0 },
  tags: [{ type: String, trim: true, maxlength: 40 }],
  agenda: [agendaSchema],
}, { timestamps: true });

eventSchema.pre('validate', function calculateSchedule() {
  if (!this.date || !this.time) return;
  try {
    this.startAt = eventStart(this);
    this.endAt = eventEnd(this);
    if (this.endAt < this.startAt) this.invalidate('endTime', 'The event end must be after its start.');
  } catch (error) {
    this.invalidate('time', error.message);
  }
});

eventSchema.index({ status: 1, startAt: 1 });
eventSchema.index({ category: 1, city: 1, status: 1 });
eventSchema.index({ title: 'text', description: 'text', venue: 'text', city: 'text' });

eventSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Event', eventSchema);
