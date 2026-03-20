import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, parseISO, isValid, addDays, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { api } from '../api';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import AlertBadge, { getAlertLevel } from '../components/AlertBadge';

const AREAS = [
  'Municipio / Ejecutivo municipal',
  'Secretaría de Obras Públicas',
  'Secretaría de Servicios Urbanos',
  'Otros concejales / Bloques',
  'Otra área',
];

function fmt(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = parseISO(dateStr.substring(0, 10));
    return isValid(d) ? format(d, 'dd/MM/yyyy', { locale: es }) : '—';
  } catch { return '—'; }
}

const TABS = [
  { key: 'abiertos', label: 'Casos abiertos' },
  { key: 'proximos', label: 'Próximos a vencer' },
  { key: 'cerrados', label: 'Cerrados / Resueltos' },
];

function EmptyState({ hasFilters, isAbiertos }) {
  return (
    <div className="card py-16 flex flex-col items-center gap-3 text-center">
      <svg className="w-12 h-12 text-slate-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776" />
      </svg>
      <p className="text-slate-400 font-medium">
        No hay casos{hasFilters ? ' con estos filtros' : ''}
      </p>
      {isAbiertos && !hasFilters && (
        <Link to="/casos/nuevo" className="btn-primary mt-1">Crear el primero</Link>
      )}
    </div>
  );
}

export default function CaseList() {
  const navigate = useNavigate();
  const [allCases, setAllCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('abiertos');
  const [sortDesc, setSortDesc] = useState(true);
  const [filters, setFilters] = useState({ search: '', area: '', from: '', to: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getCases(filters);
      setAllCases(data);
    } catch (err) {
      toast.error('Error al cargar casos: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  function setFilter(key, value) {
    setFilters(f => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setFilters({ search: '', area: '', from: '', to: '' });
  }

  const hasFilters = Object.values(filters).some(v => v);

  const today = startOfDay(new Date());
  const soonLimit = addDays(today, 7);

  const openCases = allCases.filter(c => c.status !== 'cerrado');
  const closedCases = allCases.filter(c => c.status === 'cerrado');
  const upcomingCases = openCases.filter(c => {
    if (!c.due_date) return false;
    try {
      const d = startOfDay(parseISO(c.due_date.substring(0, 10)));
      return d >= today && d <= soonLimit;
    } catch { return false; }
  });

  const sortedOpen = [...openCases].sort((a, b) => {
    const da = a.created_at || '';
    const db2 = b.created_at || '';
    return sortDesc ? db2.localeCompare(da) : da.localeCompare(db2);
  });

  const tabCases = {
    abiertos: sortedOpen,
    proximos: upcomingCases,
    cerrados: closedCases,
  };

  const displayed = tabCases[activeTab] || [];

  const tabBase = 'px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px';
  const tabActive = 'border-brand-600 text-brand-600';
  const tabInactive = 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300';

  return (
    <Layout>
      <div className="flex flex-col gap-4">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Casos</h1>
            <p className="text-sm text-slate-400 mt-0.5">{displayed.length} resultado{displayed.length !== 1 ? 's' : ''}</p>
          </div>
          <Link to="/casos/nuevo" className="btn-primary">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nuevo caso
          </Link>
        </div>

        {/* Filters */}
        <div className="card p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <input
              type="text"
              className="input"
              placeholder="Buscar por nombre, título..."
              value={filters.search}
              onChange={e => setFilter('search', e.target.value)}
            />
            <select className="input" value={filters.area} onChange={e => setFilter('area', e.target.value)}>
              <option value="">Todas las áreas</option>
              {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Desde</label>
              <input type="date" className="input" value={filters.from} onChange={e => setFilter('from', e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Hasta</label>
              <input type="date" className="input" value={filters.to} onChange={e => setFilter('to', e.target.value)} />
            </div>
          </div>
          {hasFilters && (
            <button onClick={clearFilters} className="text-xs text-brand-600 hover:underline mt-2">
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-0 border-b border-slate-200">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`${tabBase} ${activeTab === t.key ? tabActive : tabInactive}`}
            >
              {t.label}
              <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-medium ${
                activeTab === t.key ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'
              }`}>
                {tabCases[t.key].length}
              </span>
            </button>
          ))}

          {activeTab === 'abiertos' && (
            <button
              onClick={() => setSortDesc(d => !d)}
              className="ml-auto text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
            >
              {sortDesc ? '↓ Más reciente' : '↑ Más antiguo'}
            </button>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        ) : displayed.length === 0 ? (
          <EmptyState hasFilters={hasFilters} isAbiertos={activeTab === 'abiertos'} />
        ) : (
          <div className="card overflow-hidden">
            {/* Desktop table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Título / Vecino</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Estado</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Área</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Vencimiento</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Responsable</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Cargado por</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Alertas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayed.map(c => {
                    const alert = getAlertLevel(c);
                    return (
                      <tr
                        key={c.id}
                        onClick={() => navigate(`/casos/${c.id}`)}
                        className="border-l-2 border-transparent hover:border-brand-400 hover:bg-slate-50 cursor-pointer transition-all group"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 text-sm group-hover:text-brand-700 transition-colors">{c.title}</div>
                          {c.resident_name && <div className="text-xs text-slate-400 mt-0.5">{c.resident_name}</div>}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                        <td className="px-4 py-3 text-sm text-slate-500 max-w-[140px] truncate">
                          {c.area === 'Otra área' ? c.area_custom || 'Otra área' : c.area || '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">{fmt(c.due_date)}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          {c.responsible_contact_name || <span className="text-slate-300 italic">Sin asignar</span>}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-400">{c.created_by_name || '—'}</td>
                        <td className="px-4 py-3"><AlertBadge level={alert} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden divide-y divide-slate-100">
              {displayed.map(c => {
                const alert = getAlertLevel(c);
                return (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/casos/${c.id}`)}
                    className="p-4 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <span className="font-medium text-sm text-slate-900">{c.title}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    {c.resident_name && <p className="text-xs text-slate-400 mb-1">{c.resident_name}</p>}
                    <p className="text-xs text-slate-400">Cargado por: {c.created_by_name}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {c.due_date && <span className="text-xs text-slate-400">Vence: {fmt(c.due_date)}</span>}
                      {alert && <AlertBadge level={alert} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
