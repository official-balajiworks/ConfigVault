const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { dashboard } = require('../controllers/dashboardController');

const router = express.Router();
router.get('/', authenticate, asyncHandler(dashboard));

module.exports = router;
