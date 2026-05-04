const express = require('express');
const db = require('../db').db;
const { authenticate, requireAdmin } = require('../middleware');

const router = express.Router();

// GET /api/dashboard - user's dashboard stats
router.get('/dashboard', authenticate, (req, res) => {
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  let taskQuery, projectQuery;

  if (isAdmin) {
    taskQuery = `
      SELECT t.*, p.name as project_name, u.name as assignee_name
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assignee_id
    `;
    projectQuery = `SELECT COUNT(*) as count FROM projects`;
  } else {
    taskQuery = `
      SELECT t.*, p.name as project_name, u.name as assignee_name
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assignee_id
      WHERE t.assignee_id = ? OR t.creator_id = ?
    `;
    projectQuery = `
      SELECT COUNT(DISTINCT project_id) as count FROM project_members WHERE user_id = ?
    `;
  }

  const allTasks = isAdmin
    ? db.prepare(taskQuery).all()
    : db.prepare(taskQuery).all(userId, userId);

  const projectCount = isAdmin
    ? db.prepare(projectQuery).get().count
    : db.prepare(projectQuery).get(userId).count;

  const now = new Date().toISOString().split('T')[0];

  const stats = {
    total: allTasks.length,
    todo: allTasks.filter(t => t.status === 'todo').length,
    in_progress: allTasks.filter(t => t.status === 'in_progress').length,
    review: allTasks.filter(t => t.status === 'review').length,
    done: allTasks.filter(t => t.status === 'done').length,
    overdue: allTasks.filter(t => t.due_date && t.due_date < now && t.status !== 'done').length,
    project_count: projectCount,
  };

  const recentTasks = allTasks
    .filter(t => t.status !== 'done')
    .sort((a, b) => {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return (priorityOrder[a.priority] - priorityOrder[b.priority]) ||
        (a.due_date || 'zzz').localeCompare(b.due_date || 'zzz');
    })
    .slice(0, 10);

  const overdueTasks = allTasks
    .filter(t => t.due_date && t.due_date < now && t.status !== 'done')
    .slice(0, 5);

  res.json({ stats, recentTasks, overdueTasks });
});

// GET /api/users - admin only: list all users
router.get('/users', authenticate, requireAdmin, (req, res) => {
  const users = db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC').all();
  res.json(users);
});

// PUT /api/users/:id/role - admin only
router.put('/users/:id/role', authenticate, requireAdmin, (req, res) => {
  const { role } = req.body;
  if (!['admin', 'member'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  const user = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(req.params.id);
  res.json(user);
});

// GET /api/users/search?q= - search users to invite
router.get('/users/search', authenticate, (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json([]);
  const users = db.prepare(
    `SELECT id, name, email FROM users WHERE (name LIKE ? OR email LIKE ?) LIMIT 10`
  ).all(`%${q}%`, `%${q}%`);
  res.json(users);
});

module.exports = router;
