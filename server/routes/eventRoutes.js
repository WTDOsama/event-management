const express = require('express');
const { body } = require('express-validator');
const { listEvents, getMyEvents, getEvent, createEvent, updateEvent, deleteEvent } = require('../controllers/eventController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { isValidTimeZone } = require('../utils/dateTime');

const timezoneValidation = body('timezone').optional().custom((value) => isValidTimeZone(value)).withMessage('Choose a valid IANA timezone.');

const router = express.Router();
const organizersOnly = [protect, authorize('organizer', 'admin')];

router.get('/', listEvents);
router.get('/mine/list', protect, getMyEvents);
router.get('/:id', getEvent);

router.post('/', protect, [
  body('title').trim().isLength({ min: 5, max: 80 }),
  body('description').trim().isLength({ min: 20, max: 600 }),
  body('category').trim().notEmpty(),
  body('date').isISO8601(),
  body('endDate').optional({ nullable: true }).isISO8601(),
  body('time').matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('endTime').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezoneValidation,
  body('venue').trim().notEmpty(),
  body('city').trim().notEmpty(),
  body('address').trim().notEmpty(),
  body('capacity').isInt({ min: 1, max: 100000 }),
  body('price').optional().isFloat({ min: 0, max: 100000 }),
  body('status').optional().isIn(['draft', 'published']),
], validate, createEvent);

router.put('/:id', organizersOnly, [
  body('title').optional().trim().isLength({ min: 5, max: 80 }),
  body('description').optional().trim().isLength({ min: 20, max: 600 }),
  body('date').optional().isISO8601(),
  body('endDate').optional({ nullable: true }).isISO8601(),
  body('time').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('endTime').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezoneValidation,
  body('capacity').optional().isInt({ min: 1, max: 100000 }),
  body('price').optional().isFloat({ min: 0, max: 100000 }),
  body('status').optional().isIn(['draft', 'published']),
], validate, updateEvent);
router.delete('/:id', organizersOnly, deleteEvent);

module.exports = router;
