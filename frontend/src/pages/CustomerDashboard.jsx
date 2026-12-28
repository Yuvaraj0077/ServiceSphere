import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CreditCard, ExternalLink, MapPin, Phone, Plus, Smartphone, Wrench } from 'lucide-react';
import { buildGoogleMapsUrl } from '../components/LocationPicker';
import StatCard from '../components/StatCard';
import StatusTimeline from '../components/StatusTimeline';
import { api } from '../lib/api';
import { STATUS_STYLES, formatCurrency } from '../lib/constants';

export default function CustomerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(setData)
      .catch((err) => setError(err.message || 'Could not load your portal.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading your portal...</div>;
  }
  if (error) {
    return <div className="card p-6 text-sm text-rose-700 bg-rose-50 border-rose-200">{error}</div>;
  }

  const kpis = data?.kpis || {};
  const symbol = data?.settings?.currency_symbol || '$';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Repair Portal</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track your mobile and computer repairs, approve estimates, and view invoices.
          </p>
        </div>
        <Link to="/tickets?new=1" className="btn-primary bg-emerald-600 hover:bg-emerald-700">
          <Plus className="h-4 w-4" />
          Submit Repair Request
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="My Devices" value={kpis.total_devices || 0} icon={Smartphone} tone="blue" />
        <StatCard label="Active Repairs" value={kpis.active_repairs || 0} icon={Wrench} tone="violet" />
        <StatCard
          label="Pending Approvals"
          value={kpis.pending_approvals || 0}
          icon={AlertCircle}
          tone={kpis.pending_approvals > 0 ? 'amber' : 'slate'}
        />
        <StatCard
          label="Total Paid"
          value={formatCurrency(kpis.total_spent, symbol)}
          icon={CreditCard}
          tone="emerald"
        />
      </div>

      {/* Your Repair Shop Card */}
      <div className="card p-4 sm:p-5 border-emerald-200/80 bg-emerald-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 text-sm">
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Your Service Center</p>
          <p className="font-bold text-slate-900">{data?.settings?.shop_name || 'ServiceSphere Repair Center'}</p>
          <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
            {data?.settings?.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" /> {data.settings.address}
              </span>
            )}
            {data?.settings?.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-emerald-600" /> {data.settings.phone}
              </span>
            )}
          </p>
        </div>
        {(data?.settings?.address || data?.settings?.latitude != null) && (
          <a
            href={buildGoogleMapsUrl(data?.settings?.latitude, data?.settings?.longitude, data?.settings?.address)}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs py-1.5 shrink-0"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Get Directions <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {(data?.pending_approval_tickets || []).length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-bold text-amber-900 mb-3 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            Estimates Waiting for Your Approval
          </h2>
          <div className="space-y-2.5">
            {data.pending_approval_tickets.map((t) => (
              <div
                key={t.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-white border border-amber-200/80 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {t.ticket_number} — {t.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t.device?.brand} {t.device?.model} • Estimated Total:{' '}
                    <span className="font-bold text-slate-900">
                      {formatCurrency(t.estimated_total, symbol)}
                    </span>
                  </p>
                </div>
                <Link to={`/tickets/${t.id}`} className="btn-primary text-xs py-1.5">
                  Review &amp; Approve
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Active Repair Progress</h2>
          <Link to="/tickets" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
            All tickets <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {(data?.active_tickets || []).length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            No active repairs right now. Submit a repair request whenever you need service.
          </div>
        ) : (
          <div className="space-y-4">
            {data.active_tickets.map((t) => (
              <div key={t.id} className="card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link to={`/tickets/${t.id}`} className="text-sm font-bold text-blue-600 hover:underline">
                        {t.ticket_number}
                      </Link>
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[t.status]}`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.device?.brand} {t.device?.model} • Assigned Tech:{' '}
                      {t.technician?.full_name || 'Pending assignment'}
                    </p>
                  </div>
                  <Link to={`/tickets/${t.id}`} className="btn-secondary text-xs py-1.5 shrink-0">
                    Open Details
                  </Link>
                </div>
                <StatusTimeline currentStatus={t.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
