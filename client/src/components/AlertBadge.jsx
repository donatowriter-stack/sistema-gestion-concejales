import { differenceInDays, parseISO, isValid } from 'date-fns';

export function getAlertLevel(c) {
  const isOpen = c.status !== 'cerrado' && c.status !== 'rechazado';
  if (!isOpen) return null;

  if (c.due_date) {
    const due = parseISO(c.due_date);
    if (!isValid(due)) return null;
    const diff = differenceInDays(due, new Date());
    if (diff < 0) return 'overdue';
    if (diff === 0) return 'due-today';
    if (diff <= 3) return 'due-soon';
  }

  if (c.updated_at) {
    const updated = parseISO(c.updated_at);
    if (isValid(updated) && differenceInDays(new Date(), updated) >= 7) {
      return 'stale';
    }
  }

  return null;
}

export default function AlertBadge({ level }) {
  if (!level) return null;

  const isUrgent = level === 'overdue' || level === 'due-today';

  const config = {
    overdue:     { label: 'Vencido',             cls: 'text-rose-600 bg-rose-50' },
    'due-today': { label: 'Vence hoy',           cls: 'text-rose-600 bg-rose-50' },
    'due-soon':  { label: 'Vence pronto',        cls: 'text-amber-600 bg-amber-50' },
    stale:       { label: 'Sin movimiento +7d',  cls: 'text-amber-600 bg-amber-50' },
  };

  const cfg = config[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {isUrgent ? (
        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
        </svg>
      ) : (
        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )}
      {cfg.label}
    </span>
  );
}
