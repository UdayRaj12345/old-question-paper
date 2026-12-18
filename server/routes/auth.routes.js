const express = require('express');
const {
  register,
  login,
  verifyEmail,
  resendVerification,
  getMe,
  updateDetails,
  logout,
  forgotPassword,
  resetPassword
} = require('../controllers/auth.controller');

const { protect } = require('../middleware/auth.middleware');
const { validateRequest } = require('../middleware/validation.middleware');
const { registerValidator, loginValidator } = require('../validators/auth.validator');

const router = express.Router();

router.post('/register', registerValidator, validateRequest, register);
router.post('/login', loginValidator, validateRequest, login);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerification);
router.post('/logout', protect, logout);
router.get('/profile', protect, getMe);
router.put('/profile', protect, updateDetails);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password', resetPassword)

module.exports = router;
