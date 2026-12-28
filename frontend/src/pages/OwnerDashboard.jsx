import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  Plus,
  Wrench,
} from 'lucide-react';
import StatCard from '../components/StatCard';
import { api } from '../lib/api';
import { STATUS_STYLES, formatCurrency, formatDate } from '../lib/constants';

export default function OwnerDashboard() {
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/analytics/dashboard'), api.get('/ai/insights')])
      .then(([dash, ai]) => {
        setData(dash);
        setInsights(ai);
      })
      .catch((err) => setError(err.message || 'Could not load dashboard data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading shop dashboard...</div>;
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Shop Operations Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live overview of repair requests, revenue, inventory alerts, and AI insights.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/analytics" className="btn-secondary">
            View Reports
          </Link>
          <Link to="/tickets?new=1" className="btn-primary">
            <Plus className="h-4 w-4" />
            New Repair Ticket
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Requests"
          value={kpis.total_requests || 0}
          subtitle={`${kpis.pending_repairs || 0} active in pipeline`}
          icon={Wrench}
          tone="blue"
        />
        <StatCard
          label="Completed Repairs"
          value={kpis.completed_repairs || 0}
          subtitle={`${kpis.awaiting_approval || 0} awaiting estimate approval`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Collected Revenue"
          value={formatCurrency(kpis.total_revenue, symbol)}
          subtitle={`${formatCurrency(kpis.outstanding_balance, symbol)} outstanding`}
          icon={DollarSign}
          tone="violet"
        />
        <StatCard
          label="Low Stock Alerts"
          value={kpis.low_stock_count || 0}
          subtitle={`${kpis.total_technicians || 0} techs • ${kpis.total_customers || 0} customers`}
          icon={AlertTriangle}
          tone={kpis.low_stock_count > 0 ? 'amber' : 'slate'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Repair Requests */}
        <div className="card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Recent Repair Requests</h2>
            <Link to="/tickets" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Ticket</th>
                  <th className="px-5 py-3 text-left font-semibold">Device &amp; Customer</th>
                  <th className="px-5 py-3 text-left font-semibold">Technician</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recent_tickets || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                      No repair requests yet. Create your first ticket or wait for customer submissions.
                    </td>
                  </tr>
                ) : (data?.recent_tickets || []).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Link to={`/tickets/${t.id}`} className="font-semibold text-blue-600 hover:underline">
                        {t.ticket_number}
                      </Link>
                      <p className="text-[11px] text-slate-400">{formatDate(t.created_at)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900 truncate max-w-[200px]">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.device?.brand} {t.device?.model} • {t.customer?.full_name}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {t.technician ? t.technician.full_name : (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                          <Clock className="h-3 w-3" /> Unassigned
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[t.status] || 'bg-slate-100'}`}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: AI Insights + Low Stock */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
                  <Cpu className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">AI Business Insights</h2>
              </div>
              <Link to="/ai-assistant" className="text-xs font-semibold text-blue-600 hover:underline">
                AI Lab
              </Link>
            </div>
            <div className="space-y-2.5">
              {(insights?.insights || []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  AI insights will appear automatically once repair tickets and spare parts are recorded.
                </p>
              ) : (insights?.insights || []).slice(0, 4).map((item, i) => (
                <div
                  key={i}
                  className={`rounded-lg border p-3 text-xs ${
                    item.severity === 'warning'
                      ? 'border-amber-200 bg-amber-50/60 text-amber-900'
                      : item.severity === 'positive'
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 opacity-85 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Low Stock Spare Parts</h2>
              <Link to="/inventory" className="text-xs font-semibold text-blue-600 hover:underline">
                Manage
              </Link>
            </div>
            {(data?.low_stock_parts || []).length === 0 ? (
              <p className="text-xs text-slate-500">All spare parts are above reorder threshold.</p>
            ) : (
              <ul className="space-y-2">
                {data.low_stock_parts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 text-xs rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                      <p className="text-slate-500">{p.sku}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-200/70 px-2 py-0.5 font-bold text-amber-900">
                      {p.quantity} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
