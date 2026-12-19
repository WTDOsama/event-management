const bcrypt = require('bcryptjs');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const signToken = require('../utils/token');
const { pick } = require('../utils/helpers');

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }
  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, password: hashedPassword });
  return res.status(201).json({ token: signToken(user), user });
});

const login = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase().trim();
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(req.body.password))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  const safeUser = user.toJSON();
  return res.json({ token: signToken(user), user: safeUser });
});

const getMe = asyncHandler(async (req, res) => res.json({ user: req.user }));

const updateProfile = asyncHandler(async (req, res) => {
  const updates = pick(req.body, ['name', 'location', 'bio', 'avatar']);
  if (req.body.email && req.body.email.toLowerCase().trim() !== req.user.email) {
    const email = req.body.email.toLowerCase().trim();
    if (await User.exists({ email, _id: { $ne: req.user._id } })) {
      return res.status(409).json({ message: 'That email is already in use.' });
    }
    updates.email = email;
  }
  if (req.body.preferences && typeof req.body.preferences === 'object') {
    const allowed = pick(req.body.preferences, ['reminders', 'notifications', 'newsletter']);
    if (Object.values(allowed).some((value) => typeof value !== 'boolean')) {
      return res.status(400).json({ message: 'Notification preferences must be true or false.' });
    }
    const current = req.user.preferences || {};
    updates.preferences = {
      reminders: allowed.reminders ?? current.reminders ?? true,
      notifications: allowed.notifications ?? current.notifications ?? true,
      newsletter: allowed.newsletter ?? current.newsletter ?? false,
    };
  }
  const user = await User.findByIdAndUpdate(req.user._id, updates, { returnDocument: 'after', runValidators: true });
  res.json({ user, message: 'Profile updated successfully.' });
});

const logout = asyncHandler(async (_req, res) => {
  // JWTs are stateless; the client removes its token. Add a token denylist if revocation is required.
  res.json({ message: 'Logged out successfully.' });
});

module.exports = { register, login, getMe, updateProfile, logout };
