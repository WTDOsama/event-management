const jwt = require('jsonwebtoken');

function signToken(user) {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production.');
  }
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET || 'development-only-secret-change-me',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

module.exports = signToken;
