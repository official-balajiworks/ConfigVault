const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Configuration = require('../models/Configuration');
const VersionHistory = require('../models/VersionHistory');
const AuditLog = require('../models/AuditLog');
const { recordAudit } = require('../utils/audit');
const { sendData } = require('../utils/http');

async function listEnvironments(req, res) {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const environments = await Environment.find({ project: project._id }).sort({ createdAt: 1 }).lean();
  const ids = environments.map((environment) => environment._id);
  const counts = await Configuration.aggregate([
    { $match: { environment: { $in: ids } } },
    { $group: { _id: '$environment', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
  return sendData(res, { environments: environments.map((environment) => ({
    ...environment,
    configurationCount: countMap.get(String(environment._id)) || 0,
  })) });
}

async function createEnvironment(req, res) {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const environment = await Environment.create({ ...req.body, project: project._id, owner: req.user.id });
  await recordAudit({ actor: req.user.id, action: 'environment.created', entityType: 'environment', entityId: environment._id, project: project._id, environment: environment._id });
  return sendData(res, { environment }, 201);
}

async function updateEnvironment(req, res) {
  const updates = {};
  for (const field of ['name', 'type', 'description']) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  const environment = await Environment.findOneAndUpdate(
    { _id: req.params.environmentId, owner: req.user.id },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!environment) return res.status(404).json({ success: false, message: 'Environment not found' });
  await recordAudit({ actor: req.user.id, action: 'environment.updated', entityType: 'environment', entityId: environment._id, project: environment.project, environment: environment._id });
  return sendData(res, { environment });
}

async function deleteEnvironment(req, res) {
  const environment = await Environment.findOneAndDelete({ _id: req.params.environmentId, owner: req.user.id });
  if (!environment) return res.status(404).json({ success: false, message: 'Environment not found' });
  await Promise.all([
    Configuration.deleteMany({ environment: environment._id }),
    VersionHistory.deleteMany({ environment: environment._id }),
    AuditLog.deleteMany({ environment: environment._id }),
  ]);
  await recordAudit({ actor: req.user.id, action: 'environment.deleted', entityType: 'environment', entityId: environment._id, project: environment.project, environment: environment._id, details: { name: environment.name } });
  return sendData(res, { message: 'Environment deleted' });
}

module.exports = { listEnvironments, createEnvironment, updateEnvironment, deleteEnvironment };
