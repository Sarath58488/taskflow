import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { formatDistanceToNow, isPast, parseISO } from 'date-fns';
import { AlertTriangle, Clock, CheckCircle2, ListTodo, ArrowRight } from 'lucide-react';

const PRI_LABEL = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };

function DueBadge({ date }) {
  if (!date) return null;
  const d = parseISO(date);
  const overdue = isPast(d);
  return (
    <span className={`text-xs ${overdue ? 'due-overdue' : 'due-ok'}`} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      <Clock size={11} />{formatDistanceToNow(d, { addSuffix: true })}
    </span>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard').then(r => setData(r.data));
  }, []);

  if (!data) return <div className="page"><p className="text-muted">Loading…</p></div>;

  const { stats, recentTasks, overdueTasks } = data;

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Good to see you, {user.name.split(' ')[0]} 👋</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card blue"><div className="stat-label">Total Tasks</div><div className="stat-value">{stats.total}</div></div>
        <div className="stat-card"><div className="stat-label">To Do</div><div className="stat-value" style={{ color: 'var(--text2)' }}>{stats.todo}</div></div>
        <div className="stat-card blue"><div className="stat-label">In Progress</div><div className="stat-value">{stats.in_progress}</div></div>
        <div className="stat-card yellow"><div className="stat-label">In Review</div><div className="stat-value">{stats.review}</div></div>
        <div className="stat-card green"><div className="stat-label">Done</div><div className="stat-value">{stats.done}</div></div>
        <div className="stat-card red"><div className="stat-label">Overdue</div><div className="stat-value">{stats.overdue}</div></div>
        <div className="stat-card accent"><div className="stat-label">Projects</div><div className="stat-value">{stats.project_count}</div></div>
      </div>

      <div className="grid-2" style={{ gap: 20 }}>
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>Active Tasks</h2>
            <Link to="/projects" className="btn btn-ghost btn-sm" style={{ gap: 4 }}>View all <ArrowRight size={13} /></Link>
          </div>
          {recentTasks.length === 0
            ? <div className="empty"><div className="empty-title">No active tasks</div></div>
            : <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recentTasks.map(t => (
                  <Link key={t.id} to={`/projects/${t.project_id}`}>
                    <div className="task-card card-sm">
                      <div className="flex items-center gap-2">
                        <span className={`badge badge-${t.priority}`}>{PRI_LABEL[t.priority]}</span>
                        <span className={`badge badge-${t.status}`}>{t.status.replace('_', ' ')}</span>
                      </div>
                      <div className="task-title truncate">{t.title}</div>
                      <div className="flex items-center gap-2" style={{ marginTop: 2 }}>
                        <span className="text-xs text-muted truncate">{t.project_name}</span>
                        <DueBadge date={t.due_date} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
          }
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} style={{ color: 'var(--red)' }} />
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>Overdue</h2>
            <span className="badge badge-urgent">{overdueTasks.length}</span>
          </div>
          {overdueTasks.length === 0
            ? <div className="empty"><CheckCircle2 size={32} style={{ color: 'var(--green)', margin: '0 auto 8px' }} /><div className="empty-title">All clear!</div></div>
            : <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {overdueTasks.map(t => (
                  <Link key={t.id} to={`/projects/${t.project_id}`}>
                    <div className="task-card card-sm" style={{ borderColor: 'rgba(248,113,113,0.25)' }}>
                      <div className="task-title truncate">{t.title}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted">{t.project_name}</span>
                        <DueBadge date={t.due_date} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
          }
        </div>
      </div>
    </div>
  );
}
