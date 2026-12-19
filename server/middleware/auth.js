const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Please log in to continue.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET || 'development-only-secret-change-me');
  } catch {
    return res.status(401).json({ message: 'Your session is invalid or has expired. Please log in again.' });
  }

  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ message: 'This account no longer exists.' });
  req.user = user;
  next();
});

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

module.exports = { protect, authorize };
