import { useCallback, useEffect, useState } from 'react';
import { Laptop, Plus, Smartphone, Tablet } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { DEVICE_CATEGORIES, formatDate } from '../lib/constants';

export default function DevicesPage() {
  const { user } = useAuth();
  const [devices, setDevices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: '',
    category: 'Mobile',
    brand: '',
    model: '',
    serial_or_imei: '',
    color: '',
    condition: 'Good',
    notes: '',
  });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = catFilter ? `?category=${encodeURIComponent(catFilter)}` : '';
      const data = await api.get(`/devices${qs}`);
      setDevices(data.devices || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load devices.');
    } finally {
      setLoading(false);
    }
  }, [catFilter]);

  useEffect(() => {
    load();
    if (user?.role === 'owner') {
      api.get('/users?role=customer').then((d) => setCustomers(d.users || [])).catch(() => {});
    }
  }, [load, user?.role]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/devices', form);
      setModalOpen(false);
      setForm({ customer_id: '', category: 'Mobile', brand: '', model: '', serial_or_imei: '', color: '', condition: 'Good', notes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const iconFor = (cat) => {
    if (cat === 'Laptop' || cat === 'Desktop') return Laptop;
    if (cat === 'Tablet') return Tablet;
    return Smartphone;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user?.role === 'technician'
              ? 'Assigned Job Devices'
              : user?.role === 'customer'
              ? 'My Devices'
              : 'Customer Device Registry'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user?.role === 'technician'
              ? 'Hardware specifications and condition records for jobs assigned to you.'
              : user?.role === 'customer'
              ? 'Manage your saved phones, laptops, desktops, and tablets for faster repairs.'
              : 'Centralized records of all customer mobile phones, laptops, desktops, and tablets.'}
          </p>
        </div>
        {(user?.role === 'customer' || user?.role === 'owner') && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className={`btn-primary ${user?.role === 'customer' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            <Plus className="h-4 w-4" /> {user?.role === 'customer' ? 'Add My Device' : 'Register Device'}
          </button>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['', ...DEVICE_CATEGORIES].map((cat) => (
          <button
            key={cat || 'all'}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              catFilter === cat
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat || 'All Devices'}
          </button>
        ))}
      </div>

      {error && !modalOpen && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading devices...</div>
      ) : devices.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title={user?.role === 'technician' ? 'No assigned job devices yet' : 'No devices registered'}
          description={
            user?.role === 'technician'
              ? 'Devices appear here once the Shop Owner assigns repair jobs to you.'
              : 'Add a device to start tracking its repair history.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map((d) => {
            const Icon = iconFor(d.category);
            return (
              <div key={d.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{d.brand} {d.model}</p>
                      <p className="text-xs text-slate-500">{d.category} {d.color && `• ${d.color}`}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {d.ticket_count || 0} repair(s)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-slate-400">Serial / IMEI</p>
                    <p className="font-medium text-slate-700 truncate">{d.serial_or_imei || '—'}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Owner</p>
                    <p className="font-medium text-slate-700 truncate">{d.customer_name || '—'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-slate-400">Condition</p>
                    <p className="text-slate-700">{d.condition || '—'}</p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">Added {formatDate(d.created_at)}</p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Customer Device">
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}
          {user?.role === 'owner' && (
            <div>
              <label className="label-text">Customer</label>
              <select required className="input-field" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.email})</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Category</label>
              <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {DEVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Color</label>
              <input className="input-field" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Brand</label>
              <input required className="input-field" placeholder="Apple, Dell..." value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Model</label>
              <input required className="input-field" placeholder="iPhone 14, XPS 15..." value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Serial Number / IMEI</label>
            <input className="input-field" value={form.serial_or_imei} onChange={(e) => setForm({ ...form, serial_or_imei: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Physical Condition</label>
            <input className="input-field" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Device</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
