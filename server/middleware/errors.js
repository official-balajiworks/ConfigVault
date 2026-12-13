function notFound(req, res) {
  return res.status(404).json({ success: false, message: 'API route not found' });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body contains invalid JSON' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request body is too large' });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: 'Request data is invalid', errors: Object.values(error.errors).map((item) => item.message) });
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    return res.status(409).json({ success: false, message: `A record with this ${field} already exists` });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid resource identifier' });
  }
  if (error.message === 'Origin is not allowed by CORS') {
    return res.status(403).json({ success: false, message: error.message });
  }
  console.error(error);
  return res.status(500).json({ success: false, message: 'An unexpected server error occurred' });
}

module.exports = { notFound, errorHandler };
