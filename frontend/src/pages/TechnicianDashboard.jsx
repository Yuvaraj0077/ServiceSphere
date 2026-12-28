import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ClipboardList, Cpu, Search, Wrench } from 'lucide-react';
import StatCard from '../components/StatCard';
import { api } from '../lib/api';
import { PRIORITY_STYLES, STATUS_STYLES, formatDate } from '../lib/constants';

export default function TechnicianDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(setData)
      .catch((err) => setError(err.message || 'Could not load technician workbench.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading technician workbench...</div>;
  }
  if (error) {
    return <div className="card p-6 text-sm text-rose-700 bg-rose-50 border-rose-200">{error}</div>;
  }

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Technician Workbench</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Inspect assigned devices, record diagnosis, log spare parts, and complete jobs.
          </p>
        </div>
        <Link to="/ai-assistant" className="btn-secondary">
          <Cpu className="h-4 w-4 text-indigo-600" />
          Open AI Assistant
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Assigned Active" value={kpis.assigned_active || 0} icon={ClipboardList} tone="blue" />
        <StatCard label="Needs Inspection" value={kpis.needs_inspection || 0} icon={Search} tone="amber" />
        <StatCard label="In Progress" value={kpis.in_progress || 0} icon={Wrench} tone="violet" />
        <StatCard label="Completed Jobs" value={kpis.completed_jobs || 0} icon={CheckCircle2} tone="emerald" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">Assigned Repair Queue</h2>
          <Link to="/tickets" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
            All jobs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {(data?.assigned_tickets || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No active jobs assigned right now.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.assigned_tickets.map((t) => (
              <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">{t.ticket_number}</span>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_STYLES[t.priority]}`}>
                      {t.priority}
                    </span>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[t.status]}`}>
                      {t.status}
                    </span>
                    {t.ai_category && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        <Cpu className="h-3 w-3" /> {t.ai_category}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                  <p className="text-xs text-slate-500">
                    {t.device?.category}: {t.device?.brand} {t.device?.model} • Customer: {t.customer?.full_name} • Received {formatDate(t.created_at)}
                  </p>
                </div>
                <Link to={`/tickets/${t.id}`} className="btn-primary bg-violet-600 hover:bg-violet-700 text-xs py-2 shrink-0">
                  Open Job Workbench
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
