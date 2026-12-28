import { useEffect, useState } from 'react';
import { Save, Shield } from 'lucide-react';
import LocationPicker from '../components/LocationPicker';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function SettingsPage() {
  const { setSettings } = useAuth();
  const [form, setForm] = useState({
    shop_name: '',
    tagline: '',
    phone: '',
    email: '',
    address: '',
    latitude: null,
    longitude: null,
    currency_symbol: '$',
    tax_rate: 8.5,
    default_labor_rate: 45,
    warranty_days: 90,
    ai_auto_classify: true,
    ai_image_assist: true,
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/settings')
      .then((d) => {
        if (d.settings) setForm(d.settings);
      })
      .catch((err) => setError(err.message || 'Could not load shop settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.put('/settings', form);
      setSettings(res.settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Shop Settings &amp; AI Configuration</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage business identity, billing defaults, warranty terms, and AI assistance toggles.
        </p>
      </div>

      {saved && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          Shop settings saved successfully.
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label-text">Shop Name</label>
            <input className="input-field" value={form.shop_name} onChange={(e) => setForm({ ...form, shop_name: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Tagline</label>
            <input className="input-field" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Support Email</label>
            <input className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Phone Number</label>
            <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <LocationPicker
              label="Shop Address & Map Location"
              placeholder="Full shop address, street, area, landmark..."
              value={{
                address: form.address || '',
                latitude: form.latitude ?? null,
                longitude: form.longitude ?? null,
                source: form.latitude != null ? 'manual' : '',
              }}
              onChange={(loc) =>
                setForm((prev) => ({
                  ...prev,
                  address: loc.address,
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                }))
              }
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="label-text">Currency</label>
            <input className="input-field" value={form.currency_symbol} onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Tax Rate (%)</label>
            <input type="number" step="0.1" className="input-field" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label-text">Default Labor</label>
            <input type="number" step="1" className="input-field" value={form.default_labor_rate} onChange={(e) => setForm({ ...form, default_labor_rate: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label-text">Warranty (Days)</label>
            <input type="number" className="input-field" value={form.warranty_days} onChange={(e) => setForm({ ...form, warranty_days: Number(e.target.value) })} />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.ai_auto_classify)}
              onChange={(e) => setForm({ ...form, ai_auto_classify: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span className="text-sm text-slate-700 font-medium">
              Automatically classify new repair requests with Scikit-learn AI
            </span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.ai_image_assist)}
              onChange={(e) => setForm({ ...form, ai_image_assist: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span className="text-sm text-slate-700 font-medium">
              Run OpenCV visual damage screening on uploaded damage photos
            </span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </div>
      </form>

      <div className="card p-5 space-y-2 text-xs text-slate-600">
        <p className="font-bold text-slate-900 flex items-center gap-2 text-sm">
          <Shield className="h-4 w-4 text-blue-600" /> Access Permissions Summary
        </p>
        <p><strong>Shop Owner / Admin:</strong> Full access to tickets, technician assignment, estimates, billing, inventory, analytics, user management, and settings.</p>
        <p><strong>Technician:</strong> Access to assigned jobs, diagnosis notes, workflow status updates, spare-parts logging, repair evidence uploads, and AI assistant.</p>
        <p><strong>Customer:</strong> Access to own devices, repair request submission, status tracking, estimate approval/rejection, invoices, notifications, and AI pre-check.</p>
      </div>
    </div>
  );
}
