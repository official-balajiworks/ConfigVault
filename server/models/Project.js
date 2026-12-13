const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  identifier: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9][a-z0-9-]{1,39}$/,
  },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });

projectSchema.index({ owner: 1, identifier: 1 }, { unique: true });

module.exports = mongoose.model('Project', projectSchema);
