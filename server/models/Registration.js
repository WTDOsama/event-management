const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  attendeeName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  attendeeEmail: { type: String, required: true, trim: true, lowercase: true },
  quantity: { type: Number, required: true, min: 1, max: 6, default: 1 },
  ticketNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
  qrValue: { type: String, required: true },
  qrCode: { type: String, default: '' },
  activeKey: { type: String, select: false },
  status: { type: String, enum: ['confirmed', 'cancelled', 'checked-in'], default: 'confirmed', index: true },
  emailSent: { type: Boolean, default: false },
  reminderSent: { type: Boolean, default: false },
  checkedInAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

// A partial unique index prevents duplicate active tickets, including under concurrent requests.
// Cancelling unsets activeKey, allowing the attendee to register again later.
registrationSchema.index(
  { activeKey: 1 },
  { unique: true, partialFilterExpression: { activeKey: { $type: 'string' } } },
);
registrationSchema.index({ event: 1, status: 1, createdAt: -1 });
registrationSchema.index({ user: 1, createdAt: -1 });

registrationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret.__v;
    delete ret.activeKey;
    return ret;
  },
});

module.exports = mongoose.model('Registration', registrationSchema);
