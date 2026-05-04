import { useEffect, useState } from 'react';
import api from '../api';
import { format, parseISO } from 'date-fns';
import { Shield, User } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    api.get('/users').then(r => setUsers(r.data));
  }, []);

  const updateRole = async (userId, role) => {
    const res = await api.put(`/users/${userId}/role`, { role });
    setUsers(us => us.map(u => u.id === res.data.id ? res.data : u));
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">User Management</h1>
        <p className="page-subtitle">{users.length} registered users</p>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="avatar sm">{u.name[0]}</div>
                    <span style={{ fontWeight: 600 }}>{u.name}</span>
                  </div>
                </td>
                <td className="text-muted">{u.email}</td>
                <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                <td className="text-muted text-sm">{format(parseISO(u.created_at), 'MMM d, yyyy')}</td>
                <td>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => updateRole(u.id, u.role === 'admin' ? 'member' : 'admin')}>
                    {u.role === 'admin'
                      ? <><User size={12} /> Make Member</>
                      : <><Shield size={12} /> Make Admin</>
                    }
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
