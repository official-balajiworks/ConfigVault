const mongoose = require('mongoose');

const versionHistorySchema = new mongoose.Schema({
  configuration: { type: mongoose.Schema.Types.ObjectId, ref: 'Configuration', index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  environment: { type: mongoose.Schema.Types.ObjectId, ref: 'Environment', required: true, index: true },
  key: { type: String, required: true },
  action: { type: String, required: true, enum: ['created', 'updated', 'deleted', 'restored'] },
  previousValue: { type: String, default: null },
  updatedValue: { type: String, default: null },
  sensitive: { type: Boolean, default: false },
  snapshot: { type: mongoose.Schema.Types.Mixed, default: null },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  restoredFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'VersionHistory', default: null },
}, { timestamps: true });

versionHistorySchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('VersionHistory', versionHistorySchema);
