const express = require('express');
const { body, param } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, validateRequest } = require('../utils/http');
const project = require('../controllers/projectController');
const environment = require('../controllers/environmentController');
const configuration = require('../controllers/configurationController');

const router = express.Router();
router.use(authenticate);
router.get('/', asyncHandler(project.listProjects));
router.post('/', [
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('identifier').trim().matches(/^[a-z0-9][a-z0-9-]{1,39}$/),
  body('description').optional().trim().isLength({ max: 1000 }),
], validateRequest, asyncHandler(project.createProject));
router.get('/:projectId', param('projectId').isMongoId(), validateRequest, asyncHandler(project.getProject));
router.patch('/:projectId', [
  param('projectId').isMongoId(),
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('identifier').optional().trim().matches(/^[a-z0-9][a-z0-9-]{1,39}$/),
  body('description').optional().trim().isLength({ max: 1000 }),
], validateRequest, asyncHandler(project.updateProject));
router.delete('/:projectId', param('projectId').isMongoId(), validateRequest, asyncHandler(project.deleteProject));
router.get('/:projectId/environments', param('projectId').isMongoId(), validateRequest, asyncHandler(environment.listEnvironments));
router.post('/:projectId/environments', [
  param('projectId').isMongoId(),
  body('name').trim().notEmpty().isLength({ max: 60 }),
  body('type').isIn(['Development', 'Testing', 'Staging', 'Production']),
  body('description').optional().trim().isLength({ max: 500 }),
], validateRequest, asyncHandler(environment.createEnvironment));
router.get('/:projectId/compare', [
  param('projectId').isMongoId(),
], validateRequest, asyncHandler(configuration.compareEnvironments));
router.get('/:projectId/validate', [
  param('projectId').isMongoId(),
], validateRequest, asyncHandler(configuration.validateEnvironment));

module.exports = router;
