const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Configuration = require('../models/Configuration');
const VersionHistory = require('../models/VersionHistory');
const AuditLog = require('../models/AuditLog');
const { recordAudit } = require('../utils/audit');
const { pageOptions, paginated, sendData, escapeRegex } = require('../utils/http');

async function listProjects(req, res) {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = { owner: req.user.id };
  if (req.query.search) filter.$or = [
    { name: { $regex: escapeRegex(req.query.search), $options: 'i' } },
    { identifier: { $regex: escapeRegex(req.query.search), $options: 'i' } },
  ];
  const [projects, total] = await Promise.all([
    Project.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Project.countDocuments(filter),
  ]);
  const ids = projects.map((project) => project._id);
  const [environmentCounts, configurationCounts] = await Promise.all([
    Environment.aggregate([{ $match: { project: { $in: ids } } }, { $group: { _id: '$project', count: { $sum: 1 } } }]),
    Configuration.aggregate([{ $match: { project: { $in: ids } } }, { $group: { _id: '$project', count: { $sum: 1 } } }]),
  ]);
  const envCountMap = new Map(environmentCounts.map((item) => [String(item._id), item.count]));
  const configCountMap = new Map(configurationCounts.map((item) => [String(item._id), item.count]));
  return sendData(res, paginated(projects.map((project) => ({
    ...project,
    environmentCount: envCountMap.get(String(project._id)) || 0,
    configurationCount: configCountMap.get(String(project._id)) || 0,
  })), total, page, limit));
}

async function createProject(req, res) {
  const project = await Project.create({
    name: req.body.name,
    identifier: req.body.identifier,
    description: req.body.description || '',
    owner: req.user.id,
  });
  await recordAudit({ actor: req.user.id, action: 'project.created', entityType: 'project', entityId: project._id, project: project._id });
  return sendData(res, { project }, 201);
}

async function getProject(req, res) {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id }).lean();
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const [environments, configurations] = await Promise.all([
    Environment.countDocuments({ project: project._id }),
    Configuration.countDocuments({ project: project._id }),
  ]);
  return sendData(res, { project: { ...project, environmentCount: environments, configurationCount: configurations } });
}

async function updateProject(req, res) {
  const updates = {};
  for (const field of ['name', 'identifier', 'description']) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  const project = await Project.findOneAndUpdate(
    { _id: req.params.projectId, owner: req.user.id },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  await recordAudit({ actor: req.user.id, action: 'project.updated', entityType: 'project', entityId: project._id, project: project._id });
  return sendData(res, { project });
}

async function deleteProject(req, res) {
  const project = await Project.findOneAndDelete({ _id: req.params.projectId, owner: req.user.id });
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  await Promise.all([
    Configuration.deleteMany({ project: project._id }),
    Environment.deleteMany({ project: project._id }),
    VersionHistory.deleteMany({ project: project._id }),
    AuditLog.deleteMany({ project: project._id }),
  ]);
  await recordAudit({ actor: req.user.id, action: 'project.deleted', entityType: 'project', entityId: project._id, project: project._id, details: { name: project.name } });
  return sendData(res, { message: 'Project deleted' });
}

module.exports = { listProjects, createProject, getProject, updateProject, deleteProject };
