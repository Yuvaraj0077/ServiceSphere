import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import LocationPicker, { buildGoogleMapsUrl, buildMapEmbedUrl } from '../components/LocationPicker';
import StatusTimeline from '../components/StatusTimeline';
import { useAuth } from '../context/AuthContext';
import { api, resolveAssetUrl } from '../lib/api';
import {
  PRIORITY_STYLES,
  REPAIR_STATUSES,
  STATUS_STYLES,
  formatCurrency,
  formatDateTime,
} from '../lib/constants';

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user, settings, refreshNotifications } = useAuth();
  const symbol = settings?.currency_symbol || '$';

  const [ticket, setTicket] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [partsCatalog, setPartsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [pickupOtpInput, setPickupOtpInput] = useState('');
  const [diagForm, setDiagForm] = useState({ inspection_notes: '', diagnosis: '', repair_notes: '' });
  const [estForm, setEstForm] = useState({ estimated_labor: 0, estimated_parts: 0, estimate_notes: '' });
  const [partPick, setPartPick] = useState({ part_id: '', quantity: 1 });
  const [uploading, setUploading] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [locForm, setLocForm] = useState({ address: '', latitude: null, longitude: null, source: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/tickets/${id}`);
      const t = data.ticket;
      setTicket(t);
      setNewStatus(t.status);
      setDiagForm({
        inspection_notes: t.inspection_notes || '',
        diagnosis: t.diagnosis || '',
        repair_notes: t.repair_notes || '',
      });
      setEstForm({
        estimated_labor: t.estimated_labor || 0,
        estimated_parts: t.estimated_parts || 0,
        estimate_notes: t.estimate_notes || '',
      });
      setLocForm({
        address: t.service_address || '',
        latitude: t.latitude ?? null,
        longitude: t.longitude ?? null,
        source: t.location_source || '',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    if (user?.role === 'owner') {
      api.get('/users/technicians').then((d) => setTechnicians(d.technicians || [])).catch(() => {});
    }
    if (user?.role === 'owner' || user?.role === 'technician') {
      api.get('/inventory/parts').then((d) => setPartsCatalog(d.parts || [])).catch(() => {});
    }
  }, [load, user?.role]);

  const flash = (msg) => {
    setError('');
    setFeedback(msg);
    refreshNotifications();
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleAssign = async (techId) => {
    try {
      const res = await api.put(`/tickets/${id}/assign`, { technician_id: techId || null });
      setTicket(res.ticket);
      setNewStatus(res.ticket.status);
      flash('Technician assignment updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStatusUpdate = async () => {
    try {
      const payload = { status: newStatus, note: statusNote };
      if (newStatus === 'Delivered' && ticket.pickup_otp_required) {
        payload.pickup_otp = pickupOtpInput.trim();
      }
      const res = await api.put(`/tickets/${id}/status`, payload);
      setTicket(res.ticket);
      setStatusNote('');
      setPickupOtpInput('');
      flash(`Status updated to "${newStatus}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRegenerateOtp = async () => {
    try {
      const res = await api.post(`/tickets/${id}/regenerate-pickup-otp`);
      setTicket(res.ticket);
      flash(res.message || 'New Pickup OTP issued.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveDiagnosis = async (markComplete = false) => {
    try {
      const res = await api.put(`/tickets/${id}/diagnosis`, { ...diagForm, mark_complete: markComplete });
      setTicket(res.ticket);
      setNewStatus(res.ticket.status);
      flash(markComplete ? 'Diagnosis completed & team notified.' : 'Diagnosis notes saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleShareEstimate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/tickets/${id}/estimate`, estForm);
      setTicket(res.ticket);
      setNewStatus(res.ticket.status);
      flash('Estimate shared with customer.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEstimateDecision = async (action) => {
    try {
      const res = await api.post(`/tickets/${id}/estimate-response`, { action });
      setTicket(res.ticket);
      setNewStatus(res.ticket.status);
      flash(action === 'approve' ? 'Estimate approved! Repair can proceed.' : 'Estimate rejected.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddPart = async (e) => {
    e.preventDefault();
    if (!partPick.part_id) return;
    try {
      const res = await api.post(`/tickets/${id}/parts`, {
        part_id: Number(partPick.part_id),
        quantity: Number(partPick.quantity || 1),
      });
      setTicket(res.ticket);
      setEstForm((prev) => ({ ...prev, estimated_parts: res.ticket.estimated_parts }));
      setPartPick({ part_id: '', quantity: 1 });
      const partsRes = await api.get('/inventory/parts');
      setPartsCatalog(partsRes.parts || []);
      flash('Spare part logged & deducted from inventory.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemovePart = async (tpId) => {
    setError('');
    try {
      const res = await api.delete(`/tickets/${id}/parts/${tpId}`);
      setTicket(res.ticket);
      setEstForm((prev) => ({ ...prev, estimated_parts: res.ticket.estimated_parts }));
      const partsRes = await api.get('/inventory/parts');
      setPartsCatalog(partsRes.parts || []);
      flash('Part removed and returned to inventory.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpload = async (file, kind) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      await api.post(`/tickets/${id}/attachments`, fd);
      await load();
      flash(kind === 'damage' ? 'Photo uploaded & analyzed with OpenCV.' : 'Repair evidence uploaded.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      await api.post(`/billing/invoices/generate/${id}`, {
        labor_amount: ticket.estimated_labor || settings.default_labor_rate || 45,
        parts_amount: ticket.estimated_parts || 0,
      });
      await load();
      flash('Invoice generated and sent to customer.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveLocation = async () => {
    try {
      const res = await api.put(`/tickets/${id}/location`, {
        service_address: locForm.address,
        latitude: locForm.latitude,
        longitude: locForm.longitude,
        location_source: locForm.source || 'manual',
      });
      setTicket(res.ticket);
      setEditingLocation(false);
      flash('Location saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading repair ticket...</div>;
  }
  if (!ticket) {
    return <div className="p-10 text-center text-sm text-rose-600">{error || 'Ticket not found.'}</div>;
  }

  const isOwner = user?.role === 'owner';
  const isTech = user?.role === 'technician';
  const isCustomer = user?.role === 'customer';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to="/tickets" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Repair Tickets
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{ticket.ticket_number}</h1>
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[ticket.status]}`}>
              {ticket.status}
            </span>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${PRIORITY_STYLES[ticket.priority]}`}>
              {ticket.priority}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">{ticket.title}</p>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && !ticket.invoice && (
            <button type="button" onClick={handleGenerateInvoice} className="btn-secondary">
              <Receipt className="h-4 w-4" />
              Generate Invoice
            </button>
          )}
          {ticket.invoice && (
            <Link to="/billing" className="btn-secondary">
              <Receipt className="h-4 w-4" />
              {ticket.invoice.invoice_number} ({ticket.invoice.status})
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* 10-Stage Status Tracker */}
      <div className="card p-5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-4">
          Repair Status Progress (10-Stage Workflow)
        </h2>
        <StatusTimeline currentStatus={ticket.status} />
      </div>

      {/* Customer Pickup Verification OTP Banner */}
      {isCustomer && ticket.pickup_otp && ticket.status === 'Ready for Pickup' && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-600 p-2.5 text-white shrink-0">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-emerald-950">Your Device Is Ready — Pickup Verification OTP</h3>
              <p className="text-xs text-emerald-900 mt-0.5">
                Share this 6-digit code at the repair desk when collecting your device to verify handover.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-emerald-300 px-5 py-2.5 text-center shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Pickup OTP</p>
            <p className="text-2xl font-extrabold tracking-[0.28em] text-emerald-900 font-mono">
              {ticket.pickup_otp}
            </p>
          </div>
        </div>
      )}

      {ticket.pickup_verified_at && (
        <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Device pickup verified via OTP on {formatDateTime(ticket.pickup_verified_at)}.
        </div>
      )}

      {/* Customer estimate approval banner */}
      {(isCustomer || isOwner) && ticket.estimate_status === 'shared' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-amber-950">
              {isOwner ? 'Estimate Sent — Awaiting Customer Approval' : 'Estimate Ready for Approval'}
            </h3>
            <p className="text-xs text-amber-900 mt-0.5">
              Labor: {formatCurrency(ticket.estimated_labor, symbol)} • Parts: {formatCurrency(ticket.estimated_parts, symbol)} •{' '}
              <strong>Total: {formatCurrency(ticket.estimated_total, symbol)}</strong>
            </p>
            {ticket.estimate_notes && <p className="text-xs text-amber-800 mt-1">{ticket.estimate_notes}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => handleEstimateDecision('approve')} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> {isOwner ? 'Mark Approved' : 'Approve'}
            </button>
            <button type="button" onClick={() => handleEstimateDecision('reject')} className="btn-danger">
              <XCircle className="h-4 w-4" /> {isOwner ? 'Mark Rejected' : 'Reject'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Device & Problem Details */}
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Reported Problem &amp; Device Info</h2>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-3.5 border border-slate-200/70">
              {ticket.reported_problem}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Category</p>
                <p className="font-semibold text-slate-900">{ticket.device?.category}</p>
              </div>
              <div>
                <p className="text-slate-500">Brand / Model</p>
                <p className="font-semibold text-slate-900">{ticket.device?.brand} {ticket.device?.model}</p>
              </div>
              <div>
                <p className="text-slate-500">Serial / IMEI</p>
                <p className="font-semibold text-slate-900">{ticket.device?.serial_or_imei || 'N/A'}</p>
              </div>
              <div>
                <p className="text-slate-500">Condition</p>
                <p className="font-semibold text-slate-900">{ticket.device_condition || ticket.device?.condition || '—'}</p>
              </div>
            </div>
          </div>

          {/* AI Assistance Card */}
          <div className="card p-5 border-indigo-200/80 bg-gradient-to-br from-indigo-50/50 to-white space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-indigo-600 p-1.5 text-white">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">AI-Assisted Issue Classification &amp; Guidance</h2>
                  <p className="text-[11px] text-slate-500">Assists technicians — does not replace professional diagnosis</p>
                </div>
              </div>
              {ticket.ai_category && (
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
                  {ticket.ai_category} ({ticket.ai_confidence}% match)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
              <div>
                <p className="font-bold text-slate-700 mb-1.5">Possible Causes</p>
                <ul className="space-y-1 text-slate-600 list-disc pl-4">
                  {(ticket.ai_causes || []).map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-bold text-slate-700 mb-1.5">Suggested Troubleshooting Steps</p>
                <ul className="space-y-1 text-slate-600 list-disc pl-4">
                  {(ticket.ai_recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            </div>
          </div>

          {/* Technician Inspection & Diagnosis */}
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Inspection, Diagnosis &amp; Repair Notes</h2>
            {(isOwner || isTech) ? (
              <div className="space-y-3">
                <div>
                  <label className="label-text">Inspection Notes</label>
                  <textarea
                    rows={2}
                    className="input-field"
                    value={diagForm.inspection_notes}
                    onChange={(e) => setDiagForm({ ...diagForm, inspection_notes: e.target.value })}
                    placeholder="Initial physical checks, voltage readings, cosmetic findings..."
                  />
                </div>
                <div>
                  <label className="label-text">Confirmed Diagnosis</label>
                  <textarea
                    rows={2}
                    className="input-field"
                    value={diagForm.diagnosis}
                    onChange={(e) => setDiagForm({ ...diagForm, diagnosis: e.target.value })}
                    placeholder="Root cause identified after physical inspection..."
                  />
                </div>
                <div>
                  <label className="label-text">Repair &amp; QA Notes</label>
                  <textarea
                    rows={2}
                    className="input-field"
                    value={diagForm.repair_notes}
                    onChange={(e) => setDiagForm({ ...diagForm, repair_notes: e.target.value })}
                    placeholder="Work performed, calibration checks, post-repair test results..."
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleSaveDiagnosis(false)} className="btn-secondary">
                    Save Notes
                  </button>
                  <button type="button" onClick={() => handleSaveDiagnosis(true)} className="btn-primary">
                    Save &amp; Mark Diagnosis Completed
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Inspection Notes</p>
                  <p className="text-slate-800">{ticket.inspection_notes || 'Pending technician inspection.'}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Diagnosis</p>
                  <p className="text-slate-800">{ticket.diagnosis || 'Pending diagnosis.'}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Repair Notes</p>
                  <p className="text-slate-800">{ticket.repair_notes || 'No repair notes yet.'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Spare Parts Used */}
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Spare Parts Used</h2>
            {(ticket.parts_used || []).length === 0 ? (
              <p className="text-xs text-slate-500">No spare parts logged on this repair yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Part</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      {(isOwner || isTech) && <th className="px-3 py-2" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ticket.parts_used.map((tp) => (
                      <tr key={tp.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-slate-900">{tp.part_name}</p>
                          <p className="text-slate-400">{tp.part_sku}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right">{tp.quantity}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(tp.unit_price, symbol)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(tp.line_total, symbol)}</td>
                        {(isOwner || isTech) && (
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemovePart(tp.id)}
                              className="text-rose-500 hover:text-rose-700"
                              title="Remove & return to inventory"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(isOwner || isTech) && (
              <form onSubmit={handleAddPart} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                <select
                  className="input-field flex-1"
                  value={partPick.part_id}
                  onChange={(e) => setPartPick({ ...partPick, part_id: e.target.value })}
                >
                  <option value="">Select spare part from inventory...</option>
                  {partsCatalog.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.quantity <= 0}>
                      {p.name} ({p.sku}) — {p.quantity} in stock • {formatCurrency(p.unit_price, symbol)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  className="input-field sm:w-20"
                  value={partPick.quantity}
                  onChange={(e) => setPartPick({ ...partPick, quantity: e.target.value })}
                />
                <button type="submit" className="btn-primary text-xs shrink-0">
                  <Plus className="h-3.5 w-3.5" /> Add Part
                </button>
              </form>
            )}
          </div>

          {/* Photos & OpenCV Damage Analysis */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-blue-600" />
                Device Photos &amp; Repair Evidence
              </h2>
              <div className="flex gap-2">
                <label className="btn-secondary text-xs py-1.5 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Damage Photo (AI)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => handleUpload(e.target.files?.[0], 'damage')}
                  />
                </label>
                {(isOwner || isTech) && (
                  <label className="btn-secondary text-xs py-1.5 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Evidence Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => handleUpload(e.target.files?.[0], 'evidence')}
                    />
                  </label>
                )}
              </div>
            </div>

            {(ticket.attachments || []).length === 0 ? (
              <p className="text-xs text-slate-500">
                No photos uploaded yet. Upload a device photo to run OpenCV visual damage screening.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ticket.attachments.map((att) => (
                  <div key={att.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                    <img
                      src={resolveAssetUrl(att.annotated_url || att.url)}
                      alt={att.original_name}
                      className="w-full h-48 object-cover bg-slate-200"
                    />
                    <div className="p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 uppercase">{att.kind}</span>
                        <a href={resolveAssetUrl(att.url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                          Original
                        </a>
                      </div>
                      {att.ai_analysis?.findings?.length > 0 && (
                        <ul className="space-y-0.5 text-slate-600 list-disc pl-4">
                          {att.ai_analysis.findings.map((f, idx) => (
                            <li key={idx}>{f}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Control Column */}
        <div className="space-y-6">
          {/* Customer / Tech info */}
          <div className="card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Stakeholders</h3>
            <div>
              <p className="text-slate-500">Customer</p>
              <p className="font-semibold text-slate-900">{ticket.customer?.full_name}</p>
              <p className="text-slate-500">{ticket.customer?.email} {ticket.customer?.phone && `• ${ticket.customer.phone}`}</p>
            </div>
            <div className="border-t border-slate-100 pt-3">
              <p className="text-slate-500 mb-1">Assigned Technician</p>
              {isOwner ? (
                <select
                  className="input-field"
                  value={ticket.technician_id || ''}
                  onChange={(e) => handleAssign(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {technicians.map((tech) => (
                    <option key={tech.id} value={tech.id}>
                      {tech.full_name} ({tech.active_jobs} active)
                    </option>
                  ))}
                </select>
              ) : (
                <p className="font-semibold text-slate-900">{ticket.technician?.full_name || 'Pending assignment'}</p>
              )}
            </div>
          </div>

          {/* Workflow Status Control */}
          {(isOwner || isTech) && (
            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Update Workflow Status</h3>
              <select
                className="input-field"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
              >
                {REPAIR_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {newStatus === 'Delivered' && ticket.pickup_otp_required && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <label className="label-text mb-0 flex items-center gap-1.5 text-amber-900">
                    <KeyRound className="h-3.5 w-3.5" />
                    Customer 6-Digit Pickup OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input-field font-mono text-center tracking-[0.3em] font-bold"
                    placeholder="000000"
                    value={pickupOtpInput}
                    onChange={(e) => setPickupOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                  <p className="text-[11px] text-amber-800">
                    Ask the customer for the OTP shown in their portal (or emailed to them).
                  </p>
                </div>
              )}
              <input
                className="input-field"
                placeholder="Optional note for customer timeline..."
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
              />
              <button type="button" onClick={handleStatusUpdate} className="btn-primary w-full">
                Update Status
              </button>
              {isOwner && ticket.status === 'Ready for Pickup' && ticket.pickup_otp_required && (
                <button
                  type="button"
                  onClick={handleRegenerateOtp}
                  className="btn-secondary w-full text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Issue New Pickup OTP
                </button>
              )}
            </div>
          )}

          {/* Estimate Card */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Repair Estimate</h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                {ticket.estimate_status}
              </span>
            </div>
            {isOwner ? (
              <form onSubmit={handleShareEstimate} className="space-y-3">
                <div>
                  <label className="label-text">Labor Cost ({symbol})</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-field"
                    value={estForm.estimated_labor}
                    onChange={(e) => setEstForm({ ...estForm, estimated_labor: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label-text">Parts Cost ({symbol})</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-field"
                    value={estForm.estimated_parts}
                    onChange={(e) => setEstForm({ ...estForm, estimated_parts: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label-text">Estimate Notes</label>
                  <textarea
                    rows={2}
                    className="input-field"
                    value={estForm.estimate_notes}
                    onChange={(e) => setEstForm({ ...estForm, estimate_notes: e.target.value })}
                  />
                </div>
                <div className="flex justify-between text-sm font-bold border-t border-slate-100 pt-2">
                  <span>Total Estimate</span>
                  <span>{formatCurrency(Number(estForm.estimated_labor || 0) + Number(estForm.estimated_parts || 0), symbol)}</span>
                </div>
                <button type="submit" className="btn-primary w-full">
                  Share Estimate with Customer
                </button>
              </form>
            ) : (
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Labor</span>
                  <span>{formatCurrency(ticket.estimated_labor, symbol)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Spare Parts</span>
                  <span>{formatCurrency(ticket.estimated_parts, symbol)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 border-t border-slate-100 pt-2">
                  <span>Estimated Total</span>
                  <span>{formatCurrency(ticket.estimated_total, symbol)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Service / Pickup Location Card */}
          <div className="card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-blue-600" />
                Location
              </h3>
              {(isCustomer || isOwner) && (
                <button
                  type="button"
                  onClick={() => setEditingLocation(!editingLocation)}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  {editingLocation ? 'Cancel' : ticket.service_address ? 'Change' : 'Add'}
                </button>
              )}
            </div>

            {editingLocation ? (
              <div className="space-y-3">
                <LocationPicker
                  label="Select Location"
                  value={locForm}
                  onChange={setLocForm}
                />
                <button type="button" onClick={handleSaveLocation} className="btn-primary w-full text-xs">
                  Save Location
                </button>
              </div>
            ) : ticket.service_address || (ticket.latitude != null && ticket.longitude != null) ? (
              <div className="space-y-2.5">
                <p className="text-slate-700 leading-relaxed">{ticket.service_address || `${ticket.latitude}, ${ticket.longitude}`}</p>
                {ticket.latitude != null && ticket.longitude != null && (
                  <iframe
                    title="Ticket location map"
                    src={buildMapEmbedUrl(ticket.latitude, ticket.longitude)}
                    className="w-full h-36 rounded-lg border border-slate-200"
                    loading="lazy"
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {ticket.location_source || 'manual'}
                  </span>
                  <a
                    href={buildGoogleMapsUrl(ticket.latitude, ticket.longitude, ticket.service_address)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                  >
                    Open in Maps <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : (
              <p className="text-slate-500">No pickup/service location added yet.</p>
            )}
          </div>

          {/* Audit Timeline */}
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Activity Timeline</h3>
            <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
              {(ticket.history || []).map((h) => (
                <li key={h.id} className="relative text-xs">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                  <p className="font-semibold text-slate-900">{h.new_status}</p>
                  <p className="text-slate-600">{h.note}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {h.changed_by_name} • {formatDateTime(h.created_at)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
