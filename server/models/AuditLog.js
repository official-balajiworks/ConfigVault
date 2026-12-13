const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true, maxlength: 80 },
  entityType: { type: String, required: true, enum: ['user', 'project', 'environment', 'configuration', 'version'] },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
  environment: { type: mongoose.Schema.Types.ObjectId, ref: 'Environment', default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

auditLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
