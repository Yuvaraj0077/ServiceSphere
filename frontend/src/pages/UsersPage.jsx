import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDate } from '../lib/constants';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', specialty: '', role: 'technician', password: '' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = roleFilter ? `?role=${roleFilter}` : '';
      const data = await api.get(`/users${qs}`);
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', form);
      setModalOpen(false);
      setForm({ full_name: '', email: '', phone: '', specialty: '', role: 'technician', password: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (u) => {
    setError('');
    try {
      await api.put(`/users/${u.id}`, { is_active: !u.is_active });
      load();
    } catch (err) {
      setError(err.message || 'Could not update user status.');
    }
  };

  const changeRole = async (u, nextRole) => {
    if (nextRole === u.role) return;
    setError('');
    try {
      await api.put(`/users/${u.id}`, { role: nextRole });
      load();
    } catch (err) {
      setError(err.message || 'Could not update user role.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team &amp; Customers</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage technicians, customer profiles, workload, and account access.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Technician / User
        </button>
      </div>

      <div className="flex gap-2">
        {[
          { val: '', label: 'All Users' },
          { val: 'technician', label: 'Technicians' },
          { val: 'customer', label: 'Customers' },
          { val: 'owner', label: 'Owners' },
        ].map((item) => (
          <button
            key={item.val}
            type="button"
            onClick={() => setRoleFilter(item.val)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              roleFilter === item.val
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && !modalOpen && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading users...</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">User</th>
                  <th className="px-5 py-3 text-left font-semibold">Role</th>
                  <th className="px-5 py-3 text-left font-semibold">Specialty / Contact</th>
                  <th className="px-5 py-3 text-left font-semibold">Activity</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{u.full_name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.id === currentUser?.id ? (
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700">
                          {u.role} (You)
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${u.full_name}`}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                          value={u.role}
                          onChange={(e) => changeRole(u, e.target.value)}
                        >
                          <option value="customer">Customer</option>
                          <option value="technician">Technician</option>
                          <option value="owner">Shop Owner</option>
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {u.specialty && <p className="font-medium text-slate-800">{u.specialty}</p>}
                      <p>{u.phone || '—'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {u.role === 'technician' ? `${u.active_jobs || 0} active / ${u.completed_jobs || 0} done` :
                       u.role === 'customer' ? `${u.total_tickets || 0} ticket(s)` :
                       `Joined ${formatDate(u.created_at)}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" onClick={() => toggleActive(u)} className="btn-secondary text-xs py-1 px-2.5">
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create User Account">
        <form onSubmit={handleCreate} className="space-y-3">
          {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="label-text">Full Name</label>
            <input required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Email</label>
              <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Role</label>
              <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="technician">Technician</option>
                <option value="customer">Customer</option>
                <option value="owner">Owner / Admin</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Phone</label>
              <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Specialty (Tech)</label>
              <input className="input-field" placeholder="Displays, Motherboards..." value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Password (min 8 characters)</label>
            <input type="password" required minLength={8} placeholder="Set a secure password" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
