const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Configuration = require('../models/Configuration');
const VersionHistory = require('../models/VersionHistory');
const { decodeStoredValue, encodeStoredValue } = require('../utils/crypto');
const { compareConfigurations } = require('../utils/comparison');
const { recordAudit } = require('../utils/audit');
const { pageOptions, paginated, sendData, escapeRegex } = require('../utils/http');
const { validateConfigurations } = require('../utils/validation');

function publicConfiguration(config) {
  return {
    id: config._id,
    key: config.key,
    value: config.sensitive ? '••••••••' : decodeStoredValue(config.value, false),
    description: config.description,
    category: config.category,
    sensitive: config.sensitive,
    required: config.required,
    project: config.project,
    environment: config.environment,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

function historyValue(value, sensitive) {
  if (value === null || value === undefined) return null;
  return sensitive ? '••••••••' : decodeStoredValue(value, false);
}

async function ownedEnvironment(environmentId, userId) {
  return Environment.findOne({ _id: environmentId, owner: userId }).select('_id project');
}

async function listConfigurations(req, res) {
  const project = await Project.findOne({ _id: req.query.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const filter = { project: project._id };
  if (req.query.environmentId) {
    const environment = await ownedEnvironment(req.query.environmentId, req.user.id);
    if (!environment || String(environment.project) !== String(project._id)) {
      return res.status(404).json({ success: false, message: 'Environment not found' });
    }
    filter.environment = environment._id;
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) filter.$or = [
    { key: { $regex: escapeRegex(req.query.search), $options: 'i' } },
    { description: { $regex: escapeRegex(req.query.search), $options: 'i' } },
  ];
  const { page, limit, skip } = pageOptions(req.query);
  const [configs, total] = await Promise.all([
    Configuration.find(filter).select('+value').sort({ key: 1 }).skip(skip).limit(limit),
    Configuration.countDocuments(filter),
  ]);
  return sendData(res, paginated(configs.map(publicConfiguration), total, page, limit));
}

async function createConfiguration(req, res) {
  const environment = await ownedEnvironment(req.body.environmentId, req.user.id);
  if (!environment || String(environment.project) !== String(req.body.projectId)) {
    return res.status(404).json({ success: false, message: 'Environment not found in the selected project' });
  }
  const config = await Configuration.create({
    key: req.body.key,
    value: encodeStoredValue(req.body.value, Boolean(req.body.sensitive)),
    description: req.body.description || '',
    category: req.body.category || 'General',
    sensitive: Boolean(req.body.sensitive),
    required: Boolean(req.body.required),
    project: environment.project,
    environment: environment._id,
    owner: req.user.id,
  });
  const snapshot = {
    key: config.key,
    value: config.value,
    description: config.description,
    category: config.category,
    sensitive: config.sensitive,
    required: config.required,
  };
  await Promise.all([
    VersionHistory.create({
      configuration: config._id, project: config.project, environment: config.environment, key: config.key,
      action: 'created', previousValue: null, updatedValue: config.value, sensitive: config.sensitive,
      snapshot, actor: req.user.id,
    }),
    recordAudit({
      actor: req.user.id, action: 'configuration.created', entityType: 'configuration', entityId: config._id,
      project: config.project, environment: config.environment, details: { key: config.key, sensitive: config.sensitive },
    }),
  ]);
  return sendData(res, { configuration: publicConfiguration(config) }, 201);
}

async function updateConfiguration(req, res) {
  const config = await Configuration.findOne({ _id: req.params.configurationId, owner: req.user.id }).select('+value');
  if (!config) return res.status(404).json({ success: false, message: 'Configuration not found' });
  const previousSensitive = config.sensitive;
  const previousValue = config.value;
  const previousKey = config.key;
  const fields = ['key', 'description', 'category', 'sensitive', 'required'];
  for (const field of fields) if (req.body[field] !== undefined) config[field] = req.body[field];
  if (req.body.value !== undefined) config.value = encodeStoredValue(req.body.value, config.sensitive);
  else if (req.body.sensitive !== undefined && config.sensitive !== previousSensitive) {
    config.value = encodeStoredValue(decodeStoredValue(previousValue, previousSensitive), config.sensitive);
  }
  await config.save();

  const beforeValue = decodeStoredValue(previousValue, previousSensitive);
  const afterValue = decodeStoredValue(config.value, config.sensitive);
  const snapshot = {
    key: config.key, value: config.value, description: config.description, category: config.category,
    sensitive: config.sensitive, required: config.required,
  };
  await Promise.all([
    VersionHistory.create({
      configuration: config._id, project: config.project, environment: config.environment, key: config.key,
      action: 'updated',
      previousValue: encodeStoredValue(beforeValue, previousSensitive),
      updatedValue: config.value,
      sensitive: previousSensitive || config.sensitive,
      snapshot,
      actor: req.user.id,
    }),
    recordAudit({
      actor: req.user.id, action: 'configuration.updated', entityType: 'configuration', entityId: config._id,
      project: config.project, environment: config.environment,
      details: { key: config.key, previousKey, valueChanged: beforeValue !== afterValue, sensitive: config.sensitive },
    }),
  ]);
  return sendData(res, { configuration: publicConfiguration(config) });
}

async function deleteConfiguration(req, res) {
  const config = await Configuration.findOne({ _id: req.params.configurationId, owner: req.user.id }).select('+value');
  if (!config) return res.status(404).json({ success: false, message: 'Configuration not found' });
  const snapshot = {
    key: config.key, value: config.value, description: config.description, category: config.category,
    sensitive: config.sensitive, required: config.required,
  };
  await Promise.all([
    VersionHistory.create({
      configuration: config._id, project: config.project, environment: config.environment, key: config.key,
      action: 'deleted', previousValue: config.value, updatedValue: null, sensitive: config.sensitive,
      snapshot, actor: req.user.id,
    }),
    recordAudit({
      actor: req.user.id, action: 'configuration.deleted', entityType: 'configuration', entityId: config._id,
      project: config.project, environment: config.environment, details: { key: config.key, sensitive: config.sensitive },
    }),
  ]);
  await config.deleteOne();
  return sendData(res, { message: 'Configuration deleted' });
}

async function compareEnvironments(req, res) {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const { firstEnvironmentId, secondEnvironmentId } = req.query;
  if (!firstEnvironmentId || !secondEnvironmentId || firstEnvironmentId === secondEnvironmentId) {
    return res.status(400).json({ success: false, message: 'Choose two different environments to compare' });
  }
  const environments = await Environment.find({
    _id: { $in: [firstEnvironmentId, secondEnvironmentId] },
    project: project._id,
    owner: req.user.id,
  }).lean();
  if (environments.length !== 2) return res.status(404).json({ success: false, message: 'Both environments must belong to this project' });
  environments.sort((left, right) => (
    String(left._id) === firstEnvironmentId ? -1 : String(right._id) === firstEnvironmentId ? 1 : 0
  ));
  const configs = await Configuration.find({
    project: project._id,
    environment: { $in: [firstEnvironmentId, secondEnvironmentId] },
  }).select('+value');
  const rows = compareConfigurations(configs, firstEnvironmentId, secondEnvironmentId);
  return sendData(res, {
    environments: environments.map(({ _id, name, type }) => ({ id: _id, name, type })),
    summary: rows.reduce((counts, row) => ({ ...counts, [row.status]: (counts[row.status] || 0) + 1 }), {}),
    rows,
  });
}

async function validateEnvironment(req, res) {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const environment = await ownedEnvironment(req.query.environmentId, req.user.id);
  if (!environment || String(environment.project) !== String(project._id)) {
    return res.status(404).json({ success: false, message: 'Environment not found in this project' });
  }
  const configs = await Configuration.find({ project: project._id, environment: environment._id }).select('+value');
  const requiredKeys = await Configuration.distinct('key', {
    project: project._id,
    required: true,
  });
  const values = configs.map((config) => ({
    key: config.key,
    project: config.project,
    environment: config.environment,
    sensitive: config.sensitive,
    readValue: () => decodeStoredValue(config.value, config.sensitive),
  }));
  values.requiredKeys = requiredKeys;
  return sendData(res, { environment: { id: environment._id }, result: validateConfigurations(values) });
}

async function listVersions(req, res) {
  const project = await Project.findOne({ _id: req.query.projectId, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  const filter = { project: project._id };
  if (req.query.environmentId) filter.environment = req.query.environmentId;
  const { page, limit, skip } = pageOptions(req.query);
  const [versions, total] = await Promise.all([
    VersionHistory.find(filter).populate('actor', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    VersionHistory.countDocuments(filter),
  ]);
  return sendData(res, paginated(versions.map((version) => ({
    ...version,
    previousValue: historyValue(version.previousValue, version.sensitive),
    updatedValue: historyValue(version.updatedValue, version.sensitive),
    snapshot: version.snapshot ? { ...version.snapshot, value: historyValue(version.snapshot.value, version.snapshot.sensitive) } : null,
  })), total, page, limit));
}

async function restoreVersion(req, res) {
  const version = await VersionHistory.findById(req.params.versionId);
  if (!version) return res.status(404).json({ success: false, message: 'Version not found' });
  const project = await Project.findOne({ _id: version.project, owner: req.user.id }).select('_id');
  if (!project) return res.status(404).json({ success: false, message: 'Version not found' });
  if (!version.snapshot) return res.status(400).json({ success: false, message: 'This version cannot be restored' });
  const snapshot = version.snapshot;
  const current = await Configuration.findOne({ _id: version.configuration, owner: req.user.id }).select('+value');
  const oldValue = current ? current.value : null;
  let config = current;
  if (!config) {
    config = new Configuration({
      _id: version.configuration,
      project: version.project,
      environment: version.environment,
      owner: req.user.id,
    });
  }
  config.key = snapshot.key;
  config.value = snapshot.value;
  config.description = snapshot.description;
  config.category = snapshot.category;
  config.sensitive = snapshot.sensitive;
  config.required = snapshot.required;
  await config.save();
  await Promise.all([
    VersionHistory.create({
      configuration: config._id, project: config.project, environment: config.environment, key: config.key,
      action: 'restored',
      previousValue: oldValue,
      updatedValue: config.value,
      sensitive: Boolean(snapshot.sensitive || version.sensitive),
      snapshot: { ...snapshot },
      actor: req.user.id,
      restoredFrom: version._id,
    }),
    recordAudit({
      actor: req.user.id, action: 'configuration.restored', entityType: 'version', entityId: version._id,
      project: config.project, environment: config.environment, details: { key: config.key, versionId: String(version._id) },
    }),
  ]);
  return sendData(res, { configuration: publicConfiguration(config) });
}

module.exports = {
  listConfigurations, createConfiguration, updateConfiguration, deleteConfiguration,
  compareEnvironments, validateEnvironment, listVersions, restoreVersion,
  publicConfiguration,
};
