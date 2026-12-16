export function localDateISO(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCrmDate(
  isoDate?: string | null,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toLocaleDateString('en-IN', opts);
}

export function whatsappHref(contact?: string | null): string {
  const digits = (contact || '').replace(/\D/g, '');
  if (!digits) return '#';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export const STATUS_OPTIONS = [
  { value: 'new', label: 'Fresh Lead', badge: 'bg-sky-50 text-[#0A6FAE] border-sky-200' },
  { value: 'contacted', label: 'In Follow-up', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'booked', label: 'Joined / Booked', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'travelled', label: 'Travelled', badge: 'bg-teal-50 text-teal-800 border-teal-200' },
  { value: 'cancelled', label: 'Cancelled', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'lost', label: 'Lost / Dropped', badge: 'bg-slate-100 text-slate-600 border-slate-300' },
] as const;

export function statusMeta(status?: string) {
  return (
    STATUS_OPTIONS.find((s) => s.value === status) || {
      value: status || 'new',
      label: status || 'New',
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export const CALL_STATUS_OPTIONS = [
  { value: 'connected', label: 'Call Connected' },
  { value: 'interested', label: 'High Interest / Likely' },
  { value: 'callback_requested', label: 'Call Back Requested' },
  { value: 'busy', label: 'Call Busy / Waiting' },
  { value: 'unreachable', label: 'Unreachable / Switched Off' },
  { value: 'advance_collected', label: 'Advance Collected' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'general_note', label: 'General Note' },
] as const;

export function roleLabel(role?: string): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'manager':
      return 'Manager';
    case 'counselor':
      return 'Counsellor';
    case 'sales_person':
      return 'Sales Rep';
    default:
      return role || 'Team';
  }
}
