const express = require('express');
const { query } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, validateRequest } = require('../utils/http');
const { listAuditLogs } = require('../controllers/auditController');

const router = express.Router();
router.get('/', authenticate, [
  query('projectId').optional().isMongoId(),
  query('action').optional().trim().isLength({ max: 80 }),
], validateRequest, asyncHandler(listAuditLogs));

module.exports = router;
