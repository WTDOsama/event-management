const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const { sanitizeBody } = require('./middleware/validate');
const { startReminderScheduler } = require('./utils/reminders');

const app = express();
const PORT = Number(process.env.PORT || 3001);
const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
const allowedOrigins = clientUrl.split(',').map((origin) => origin.trim());

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", ...allowedOrigins],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'", 'https://*.e2b.app'],
    },
  } : false,
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') return callback(null, true);
    return callback(new Error('This origin is not allowed by CORS.'));
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(sanitizeBody);
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-7', legacyHeaders: false }));

if (process.env.NODE_ENV !== 'test') {
  app.use((req, _res, next) => {
    if (process.env.NODE_ENV === 'development') console.log(`${req.method} ${req.path}`);
    next();
  });
}

app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  database: mongoose.connection.readyState === 1 ? 'connected' : 'not_configured',
  timestamp: new Date().toISOString(),
}));

app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'The API database is not configured. Add MONGODB_URI to server/.env or keep the frontend in demo mode.' });
  }
  next();
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));
app.use('/api/registrations', require('./routes/registrationRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api', (_req, res) => res.status(404).json({ message: 'API route not found.' }));

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0 }));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
} else {
  app.get('/', (_req, res) => res.json({ name: 'Gatherly API', health: '/api/health', documentation: 'See README.md' }));
}

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier provided.' });
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: 'Validation failed.', errors: Object.values(error.errors).map((item) => ({ field: item.path, message: item.message })) });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'A record with these unique details already exists.' });
  if (error.message === 'This origin is not allowed by CORS.') return res.status(403).json({ message: error.message });
  return res.status(error.status || 500).json({
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong. Please try again.' : error.message,
  });
});

async function start() {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production.');
  }
  if (process.env.MONGODB_URI) {
    await connectDB();
    startReminderScheduler();
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error('MONGODB_URI is required in production.');
  } else {
    console.warn('MONGODB_URI is not set. API is in degraded mode; the React demo remains fully usable.');
  }
  const server = app.listen(PORT, '0.0.0.0', () => console.log(`Gatherly server listening on port ${PORT}`));
  return server;
}

if (require.main === module) {
  start().catch((error) => {
    console.error(`Server startup failed: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { app, start };
