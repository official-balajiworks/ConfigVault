const AuditLog = require('../models/AuditLog');

async function recordAudit({ actor, action, entityType, entityId, project, environment, details = {} }) {
  await AuditLog.create({ actor, action, entityType, entityId, project, environment, details });
}

module.exports = { recordAudit };
