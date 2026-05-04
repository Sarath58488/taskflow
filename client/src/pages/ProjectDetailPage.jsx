import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { Plus, Trash2, Edit2, Users, X, UserPlus, ChevronLeft, MessageSquare } from 'lucide-react';
import { format, parseISO, isPast } from 'date-fns';

const STATUSES = ['todo', 'in_progress', 'review', 'done'];
const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };
const STATUS_COLORS = { todo: 'var(--text3)', in_progress: 'var(--blue)', review: 'var(--yellow)', done: 'var(--green)' };
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

function TaskModal({ task, project, members, onClose, onSaved, onDeleted, currentUser }) {
  const isNew = !task;
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    assignee_id: task?.assignee_id || '',
    due_date: task?.due_date || '',
  });
  const [comments, setComments] = useState(task?.comments || []);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    const payload = { ...form, assignee_id: form.assignee_id || null, due_date: form.due_date || null };
    try {
      let res;
      if (isNew) {
        res = await api.post(`/projects/${project.id}/tasks`, payload);
      } else {
        res = await api.put(`/projects/${project.id}/tasks/${task.id}`, payload);
      }
      onSaved(res.data, !isNew);
      onClose();
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.msg || err.response?.data?.error || 'Error saving');
    } finally { setLoading(false); }
  };

  const del = async () => {
    if (!confirm('Delete this task?')) return;
    await api.delete(`/projects/${project.id}/tasks/${task.id}`);
    onDeleted(task.id);
    onClose();
  };

  const addComment = async () => {
    if (!newComment.trim()) return;
    const res = await api.post(`/projects/${project.id}/tasks/${task.id}/comments`, { content: newComment });
    setComments(c => [...c, res.data]);
    setNewComment('');
  };

  const isAdmin = currentUser.role === 'admin' || project?.my_role === 'admin';
  const canEdit = isAdmin || task?.creator_id === currentUser.id || task?.assignee_id === currentUser.id;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 600 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
          <h2 className="modal-title" style={{ margin: 0 }}>{isNew ? 'New Task' : 'Edit Task'}</h2>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={save}>
          <div className="form-group">
            <label className="label">Title *</label>
            <input className="input" required value={form.title} onChange={set('title')} placeholder="Task title" />
          </div>
          <div className="form-group">
            <label className="label">Description</label>
            <textarea className="input" value={form.description} onChange={set('description')} placeholder="Task details…" />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={set('status')}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={set('priority')}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="label">Assignee</label>
              <select className="input" value={form.assignee_id} onChange={set('assignee_id')}>
                <option value="">Unassigned</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Due Date</label>
              <input className="input" type="date" value={form.due_date} onChange={set('due_date')} />
            </div>
          </div>
          <div className="modal-footer">
            {!isNew && isAdmin && <button type="button" className="btn btn-danger btn-sm" onClick={del}><Trash2 size={13} /></button>}
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : 'Save'}</button>
          </div>
        </form>

        {!isNew && (
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2" style={{ marginBottom: 12 }}>
              <MessageSquare size={15} style={{ color: 'var(--text2)' }} />
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Comments ({comments.length})</span>
            </div>
            {comments.map(c => (
              <div key={c.id} style={{ marginBottom: 10, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                <div className="flex items-center gap-2" style={{ marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{c.user_name}</span>
                  <span className="text-xs text-muted">{format(parseISO(c.created_at), 'MMM d, HH:mm')}</span>
                </div>
                <p className="text-sm">{c.content}</p>
              </div>
            ))}
            <div className="flex gap-2" style={{ marginTop: 10 }}>
              <input className="input" placeholder="Add a comment…" value={newComment}
                onChange={e => setNewComment(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), addComment())} />
              <button type="button" className="btn btn-primary btn-sm" onClick={addComment}>Post</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InviteModal({ project, onClose, onMemberAdded }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await api.post(`/projects/${project.id}/members`, { email, role });
      onMemberAdded();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Error adding member');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 400 }}>
        <h2 className="modal-title">Invite Member</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="label">Email Address</label>
            <input className="input" type="email" placeholder="user@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="label">Project Role</label>
            <select className="input" value={role} onChange={e => setRole(e.target.value)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Adding…' : 'Add Member'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskCard({ task, onClick }) {
  const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done';
  return (
    <div className="task-card" onClick={() => onClick(task)}>
      <div className="flex items-center gap-2">
        <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        {overdue && <span className="badge badge-urgent">overdue</span>}
      </div>
      <div className="task-title">{task.title}</div>
      {task.due_date && (
        <div className={`text-xs ${overdue ? 'due-overdue' : 'due-ok'}`}>
          Due {format(parseISO(task.due_date), 'MMM d')}
        </div>
      )}
      {task.assignee && (
        <div className="flex items-center gap-2 text-xs text-muted" style={{ marginTop: 2 }}>
          <div className="avatar sm">{task.assignee.name[0]}</div>
          {task.assignee.name}
        </div>
      )}
    </div>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadProject = useCallback(() => {
    api.get(`/projects/${id}`).then(r => setProject(r.data));
  }, [id]);

  const loadTasks = useCallback(() => {
    api.get(`/projects/${id}/tasks`).then(r => setTasks(r.data));
  }, [id]);

  useEffect(() => {
    Promise.all([
      api.get(`/projects/${id}`),
      api.get(`/projects/${id}/tasks`)
    ]).then(([pr, tr]) => {
      setProject(pr.data);
      setTasks(tr.data);
    }).finally(() => setLoading(false));
  }, [id]);

  const isAdmin = user.role === 'admin' || project?.members?.find(m => m.id === user.id)?.project_role === 'admin';

  const handleTaskSaved = (task, isUpdate) => {
    if (isUpdate) setTasks(ts => ts.map(t => t.id === task.id ? task : t));
    else setTasks(ts => [task, ...ts]);
  };

  const handleTaskDeleted = (taskId) => {
    setTasks(ts => ts.filter(t => t.id !== taskId));
  };

  const openTask = async (task) => {
    const res = await api.get(`/projects/${id}/tasks/${task.id}`);
    setSelectedTask(res.data);
  };

  if (loading) return <div className="page"><p className="text-muted">Loading…</p></div>;
  if (!project) return <div className="page"><p className="text-muted">Project not found</p></div>;

  const members = project.members || [];

  return (
    <div className="page" style={{ maxWidth: '100%', padding: '32px 24px' }}>
      <div className="page-header">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')} style={{ marginBottom: 12 }}>
          <ChevronLeft size={14} /> Projects
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">{project.name}</h1>
            {project.description && <p className="page-subtitle">{project.description}</p>}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setShowMembers(!showMembers)}>
              <Users size={14} /> {members.length} members
            </button>
            {isAdmin && (
              <button className="btn btn-ghost btn-sm" onClick={() => setShowInvite(true)}>
                <UserPlus size={14} /> Invite
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => setShowNew(true)}>
              <Plus size={14} /> Task
            </button>
          </div>
        </div>
      </div>

      {showMembers && (
        <div className="card mb-4">
          <div className="flex items-center justify-between mb-4">
            <h3 style={{ fontWeight: 700 }}>Team Members</h3>
            <button className="btn btn-icon btn-ghost btn-sm" onClick={() => setShowMembers(false)}><X size={14} /></button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {members.map(m => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg3)', padding: '8px 12px', borderRadius: 8 }}>
                <div className="avatar sm">{m.name[0]}</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.8rem' }}>{m.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text3)' }}>{m.email}</div>
                </div>
                <span className={`badge badge-${m.project_role}`}>{m.project_role}</span>
                {isAdmin && m.id !== user.id && (
                  <button className="btn btn-icon btn-ghost btn-sm" onClick={async () => {
                    await api.delete(`/projects/${id}/members/${m.id}`);
                    loadProject();
                  }}><X size={12} /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="kanban">
        {STATUSES.map(status => {
          const col = tasks.filter(t => t.status === status);
          return (
            <div key={status} className="kanban-col">
              <div className="kanban-header">
                <span className="kanban-title" style={{ color: STATUS_COLORS[status] }}>{STATUS_LABELS[status]}</span>
                <span className="kanban-count">{col.length}</span>
              </div>
              <div className="kanban-tasks">
                {col.map(t => <TaskCard key={t.id} task={t} onClick={openTask} />)}
              </div>
            </div>
          );
        })}
      </div>

      {showNew && (
        <TaskModal task={null} project={project} members={members} currentUser={user}
          onClose={() => setShowNew(false)}
          onSaved={handleTaskSaved} onDeleted={handleTaskDeleted} />
      )}
      {selectedTask && (
        <TaskModal task={selectedTask} project={project} members={members} currentUser={user}
          onClose={() => setSelectedTask(null)}
          onSaved={handleTaskSaved} onDeleted={handleTaskDeleted} />
      )}
      {showInvite && (
        <InviteModal project={project} onClose={() => setShowInvite(false)} onMemberAdded={loadProject} />
      )}
    </div>
  );
}
