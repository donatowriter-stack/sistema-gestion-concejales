const STATUS_CONFIG = {
  pendiente:      { label: 'Pendiente',             dot: 'bg-slate-400',   text: 'text-slate-600' },
  en_tramite:     { label: 'En trámite / Derivado', dot: 'bg-sky-500',     text: 'text-sky-700'   },
  requiere_info:  { label: 'Requiere más info',     dot: 'bg-amber-500',   text: 'text-amber-700' },
  rechazado:      { label: 'Rechazado',             dot: 'bg-rose-500',    text: 'text-rose-700'  },
  cerrado:        { label: 'Cerrado / Resuelto',    dot: 'bg-emerald-500', text: 'text-emerald-700' },
};

export default function StatusBadge({ status, size = 'sm' }) {
  const cfg = STATUS_CONFIG[status] || { label: status, dot: 'bg-slate-400', text: 'text-slate-600' };
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${
      size === 'lg' ? 'text-sm' : 'text-xs'
    } ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export { STATUS_CONFIG };
