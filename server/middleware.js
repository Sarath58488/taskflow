const jwt = require('jsonwebtoken');
const db = require('./db').db;

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-secret-key-change-in-prod';

const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(payload.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const requireProjectAccess = (role = 'member') => (req, res, next) => {
  const projectId = req.params.projectId || req.params.id;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  // Global admin always has access
  if (req.user.role === 'admin') {
    req.project = project;
    return next();
  }

  const membership = db.prepare(
    'SELECT * FROM project_members WHERE project_id = ? AND user_id = ?'
  ).get(projectId, req.user.id);

  if (!membership) return res.status(403).json({ error: 'Not a project member' });
  if (role === 'admin' && membership.role !== 'admin') {
    return res.status(403).json({ error: 'Project admin access required' });
  }

  req.project = project;
  req.membership = membership;
  next();
};

module.exports = { authenticate, requireAdmin, requireProjectAccess, JWT_SECRET };
