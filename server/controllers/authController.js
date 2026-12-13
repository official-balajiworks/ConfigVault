const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { recordAudit } = require('../utils/audit');
const { sendData } = require('../utils/http');

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    preferences: user.preferences,
    createdAt: user.createdAt,
  };
}

async function register(req, res) {
  const { name, email, password } = req.body;
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  await recordAudit({ actor: user._id, action: 'user.registered', entityType: 'user', entityId: user._id });
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  return sendData(res, { user: publicUser(user), token }, 201);
}

async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    return res.status(401).json({ success: false, message: 'Email or password is incorrect' });
  }
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  await recordAudit({ actor: user._id, action: 'user.logged_in', entityType: 'user', entityId: user._id });
  return sendData(res, { user: publicUser(user), token });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ success: false, message: 'Account no longer exists' });
  return sendData(res, { user: publicUser(user) });
}

async function updateProfile(req, res) {
  const user = req.body.password
    ? await User.findById(req.user.id).select('+passwordHash')
    : await User.findById(req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
  if (req.body.password !== undefined) {
    const valid = await bcrypt.compare(req.body.currentPassword || '', user.passwordHash);
    if (!valid) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    user.passwordHash = await bcrypt.hash(req.body.password, 12);
  }
  if (req.body.name !== undefined) user.name = req.body.name;
  if (req.body.email !== undefined) user.email = req.body.email;
  if (req.body.preferences !== undefined) {
    if (req.body.preferences.theme !== undefined) user.preferences.theme = req.body.preferences.theme;
    if (req.body.preferences.compactMode !== undefined) user.preferences.compactMode = req.body.preferences.compactMode;
  }
  await user.save();
  await recordAudit({ actor: user._id, action: 'user.profile_updated', entityType: 'user', entityId: user._id });
  return sendData(res, { user: publicUser(user) });
}

module.exports = { register, login, me, updateProfile };
