const express = require('express');
const { body, param, query } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, validateRequest } = require('../utils/http');
const controller = require('../controllers/configurationController');

const router = express.Router();
router.use(authenticate);
router.get('/', [
  query('projectId').isMongoId(),
  query('environmentId').optional().isMongoId(),
  query('search').optional().trim().isLength({ max: 120 }),
  query('category').optional().trim().isLength({ max: 60 }),
], validateRequest, asyncHandler(controller.listConfigurations));
router.post('/', [
  body('projectId').isMongoId(),
  body('environmentId').isMongoId(),
  body('key').trim().toUpperCase().matches(/^[A-Z][A-Z0-9_]{0,119}$/),
  body('value').isString().isLength({ max: 20000 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('category').optional().trim().isLength({ max: 60 }),
  body('sensitive').optional().isBoolean(),
  body('required').optional().isBoolean(),
], validateRequest, asyncHandler(controller.createConfiguration));
router.patch('/:configurationId', [
  param('configurationId').isMongoId(),
  body('key').optional().trim().toUpperCase().matches(/^[A-Z][A-Z0-9_]{0,119}$/),
  body('value').optional().isString().isLength({ max: 20000 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('category').optional().trim().isLength({ max: 60 }),
  body('sensitive').optional().isBoolean(),
  body('required').optional().isBoolean(),
], validateRequest, asyncHandler(controller.updateConfiguration));
router.delete('/:configurationId', param('configurationId').isMongoId(), validateRequest, asyncHandler(controller.deleteConfiguration));
router.get('/versions', [
  query('projectId').isMongoId(),
  query('environmentId').optional().isMongoId(),
], validateRequest, asyncHandler(controller.listVersions));
router.post('/versions/:versionId/restore', param('versionId').isMongoId(), validateRequest, asyncHandler(controller.restoreVersion));

module.exports = router;
