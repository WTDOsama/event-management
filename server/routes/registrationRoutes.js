const express = require('express');
const { body } = require('express-validator');
const {
  createRegistration, getMyRegistrations, cancelRegistration, checkInAttendee,
  verifyTicket, getEventAttendees, exportAttendees,
} = require('../controllers/registrationController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();
const managersOnly = [protect, authorize('organizer', 'admin')];

router.post('/', protect, [
  body('eventId').isMongoId().withMessage('A valid event is required.'),
  body('attendeeName').trim().isLength({ min: 2, max: 80 }),
  body('attendeeEmail').isEmail().normalizeEmail(),
  body('quantity').optional().isInt({ min: 1, max: 6 }),
], validate, createRegistration);
router.get('/my', protect, getMyRegistrations);
router.get('/verify/:ticketNumber', verifyTicket);
router.get('/event/:eventId/attendees', managersOnly, getEventAttendees);
router.get('/event/:eventId/export', managersOnly, exportAttendees);
router.delete('/:id', protect, cancelRegistration);
router.patch('/:id/check-in', managersOnly, checkInAttendee);

module.exports = router;
