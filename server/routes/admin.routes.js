const express = require('express');
const {
  getAnalytics,
  updatePaperStatus,
  getPendingPapers,
  deletePaper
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

module.exports = router;
