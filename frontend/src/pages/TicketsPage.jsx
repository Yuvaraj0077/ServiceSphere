import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Cpu, ExternalLink, MapPin, Plus, Search, Upload, Wrench } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import LocationPicker, { buildGoogleMapsUrl } from '../components/LocationPicker';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  DEVICE_CATEGORIES,
  PRIORITY_STYLES,
  REPAIR_STATUSES,
  STATUS_STYLES,
  formatDate,
} from '../lib/constants';

export default function TicketsPage() {
  const { user, settings } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [devices, setDevices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [aiPreview, setAiPreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  const [form, setForm] = useState({
    customer_id: '',
    device_id: '',
    useNewDevice: true,
    category: 'Mobile',
    brand: '',
    model: '',
    serial_or_imei: '',
    color: '',
    device_condition: '',
    title: '',
    reported_problem: '',
    priority: 'normal',
    service_address: '',
    latitude: null,
    longitude: null,
    location_source: '',
  });

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search) qs.set('search', search);
      const data = await api.get(`/tickets?${qs.toString()}`);
      setTickets(data.tickets || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load repair tickets.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (modalOpen) {
      api.get('/devices').then((d) => setDevices(d.devices || [])).catch(() => {});
      if (user?.role === 'owner') {
        api.get('/users?role=customer').then((d) => setCustomers(d.users || [])).catch(() => {});
      }
    }
  }, [modalOpen, user?.role]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setError('');
    setAiPreview(null);
    setImageFile(null);
    if (searchParams.get('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams);
    }
  };

  const runAiPreview = async () => {
    if (!form.reported_problem.trim()) return;
    try {
      const res = await api.post('/ai/classify', {
        text: `${form.title} ${form.reported_problem}`,
        device_category: form.category,
      });
      setAiPreview(res);
    } catch {
      // ignore preview error
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title: form.title || form.reported_problem.slice(0, 60),
        reported_problem: form.reported_problem,
        device_condition: form.device_condition,
        priority: form.priority,
        service_address: form.service_address,
        latitude: form.latitude,
        longitude: form.longitude,
        location_source: form.location_source,
      };
      if (user?.role === 'owner' && form.customer_id) {
        payload.customer_id = Number(form.customer_id);
      }
      if (!form.useNewDevice && form.device_id) {
        payload.device_id = Number(form.device_id);
      } else {
        payload.device = {
          category: form.category,
          brand: form.brand,
          model: form.model,
          serial_or_imei: form.serial_or_imei,
          color: form.color,
          condition: form.device_condition || 'Good',
        };
      }

      const created = await api.post('/tickets', payload);
      const ticketId = created.ticket.id;

      if (imageFile) {
        try {
          const fd = new FormData();
          fd.append('file', imageFile);
          fd.append('kind', 'damage');
          await api.post(`/tickets/${ticketId}/attachments`, fd);
        } catch {
          // Ticket was already created; do not block navigation or risk duplicate submission
        }
      }

      handleCloseModal();
      navigate(`/tickets/${ticketId}`);
    } catch (err) {
      setError(err.message || 'Could not submit repair request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user?.role === 'technician'
              ? 'Assigned Repair Jobs'
              : user?.role === 'customer'
              ? 'My Repair Requests'
              : 'All Repair Requests'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user?.role === 'technician'
              ? 'Inspect your assigned devices, log spare parts, and move jobs to completion.'
              : user?.role === 'customer'
              ? 'View your submitted repairs, approve estimates, and check pickup OTPs.'
              : 'Manage incoming requests, assign technicians, approve estimates, and monitor turnaround.'}
          </p>
        </div>
        {(user?.role === 'customer' || user?.role === 'owner') && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className={`btn-primary ${user?.role === 'customer' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            <Plus className="h-4 w-4" />
            {user?.role === 'customer' ? 'Submit Repair Request' : 'Create Repair Ticket'}
          </button>
        )}
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input-field pl-9"
            placeholder="Search by ticket #, device, issue, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-64"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All 10 Statuses</option>
          {REPAIR_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && !modalOpen && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading repair tickets...</div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No repair tickets found"
          description="Try adjusting your search or filter, or submit a new repair request."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Ticket</th>
                  <th className="px-5 py-3 text-left font-semibold">Device &amp; Issue</th>
                  <th className="px-5 py-3 text-left font-semibold">AI Category</th>
                  <th className="px-5 py-3 text-left font-semibold">Priority</th>
                  <th className="px-5 py-3 text-left font-semibold">Assigned Tech</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Link to={`/tickets/${t.id}`} className="font-bold text-blue-600 hover:underline">
                        {t.ticket_number}
                      </Link>
                      <p className="text-[11px] text-slate-400">{formatDate(t.created_at)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link to={`/tickets/${t.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
                        {t.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {t.device?.brand} {t.device?.model} ({t.device?.category})
                        {user?.role !== 'customer' && ` • ${t.customer?.full_name}`}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {t.ai_category ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          <Cpu className="h-3 w-3" /> {t.ai_category}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${PRIORITY_STYLES[t.priority]}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {t.technician?.full_name || 'Unassigned'}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[t.status]}`}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={handleCloseModal} title="Submit New Repair Request" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          {user?.role === 'customer' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-bold">Sending request directly to: {settings?.shop_name || 'Your Repair Shop'}</p>
                <p className="text-emerald-800/90 mt-0.5">
                  Private submission — only the shop owner and your assigned technician can view it.
                  {settings?.phone ? ` • ${settings.phone}` : ''}
                </p>
              </div>
              {(settings?.address || settings?.latitude != null) && (
                <a
                  href={buildGoogleMapsUrl(settings?.latitude, settings?.longitude, settings?.address)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline shrink-0"
                >
                  <MapPin className="h-3.5 w-3.5" /> Shop Map <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          {user?.role === 'owner' && (
            <div>
              <label className="label-text">Customer</label>
              <select
                required
                className="input-field"
                value={form.customer_id}
                onChange={(e) => setForm({ ...form, customer_id: e.target.value, device_id: '' })}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {devices.length > 0 && (
            <div className="flex items-center gap-4 text-xs font-semibold">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={form.useNewDevice}
                  onChange={() => setForm({ ...form, useNewDevice: true })}
                />
                Register New Device
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={!form.useNewDevice}
                  onChange={() => setForm({ ...form, useNewDevice: false })}
                />
                Select Existing Device
              </label>
            </div>
          )}

          {!form.useNewDevice ? (
            <div>
              <label className="label-text">Existing Device</label>
              <select
                required
                className="input-field"
                value={form.device_id}
                onChange={(e) => setForm({ ...form, device_id: e.target.value })}
              >
                <option value="">Choose a device...</option>
                {devices
                  .filter((d) => user?.role !== 'owner' || !form.customer_id || Number(d.customer_id) === Number(form.customer_id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.brand} {d.model} ({d.category}) {d.serial_or_imei ? `• ${d.serial_or_imei}` : ''}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label className="label-text">Device Category</label>
                <select
                  className="input-field"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {DEVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Brand</label>
                <input
                  required
                  className="input-field"
                  placeholder="Apple, Samsung, Dell, HP..."
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Model</label>
                <input
                  required
                  className="input-field"
                  placeholder="iPhone 15, XPS 13..."
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Serial / IMEI (Optional)</label>
                <input
                  className="input-field"
                  placeholder="Serial or IMEI number"
                  value={form.serial_or_imei}
                  onChange={(e) => setForm({ ...form, serial_or_imei: e.target.value })}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="label-text">Short Issue Title</label>
              <input
                className="input-field"
                placeholder="e.g., Cracked screen and ghost touch"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Priority</label>
              <select
                className="input-field"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label-text mb-0">Describe the Problem</label>
              <button
                type="button"
                onClick={runAiPreview}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                <Cpu className="h-3.5 w-3.5" />
                Run AI Pre-Check
              </button>
            </div>
            <textarea
              required
              rows={3}
              className="input-field"
              placeholder="Explain what happened, error messages, symptoms..."
              value={form.reported_problem}
              onChange={(e) => setForm({ ...form, reported_problem: e.target.value })}
            />
          </div>

          {aiPreview && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-indigo-600" />
                AI Classification: {aiPreview.category} ({aiPreview.confidence}% confidence)
              </p>
              <p className="text-indigo-900/80">
                Possible cause: {aiPreview.possible_causes?.[0]}
              </p>
              <p className="text-[11px] text-indigo-700/80 italic">{aiPreview.disclaimer}</p>
            </div>
          )}

          <div>
            <label className="label-text">Physical Condition</label>
            <input
              className="input-field"
              placeholder="e.g., Minor scratches on frame, screen cracked at top-right"
              value={form.device_condition}
              onChange={(e) => setForm({ ...form, device_condition: e.target.value })}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <LocationPicker
              label="Service / Pickup Location (Optional)"
              value={{
                address: form.service_address,
                latitude: form.latitude,
                longitude: form.longitude,
                source: form.location_source,
              }}
              onChange={(loc) =>
                setForm((prev) => ({
                  ...prev,
                  service_address: loc.address,
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                  location_source: loc.source,
                }))
              }
            />
          </div>

          <div>
            <label className="label-text">Upload Damage Photo (Optional — AI Image Screening)</label>
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition">
              <Upload className="h-4 w-4" />
              <span>{imageFile ? imageFile.name : 'Choose PNG, JPG, or WEBP photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={handleCloseModal} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Repair Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
