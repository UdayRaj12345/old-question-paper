const express = require('express');
const {
  getAnalytics,
  updatePaperStatus,
  getPendingPapers,
  deletePaper,
  getUsers,
  updateUserBlockStatus,
  promoteUserToAdmin
} = require('../controllers/admin.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

// All routes require Admin role
router.use(protect);
router.use(authorize('Admin'));

router.get('/analytics', getAnalytics);
router.get('/papers/pending', getPendingPapers);
router.put('/papers/:id/status', updatePaperStatus);
router.delete('/papers/:id', deletePaper);
router.get('/users', getUsers);
router.put('/users/:id/block', updateUserBlockStatus);
router.put('/users/:id/promote', promoteUserToAdmin);

module.exports = router;
