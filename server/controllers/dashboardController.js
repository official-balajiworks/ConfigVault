const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Configuration = require('../models/Configuration');
const AuditLog = require('../models/AuditLog');
const { decodeStoredValue } = require('../utils/crypto');
const { sendData } = require('../utils/http');

async function dashboard(req, res) {
  const projects = await Project.find({ owner: req.user.id }).select('_id name').lean();
  const projectIds = projects.map((project) => project._id);
  const [environments, configurations, activities] = await Promise.all([
    Environment.find({ owner: req.user.id }).select('_id name type project').lean(),
    Configuration.find({ owner: req.user.id }).select('+value key sensitive required environment project').lean(),
    AuditLog.find({ actor: req.user.id }).populate('actor', 'name').sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const health = configurations.map((config) => {
    try {
      return decodeStoredValue(config.value, config.sensitive).trim().length > 0;
    } catch {
      return false;
    }
  });
  const environmentDistribution = ['Development', 'Testing', 'Staging', 'Production'].map((type) => ({
    name: type,
    count: environments.filter((environment) => environment.type === type).length,
  }));
  return sendData(res, {
    stats: {
      projects: projectIds.length,
      environments: environments.length,
      configurations: configurations.length,
      issues: health.filter((valid) => !valid).length,
    },
    environmentDistribution,
    health: {
      total: configurations.length,
      valid: health.filter(Boolean).length,
      percent: health.length ? Math.round((health.filter(Boolean).length / health.length) * 100) : 100,
    },
    projects: projects.map((project) => ({
      ...project,
      environmentCount: environments.filter((environment) => String(environment.project) === String(project._id)).length,
      configurationCount: configurations.filter((config) => String(config.project) === String(project._id)).length,
    })).slice(0, 5),
    activities: activities.map((activity) => ({
      id: activity._id,
      action: activity.action,
      entityType: activity.entityType,
      details: activity.details,
      actor: activity.actor?.name || 'Unknown user',
      createdAt: activity.createdAt,
    })),
  });
}

module.exports = { dashboard };
