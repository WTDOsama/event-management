const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, updateProfile, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').isLength({ min: 6, max: 72 }).withMessage('Password must be between 6 and 72 characters.'),
], validate, register);

router.post('/login', [
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
], validate, login);

router.get('/me', protect, getMe);
router.put('/profile', protect, [
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('location').optional().trim().isLength({ max: 120 }),
  body('bio').optional().trim().isLength({ max: 240 }),
  body('preferences').optional().isObject(),
  body('preferences.reminders').optional().isBoolean(),
  body('preferences.notifications').optional().isBoolean(),
  body('preferences.newsletter').optional().isBoolean(),
], validate, updateProfile);
router.post('/logout', protect, logout);

module.exports = router;
