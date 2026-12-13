const mongoose = require('mongoose');

const environmentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  type: { type: String, required: true, enum: ['Development', 'Testing', 'Staging', 'Production'] },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });

environmentSchema.index(
  { project: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

module.exports = mongoose.model('Environment', environmentSchema);
