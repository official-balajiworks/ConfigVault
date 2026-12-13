const Project = require('../models/Project');
const AuditLog = require('../models/AuditLog');
const { pageOptions, paginated, sendData } = require('../utils/http');

async function listAuditLogs(req, res) {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = { actor: req.user.id };
  if (req.query.projectId) {
    const project = await Project.findOne({ _id: req.query.projectId, owner: req.user.id }).select('_id');
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    filter.project = project._id;
  }
  if (req.query.action) filter.action = req.query.action;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter).populate('actor', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  return sendData(res, paginated(logs, total, page, limit));
}

module.exports = { listAuditLogs };
