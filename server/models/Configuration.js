const mongoose = require('mongoose');

const configurationSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true, uppercase: true, maxlength: 120, match: /^[A-Z][A-Z0-9_]*$/ },
  value: { type: String, required: true, select: false, maxlength: 20000 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  category: { type: String, trim: true, maxlength: 60, default: 'General' },
  sensitive: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  environment: { type: mongoose.Schema.Types.ObjectId, ref: 'Environment', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });

configurationSchema.index({ environment: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Configuration', configurationSchema);
