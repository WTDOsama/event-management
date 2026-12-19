const { validationResult } = require('express-validator');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Please check the provided information.',
      errors: errors.array().map((error) => ({ field: error.path, message: error.msg })),
    });
  }
  next();
}

// Prevent MongoDB operator injection in JSON request bodies.
function sanitizeBody(req, _res, next) {
  const clean = (value) => {
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value)
        .filter(([key]) => !key.startsWith('$') && !key.includes('.'))
        .map(([key, item]) => [key, clean(item)]));
    }
    return value;
  };
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  next();
}

module.exports = { validate, sanitizeBody };
