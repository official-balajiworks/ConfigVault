const express = require('express');
const { body } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { authRateLimit } = require('../middleware/rateLimit');
const { asyncHandler, validateRequest } = require('../utils/http');
const controller = require('../controllers/authController');

const router = express.Router();
const loginLimiter = authRateLimit({ max: 10 });

router.post('/register', loginLimiter, [
  body('name').trim().notEmpty().isLength({ max: 80 }),
  body('email').trim().isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8, max: 128 }),
], validateRequest, asyncHandler(controller.register));
router.post('/login', loginLimiter, [
  body('email').trim().isEmail().normalizeEmail(),
  body('password').isString().notEmpty().isLength({ max: 128 }),
], validateRequest, asyncHandler(controller.login));
router.get('/me', authenticate, asyncHandler(controller.me));
router.patch('/profile', authenticate, [
  body('name').optional().trim().notEmpty().isLength({ max: 80 }),
  body('email').optional().trim().isEmail().normalizeEmail(),
  body('currentPassword').optional().isString().isLength({ max: 128 }),
  body('password').optional().isString().isLength({ min: 8, max: 128 }),
  body('preferences.theme').optional().isIn(['light', 'dark', 'system']),
  body('preferences.compactMode').optional().isBoolean(),
], validateRequest, asyncHandler(controller.updateProfile));

module.exports = router;
