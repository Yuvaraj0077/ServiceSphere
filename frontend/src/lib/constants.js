export const REPAIR_STATUSES = [
  'Request Submitted',
  'Device Received',
  'Under Inspection',
  'Diagnosis Completed',
  'Estimate Awaiting Approval',
  'Repair Approved',
  'Repair In Progress',
  'Quality Check',
  'Ready for Pickup',
  'Delivered',
];

export const DEVICE_CATEGORIES = ['Mobile', 'Laptop', 'Desktop', 'Tablet', 'Accessory'];

export const PART_CATEGORIES = [
  'Display',
  'Battery',
  'Charging',
  'Thermal',
  'Storage',
  'Memory',
  'Camera',
  'Audio',
  'Board / IC',
  'Other',
];

export const STATUS_STYLES = {
  'Request Submitted': 'bg-slate-100 text-slate-700 border-slate-200',
  'Device Received': 'bg-sky-50 text-sky-700 border-sky-200',
  'Under Inspection': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Diagnosis Completed': 'bg-violet-50 text-violet-700 border-violet-200',
  'Estimate Awaiting Approval': 'bg-amber-50 text-amber-800 border-amber-200',
  'Repair Approved': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  'Repair In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'Quality Check': 'bg-teal-50 text-teal-800 border-teal-200',
  'Ready for Pickup': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Delivered: 'bg-slate-900 text-white border-slate-900',
};

export const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-600',
  normal: 'bg-blue-50 text-blue-700',
  high: 'bg-amber-50 text-amber-700',
  urgent: 'bg-rose-50 text-rose-700',
};

export const INVOICE_STATUS_STYLES = {
  unpaid: 'bg-rose-50 text-rose-700 border-rose-200',
  partial: 'bg-amber-50 text-amber-800 border-amber-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function formatCurrency(value, symbol = '$') {
  const num = Number(value || 0);
  return `${symbol}${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
