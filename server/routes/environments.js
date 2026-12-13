const express = require('express');
const { body, param } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, validateRequest } = require('../utils/http');
const controller = require('../controllers/environmentController');

const router = express.Router();
router.use(authenticate);
router.patch('/:environmentId', [
  param('environmentId').isMongoId(),
  body('name').optional().trim().notEmpty().isLength({ max: 60 }),
  body('type').optional().isIn(['Development', 'Testing', 'Staging', 'Production']),
  body('description').optional().trim().isLength({ max: 500 }),
], validateRequest, asyncHandler(controller.updateEnvironment));
router.delete('/:environmentId', param('environmentId').isMongoId(), validateRequest, asyncHandler(controller.deleteEnvironment));

module.exports = router;
