import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Printer, Receipt } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { INVOICE_STATUS_STYLES, formatCurrency, formatDate } from '../lib/constants';

export default function BillingPage() {
  const { user, settings } = useAuth();
  const isOwner = user?.role === 'owner';
  const symbol = settings?.currency_symbol || '$';

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'card', reference: '', note: '' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/billing/invoices');
      setInvoices(data.invoices || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load invoices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/billing/invoices/${payTarget.id}/payments`, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      setPayTarget(null);
      setPayForm({ amount: '', method: 'card', reference: '', note: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isOwner ? 'Billing & Payments' : 'My Estimates & Invoices'}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {isOwner
            ? 'Manage customer invoices, record card/cash/UPI payments, and print receipts.'
            : 'Review your repair charges, spare-parts breakdown, payment status, and printable receipts.'}
        </p>
      </div>

      {error && !payTarget && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading invoices...</div>
      ) : invoices.length === 0 ? (
        <EmptyState icon={Receipt} title="No invoices yet" description="Invoices generated from repair tickets will appear here." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Invoice #</th>
                  <th className="px-5 py-3 text-left font-semibold">Ticket / Customer</th>
                  <th className="px-5 py-3 text-right font-semibold">Total</th>
                  <th className="px-5 py-3 text-right font-semibold">Paid</th>
                  <th className="px-5 py-3 text-right font-semibold">Balance</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{inv.invoice_number}</p>
                      <p className="text-[11px] text-slate-400">{formatDate(inv.issued_at)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-blue-600">{inv.ticket_number}</p>
                      <p className="text-xs text-slate-500">{inv.customer_name}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold">{formatCurrency(inv.total_amount, symbol)}</td>
                    <td className="px-5 py-3.5 text-right text-emerald-700 font-medium">{formatCurrency(inv.amount_paid, symbol)}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900">{formatCurrency(inv.balance_due, symbol)}</td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${INVOICE_STATUS_STYLES[inv.status]}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button type="button" onClick={() => setSelected(inv)} className="btn-secondary text-xs py-1 px-2.5">
                        View
                      </button>
                      {isOwner && inv.balance_due > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayTarget(inv);
                            setPayForm({ amount: String(inv.balance_due), method: 'card', reference: '', note: '' });
                          }}
                          className="btn-primary text-xs py-1 px-2.5"
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Invoice ${selected?.invoice_number || ''}`} maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <p className="text-lg font-bold text-slate-900">{settings?.shop_name}</p>
                <p className="text-xs text-slate-500">{settings?.address}</p>
                <p className="text-xs text-slate-500">{settings?.phone} • {settings?.email}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900">{selected.invoice_number}</p>
                <p className="text-xs text-slate-500">Ticket: {selected.ticket_number}</p>
                <p className="text-xs text-slate-500">Issued: {formatDate(selected.issued_at)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400 uppercase font-semibold">Bill To</p>
                <p className="font-bold text-slate-900 mt-0.5">{selected.customer_name}</p>
                <p className="text-slate-500">{selected.customer_email}</p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold">Device</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {selected.device ? `${selected.device.brand} ${selected.device.model}` : '—'}
                </p>
                <p className="text-slate-500">{selected.ticket_title}</p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2 text-left">Description</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-800">Repair Labor Charges</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(selected.labor_amount, symbol)}</td>
                  </tr>
                  {(selected.parts_breakdown || []).map((tp) => (
                    <tr key={tp.id}>
                      <td className="px-4 py-2.5 text-slate-700">{tp.part_name} × {tp.quantity}</td>
                      <td className="px-4 py-2.5 text-right">{formatCurrency(tp.line_total, symbol)}</td>
                    </tr>
                  ))}
                  {(!selected.parts_breakdown || selected.parts_breakdown.length === 0) && selected.parts_amount > 0 && (
                    <tr>
                      <td className="px-4 py-2.5 text-slate-700">Spare Parts</td>
                      <td className="px-4 py-2.5 text-right">{formatCurrency(selected.parts_amount, symbol)}</td>
                    </tr>
                  )}
                  {selected.discount_amount > 0 && (
                    <tr>
                      <td className="px-4 py-2.5 text-emerald-700">Discount</td>
                      <td className="px-4 py-2.5 text-right text-emerald-700">-{formatCurrency(selected.discount_amount, symbol)}</td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-4 py-2.5 text-slate-600">Tax ({selected.tax_rate}%)</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(selected.tax_amount, symbol)}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <td className="px-4 py-3">Grand Total</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(selected.total_amount, symbol)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {selected.payments?.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-slate-700">Payments Recorded</p>
                {selected.payments.map((p) => (
                  <div key={p.id} className="flex justify-between rounded bg-emerald-50 px-3 py-1.5 text-emerald-900">
                    <span>{p.method.toUpperCase()} {p.reference && `(${p.reference})`} — {formatDate(p.paid_at)}</span>
                    <span className="font-bold">{formatCurrency(p.amount, symbol)}</span>
                  </div>
                ))}
              </div>
            )}

            {selected.notes && <p className="text-xs text-slate-500 italic">{selected.notes}</p>}

            <div className="flex justify-end gap-2 no-print pt-2">
              <button type="button" onClick={() => window.print()} className="btn-secondary">
                <Printer className="h-4 w-4" /> Print Invoice
              </button>
              <button type="button" onClick={() => setSelected(null)} className="btn-primary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Record Payment — ${payTarget?.invoice_number || ''}`}>
        <form onSubmit={handleRecordPayment} className="space-y-3">
          {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <p className="text-xs text-slate-500">
            Balance due: <strong>{formatCurrency(payTarget?.balance_due, symbol)}</strong>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Amount ({symbol})</label>
              <input type="number" step="0.01" min="0.01" required className="input-field" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Payment Method</label>
              <select className="input-field" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Reference / Transaction ID</label>
            <input className="input-field" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Note</label>
            <input className="input-field" value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Confirm Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
