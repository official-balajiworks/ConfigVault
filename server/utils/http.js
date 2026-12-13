const { validationResult } = require('express-validator');

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function sendData(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map(({ type, msg, path, location }) => ({ type, msg, path, location }));
    return res.status(400).json({ success: false, message: 'Request validation failed', errors });
  }
  return next();
}

function pageOptions(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function paginated(data, total, page, limit) {
  return { items: data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { asyncHandler, sendData, validateRequest, pageOptions, paginated, escapeRegex };
