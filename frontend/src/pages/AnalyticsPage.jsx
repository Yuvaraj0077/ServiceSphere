import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, DollarSign, Wrench } from 'lucide-react';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/constants';

const PIE_COLORS = ['#2563eb', '#0ea5e9', '#6366f1', '#10b981', '#f59e0b'];

export default function AnalyticsPage() {
  const { settings } = useAuth();
  const symbol = settings?.currency_symbol || '$';
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/analytics/reports')
      .then(setReport)
      .catch((err) => setError(err.message || 'Could not load analytics report.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Generating analytics report...</div>;
  }
  if (error) {
    return <div className="card p-6 text-sm text-rose-700 bg-rose-50 border-rose-200">{error}</div>;
  }

  const s = report?.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports &amp; Business Analytics</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Track repair volume, revenue, technician workload, spare-parts usage, and recurring problems.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Tickets" value={s.total_tickets || 0} subtitle={`${s.pending || 0} pending`} icon={Wrench} tone="blue" />
        <StatCard label="Completed Repairs" value={s.completed || 0} icon={CheckCircle2} tone="emerald" />
        <StatCard
          label="Revenue Collected"
          value={formatCurrency(s.total_collected, symbol)}
          subtitle={`Billed ${formatCurrency(s.total_billed, symbol)}`}
          icon={DollarSign}
          tone="violet"
        />
        <StatCard label="Low Stock Items" value={s.low_stock_items || 0} subtitle={`${formatCurrency(s.outstanding, symbol)} unpaid`} icon={AlertTriangle} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Common Repair Problems (AI Categorized)</h2>
          <div className="h-64 flex items-center justify-center">
            {(report?.common_problems || []).length === 0 ? (
              <p className="text-xs text-slate-400">No repair problem data yet.</p>
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.common_problems || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="problem" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Frequently Repaired Device Categories</h2>
          <div className="h-64 flex items-center justify-center">
            {(report?.by_category || []).length === 0 ? (
              <p className="text-xs text-slate-400">No device category data yet.</p>
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={report?.by_category || []} dataKey="count" nameKey="category" outerRadius={90} label>
                  {(report?.by_category || []).map((entry, idx) => (
                    <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Technician Workload</h2>
          <div className="h-64 flex items-center justify-center">
            {(report?.technician_workload || []).length === 0 ? (
              <p className="text-xs text-slate-400">Add technicians in Team &amp; Customers to track workload.</p>
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.technician_workload || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="active" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Active" />
                <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} name="Completed" />
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Revenue Trend</h2>
          <div className="h-64 flex items-center justify-center">
            {(report?.revenue_series || []).length === 0 ? (
              <p className="text-xs text-slate-400">No payments recorded yet.</p>
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.revenue_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val, symbol)} />
                <Bar dataKey="revenue" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Spare-Parts Usage Summary</h2>
        {(report?.parts_usage || []).length === 0 ? (
          <p className="text-xs text-slate-500">No spare-parts usage logged yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {report.parts_usage.map((p) => (
              <div key={p.part} className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 truncate pr-2">{p.part}</span>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                  {p.quantity}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
