import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownUp, Boxes, Plus, Search } from 'lucide-react';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PART_CATEGORIES, formatCurrency, formatDateTime } from '../lib/constants';

export default function InventoryPage() {
  const { user, settings } = useAuth();
  const isOwner = user?.role === 'owner';
  const symbol = settings?.currency_symbol || '$';

  const [tab, setTab] = useState('parts');
  const [parts, setParts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [lowCount, setLowCount] = useState(0);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [addModal, setAddModal] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ change_qty: 5, tx_type: 'restock', note: '' });
  const [partForm, setPartForm] = useState({
    sku: '', name: '', category: 'Display', device_compatibility: '', quantity: 0, reorder_level: 4, unit_cost: 0, unit_price: 0, supplier: '',
  });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (lowOnly) qs.set('low_stock', 'true');
      const [partsRes, txRes] = await Promise.all([
        api.get(`/inventory/parts?${qs.toString()}`),
        api.get('/inventory/transactions'),
      ]);
      setParts(partsRes.parts || []);
      setLowCount(partsRes.low_stock_count || 0);
      setTransactions(txRes.transactions || []);
    } finally {
      setLoading(false);
    }
  }, [search, lowOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreatePart = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/inventory/parts', partForm);
      setAddModal(false);
      setPartForm({ sku: '', name: '', category: 'Display', device_compatibility: '', quantity: 0, reorder_level: 4, unit_cost: 0, unit_price: 0, supplier: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/inventory/parts/${adjustTarget.id}/adjust`, adjustForm);
      setAdjustTarget(null);
      setAdjustForm({ change_qty: 5, tx_type: 'restock', note: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Spare-Parts Inventory</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track available quantities, low-stock alerts, and full inventory transaction history.
          </p>
        </div>
        {isOwner && (
          <button type="button" onClick={() => setAddModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Spare Part
          </button>
        )}
      </div>

      {lowCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-amber-900 font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{lowCount} spare part(s) are at or below their reorder threshold.</span>
          </div>
          <button
            type="button"
            onClick={() => { setTab('parts'); setLowOnly(!lowOnly); }}
            className="text-xs font-bold text-amber-900 underline shrink-0"
          >
            {lowOnly ? 'Show All' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab('parts')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition flex items-center gap-1.5 ${
              tab === 'parts' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" /> Spare Parts ({parts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition flex items-center gap-1.5 ${
              tab === 'transactions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <ArrowDownUp className="h-3.5 w-3.5" /> Transaction History
          </button>
        </div>

        {tab === 'parts' && (
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="input-field pl-9"
              placeholder="Search SKU, part name, model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading inventory...</div>
      ) : tab === 'parts' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Part / SKU</th>
                  <th className="px-5 py-3 text-left font-semibold">Category</th>
                  <th className="px-5 py-3 text-left font-semibold">Compatibility</th>
                  <th className="px-5 py-3 text-right font-semibold">In Stock</th>
                  <th className="px-5 py-3 text-right font-semibold">Unit Price</th>
                  {isOwner && <th className="px-5 py-3 text-right font-semibold">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parts.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 6 : 5} className="px-5 py-10 text-center text-sm text-slate-500">
                      No spare parts in inventory yet. {isOwner ? 'Click "Add Spare Part" to begin.' : ''}
                    </td>
                  </tr>
                ) : parts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-400">{p.sku} {p.supplier && `• ${p.supplier}`}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{p.category}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{p.device_compatibility}</td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          p.is_low_stock
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.quantity} / min {p.reorder_level}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatCurrency(p.unit_price, symbol)}
                    </td>
                    {isOwner && (
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => { setAdjustTarget(p); setAdjustForm({ change_qty: 5, tx_type: 'restock', note: '' }); }}
                          className="btn-secondary text-xs py-1 px-2.5"
                        >
                          Adjust Stock
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Date</th>
                  <th className="px-5 py-3 text-left font-semibold">Part</th>
                  <th className="px-5 py-3 text-left font-semibold">Type</th>
                  <th className="px-5 py-3 text-right font-semibold">Qty Change</th>
                  <th className="px-5 py-3 text-left font-semibold">Note / Ticket</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                      No inventory transactions recorded yet.
                    </td>
                  </tr>
                ) : transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(tx.created_at)}</td>
                    <td className="px-5 py-3">
                      <p className="text-xs font-semibold text-slate-900">{tx.part_name}</p>
                      <p className="text-[11px] text-slate-400">{tx.part_sku}</p>
                    </td>
                    <td className="px-5 py-3 text-xs uppercase font-semibold text-slate-600">{tx.tx_type.replace('_', ' ')}</td>
                    <td className={`px-5 py-3 text-right font-bold text-xs ${tx.change_qty >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {tx.change_qty >= 0 ? `+${tx.change_qty}` : tx.change_qty}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {tx.ticket_number && <span className="font-semibold text-blue-600 mr-1">{tx.ticket_number}</span>}
                      {tx.note} <span className="text-slate-400">({tx.created_by_name})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Part Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Spare Part">
        <form onSubmit={handleCreatePart} className="space-y-3">
          {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">SKU</label>
              <input required className="input-field" placeholder="DSP-IP15-OLED" value={partForm.sku} onChange={(e) => setPartForm({ ...partForm, sku: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Category</label>
              <select className="input-field" value={partForm.category} onChange={(e) => setPartForm({ ...partForm, category: e.target.value })}>
                {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Part Name</label>
            <input required className="input-field" value={partForm.name} onChange={(e) => setPartForm({ ...partForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Compatibility</label>
              <input className="input-field" placeholder="iPhone 15 / Multi-model" value={partForm.device_compatibility} onChange={(e) => setPartForm({ ...partForm, device_compatibility: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Supplier</label>
              <input className="input-field" value={partForm.supplier} onChange={(e) => setPartForm({ ...partForm, supplier: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="label-text">Qty</label>
              <input type="number" min="0" className="input-field" value={partForm.quantity} onChange={(e) => setPartForm({ ...partForm, quantity: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label-text">Reorder Min</label>
              <input type="number" min="0" className="input-field" value={partForm.reorder_level} onChange={(e) => setPartForm({ ...partForm, reorder_level: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label-text">Cost ({symbol})</label>
              <input type="number" step="0.01" min="0" className="input-field" value={partForm.unit_cost} onChange={(e) => setPartForm({ ...partForm, unit_cost: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label-text">Price ({symbol})</label>
              <input type="number" step="0.01" min="0" className="input-field" value={partForm.unit_price} onChange={(e) => setPartForm({ ...partForm, unit_price: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Part</button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)} title={`Adjust Stock — ${adjustTarget?.name || ''}`}>
        <form onSubmit={handleAdjust} className="space-y-3">
          {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <p className="text-xs text-slate-500">Current quantity: <strong>{adjustTarget?.quantity}</strong></p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Transaction Type</label>
              <select className="input-field" value={adjustForm.tx_type} onChange={(e) => setAdjustForm({ ...adjustForm, tx_type: e.target.value })}>
                <option value="restock">Restock (+)</option>
                <option value="adjustment">Adjustment (+/-)</option>
                <option value="return">Return (+)</option>
              </select>
            </div>
            <div>
              <label className="label-text">Quantity Change</label>
              <input type="number" required className="input-field" value={adjustForm.change_qty} onChange={(e) => setAdjustForm({ ...adjustForm, change_qty: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="label-text">Note</label>
            <input className="input-field" placeholder="PO number or reason..." value={adjustForm.note} onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Adjustment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
