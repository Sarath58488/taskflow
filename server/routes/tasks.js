const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../db').db;
const { authenticate, requireProjectAccess } = require('../middleware');

const router = express.Router({ mergeParams: true });

const enrichTask = (task) => {
  if (!task) return null;
  const assignee = task.assignee_id
    ? db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(task.assignee_id)
    : null;
  const creator = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(task.creator_id);
  return { ...task, assignee, creator };
};

// GET /api/projects/:projectId/tasks
router.get('/', authenticate, requireProjectAccess(), (req, res) => {
  const { status, priority, assignee_id } = req.query;
  let query = `SELECT t.* FROM tasks t WHERE t.project_id = ?`;
  const params = [req.params.projectId];

  if (status) { query += ` AND t.status = ?`; params.push(status); }
  if (priority) { query += ` AND t.priority = ?`; params.push(priority); }
  if (assignee_id) { query += ` AND t.assignee_id = ?`; params.push(assignee_id); }

  query += ` ORDER BY 
    CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END,
    t.due_date ASC NULLS LAST, t.created_at DESC`;

  const tasks = db.prepare(query).all(...params).map(enrichTask);
  res.json(tasks);
});

// POST /api/projects/:projectId/tasks
router.post('/', authenticate, requireProjectAccess(), [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('description').optional().trim(),
  body('assignee_id').optional().isInt(),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('due_date').optional().isISO8601(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { title, description, assignee_id, priority = 'medium', due_date } = req.body;

  // Validate assignee is a project member
  if (assignee_id) {
    const isMember = db.prepare(
      'SELECT id FROM project_members WHERE project_id = ? AND user_id = ?'
    ).get(req.params.projectId, assignee_id);
    if (!isMember && req.user.role !== 'admin') {
      return res.status(400).json({ error: 'Assignee must be a project member' });
    }
  }

  const result = db.prepare(`
    INSERT INTO tasks (title, description, project_id, assignee_id, creator_id, priority, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title, description || null, req.params.projectId, assignee_id || null, req.user.id, priority, due_date || null);

  const task = enrichTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid));
  res.status(201).json(task);
});

// GET /api/projects/:projectId/tasks/:taskId
router.get('/:taskId', authenticate, requireProjectAccess(), (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?')
    .get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const comments = db.prepare(`
    SELECT c.*, u.name as user_name FROM task_comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.task_id = ? ORDER BY c.created_at ASC
  `).all(req.params.taskId);

  res.json({ ...enrichTask(task), comments });
});

// PUT /api/projects/:projectId/tasks/:taskId
router.put('/:taskId', authenticate, requireProjectAccess(), [
  body('title').optional().trim().notEmpty(),
  body('description').optional().trim(),
  body('status').optional().isIn(['todo', 'in_progress', 'review', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('assignee_id').optional({ nullable: true }),
  body('due_date').optional({ nullable: true }).isISO8601(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?')
    .get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Members can only update status on their own tasks
  const isProjectAdmin = req.membership?.role === 'admin' || req.user.role === 'admin';
  if (!isProjectAdmin && task.assignee_id !== req.user.id && task.creator_id !== req.user.id) {
    // Allow status updates only
    const allowedKeys = Object.keys(req.body).filter(k => k !== 'status');
    if (allowedKeys.length > 0) {
      return res.status(403).json({ error: 'You can only update the status of tasks assigned to you' });
    }
  }

  const fields = ['title', 'description', 'status', 'priority', 'assignee_id', 'due_date'];
  const updates = [];
  const values = [];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f] === '' ? null : req.body[f]);
    }
  });

  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.taskId);
  db.prepare(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const updated = enrichTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.taskId));
  res.json(updated);
});

// DELETE /api/projects/:projectId/tasks/:taskId
router.delete('/:taskId', authenticate, requireProjectAccess(), (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?')
    .get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const isProjectAdmin = req.membership?.role === 'admin' || req.user.role === 'admin';
  if (!isProjectAdmin && task.creator_id !== req.user.id) {
    return res.status(403).json({ error: 'Only task creator or admin can delete' });
  }

  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.taskId);
  res.json({ message: 'Task deleted' });
});

// POST /api/projects/:projectId/tasks/:taskId/comments
router.post('/:taskId/comments', authenticate, requireProjectAccess(), [
  body('content').trim().notEmpty().withMessage('Comment content required'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const task = db.prepare('SELECT id FROM tasks WHERE id = ? AND project_id = ?')
    .get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const result = db.prepare(
    'INSERT INTO task_comments (task_id, user_id, content) VALUES (?, ?, ?)'
  ).run(req.params.taskId, req.user.id, req.body.content);

  const comment = db.prepare(`
    SELECT c.*, u.name as user_name FROM task_comments c
    JOIN users u ON u.id = c.user_id WHERE c.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json(comment);
});

module.exports = router;
