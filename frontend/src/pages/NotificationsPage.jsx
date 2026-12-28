import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/constants';

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/notifications');
      setItems(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Alerts for repair requests, technician assignments, diagnoses, estimates, and pickups.
          </p>
        </div>
        {items.some((n) => !n.is_read) && (
          <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading notifications...</div>
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="You're all caught up" description="New repair updates and alerts will appear here." />
      ) : (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                n.is_read ? 'bg-white' : 'bg-blue-50/50'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                </div>
                <p className="text-sm text-slate-600">{n.message}</p>
                <p className="text-xs text-slate-400">{formatDateTime(n.created_at)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.ticket_id && (
                  <Link to={`/tickets/${n.ticket_id}`} className="btn-secondary text-xs py-1 px-2.5">
                    Open {n.ticket_number || 'Ticket'}
                  </Link>
                )}
                {!n.is_read && (
                  <button type="button" onClick={() => markRead(n.id)} className="text-xs font-semibold text-blue-600 hover:underline px-2">
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
