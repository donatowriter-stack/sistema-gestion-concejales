import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { format, parseISO, isValid } from 'date-fns';
import { es } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { api } from '../api';
import Layout from '../components/Layout';
import StatusBadge, { STATUS_CONFIG } from '../components/StatusBadge';
import AlertBadge, { getAlertLevel } from '../components/AlertBadge';
import { useAuth } from '../App';

const STATUSES = Object.entries(STATUS_CONFIG).map(([value, cfg]) => ({ value, label: cfg.label }));
const TYPE_LABELS = { reclamo: 'Reclamo de vecino', expediente: 'Expediente / Nota' };

function fmt(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = parseISO(dateStr.substring(0, 10));
    return isValid(d) ? format(d, "d 'de' MMMM yyyy", { locale: es }) : '—';
  } catch { return '—'; }
}

function fmtDateTime(str) {
  if (!str) return '—';
  try {
    const d = parseISO(str);
    return isValid(d) ? format(d, 'dd/MM/yyyy HH:mm', { locale: es }) : '—';
  } catch { return '—'; }
}

const ACTION_CONFIG = {
  creado:             { label: 'Caso creado',                       dot: 'bg-brand-500',    bg: 'bg-brand-50' },
  cambio_estado:      { label: 'Cambio de estado',                  dot: 'bg-sky-500',      bg: 'bg-sky-50' },
  cambio_responsable: { label: 'Cambio de responsable',             dot: 'bg-violet-500',   bg: 'bg-violet-50' },
  info_requerida:     { label: 'Información requerida (registrada)', dot: 'bg-amber-500',    bg: 'bg-amber-50' },
  editado:            { label: 'Datos editados',                    dot: 'bg-slate-400',    bg: 'bg-slate-50' },
  adjunto_agregado:   { label: 'Archivo adjuntado',                 dot: 'bg-teal-500',     bg: 'bg-teal-50' },
};

export default function CaseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.username === 'admin';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showStatusPanel, setShowStatusPanel] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [files, setFiles] = useState([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [showAssignPanel, setShowAssignPanel] = useState(false);
  const [assignContactId, setAssignContactId] = useState('');
  const [savingAssign, setSavingAssign] = useState(false);

  const load = () => {
    setLoading(true);
    api.getCase(id)
      .then(d => { setData(d); setNewStatus(d.status); setStatusNote(''); setAssignContactId(String(d.responsible_contact_id || '')); })
      .catch(err => { toast.error(err.message); navigate('/'); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    api.getContacts().then(setContacts).catch(() => {});
  }, [id]);

  async function handleStatusChange() {
    if (!newStatus) return;
    setSavingStatus(true);
    try {
      await api.updateCase(id, {
        status: newStatus,
        status_note: newStatus === 'requiere_info' ? statusNote : ''
      });
      toast.success('Estado actualizado');
      setShowStatusPanel(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleAddNote() {
    if (!noteContent.trim()) return;
    setSavingNote(true);
    try {
      await api.addNote(id, noteContent.trim());
      toast.success('Nota agregada');
      setNoteContent('');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleUpload() {
    if (!files.length) return;
    setUploadingFiles(true);
    try {
      await api.uploadAttachments(id, files);
      toast.success(`${files.length} archivo(s) subido(s)`);
      setFiles([]);
      document.getElementById('file-input').value = '';
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingFiles(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.deleteCase(id);
      toast.success('Caso eliminado');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handleAssign() {
    setSavingAssign(true);
    try {
      await api.updateCase(id, { responsible_contact_id: assignContactId || null });
      toast.success('Responsable actualizado');
      setShowAssignPanel(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingAssign(false);
    }
  }

  if (loading) return (
    <Layout title={`Caso #${id}`} back>
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
      </div>
    </Layout>
  );

  if (!data) return null;

  const alert = getAlertLevel(data);
  const areaDisplay = data.area === 'Otra área' ? (data.area_custom || 'Otra área') : (data.area || '—');
  const responsibleDisplay = data.responsible_contact_name
    ? `${data.responsible_contact_name}${data.responsible_contact_cargo ? ` (${data.responsible_contact_cargo})` : ''}`
    : null;

  return (
    <Layout title={`Caso #${data.id}`} back>
      <div className="max-w-5xl mx-auto space-y-5">

        {/* Header card */}
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  data.type === 'reclamo' ? 'bg-violet-100 text-violet-700' : 'bg-teal-100 text-teal-700'
                }`}>
                  {TYPE_LABELS[data.type]}
                </span>
                <span className="text-slate-400 text-xs font-mono">#{data.id}</span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 mb-2">{data.title}</h1>
              <div className="flex flex-wrap gap-2 items-center">
                <StatusBadge status={data.status} size="lg" />
                {alert && <AlertBadge level={alert} />}
              </div>
              {data.status === 'requiere_info' && data.status_note && (
                <p className="mt-2 text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2 border border-amber-100">
                  <span className="font-medium">Información requerida:</span> {data.status_note}
                </p>
              )}
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Link to={`/casos/${id}/editar`} className="btn-secondary">Editar</Link>
              {isAdmin && (
                <button onClick={() => setConfirmDelete(true)} className="btn-danger">
                  Eliminar
                </button>
              )}
            </div>
          </div>

          {/* Status change */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            {!showStatusPanel ? (
              <button
                onClick={() => setShowStatusPanel(true)}
                className="text-sm text-brand-600 hover:text-brand-800 font-medium flex items-center gap-1 transition-colors"
              >
                Cambiar estado
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </button>
            ) : (
              <div className="bg-slate-50 rounded-lg p-3 flex flex-wrap gap-2 items-end">
                <div>
                  <label className="label">Nuevo estado</label>
                  <select className="input" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                    {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
                {newStatus === 'requiere_info' && (
                  <div className="flex-1 min-w-[200px]">
                    <label className="label">¿Qué información?</label>
                    <input
                      type="text"
                      className="input"
                      value={statusNote}
                      onChange={e => setStatusNote(e.target.value)}
                      placeholder="Especificá..."
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={handleStatusChange}
                    disabled={savingStatus || newStatus === data.status}
                    className="btn-primary"
                  >
                    {savingStatus ? 'Guardando...' : 'Confirmar'}
                  </button>
                  <button onClick={() => setShowStatusPanel(false)} className="btn-secondary">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">

            {/* Description */}
            {data.description && (
              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-700 mb-2">Descripción</h2>
                <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{data.description}</p>
              </div>
            )}

            {/* Notes */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-700 mb-3">
                Notas internas <span className="text-slate-400 font-normal">({data.notes?.length || 0})</span>
              </h2>
              {data.notes?.length > 0 && (
                <div className="space-y-2 mb-4">
                  {data.notes.map(n => (
                    <div key={n.id} className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-amber-800">{n.user_name}</span>
                        <span className="text-xs text-slate-400">{fmtDateTime(n.created_at)}</span>
                      </div>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <textarea
                  className="input flex-1 min-h-[80px] resize-none"
                  value={noteContent}
                  onChange={e => setNoteContent(e.target.value)}
                  placeholder="Agregar nota interna (visible solo para el equipo)..."
                />
                <button
                  onClick={handleAddNote}
                  disabled={savingNote || !noteContent.trim()}
                  className="btn-secondary self-end flex-shrink-0"
                >
                  {savingNote ? '...' : 'Agregar'}
                </button>
              </div>
            </div>

            {/* Attachments */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-700 mb-3">
                Archivos adjuntos <span className="text-slate-400 font-normal">({data.attachments?.length || 0})</span>
              </h2>
              {data.attachments?.length > 0 && (
                <ul className="flex flex-wrap gap-2 mb-4">
                  {data.attachments.map(a => (
                    <li key={a.id}>
                      <a
                        href={`/uploads/${a.filename}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 transition-colors"
                        title={`${a.user_name} · ${fmtDateTime(a.created_at)}`}
                      >
                        <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                        </svg>
                        {a.original_name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2 flex-wrap items-end">
                <input
                  id="file-input"
                  type="file"
                  multiple
                  className="text-sm text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 transition-colors"
                  onChange={e => setFiles(Array.from(e.target.files))}
                />
                {files.length > 0 && (
                  <button onClick={handleUpload} disabled={uploadingFiles} className="btn-primary">
                    {uploadingFiles ? 'Subiendo...' : `Subir ${files.length} archivo(s)`}
                  </button>
                )}
              </div>
            </div>

            {/* History timeline */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Historial</h2>
              {data.history?.length > 0 ? (
                <ol className="space-y-4">
                  {data.history.map((h, i) => {
                    const cfg = ACTION_CONFIG[h.action] || { label: h.action, dot: 'bg-slate-400', bg: 'bg-slate-50' };
                    return (
                      <li key={h.id} className="relative pl-8">
                        {/* vertical line */}
                        {i < data.history.length - 1 && (
                          <div className="absolute left-3 top-6 bottom-0 w-px bg-slate-200" />
                        )}
                        {/* dot */}
                        <div className={`absolute left-0 top-1 w-6 h-6 rounded-full flex items-center justify-center ${cfg.bg}`}>
                          <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className="text-sm font-medium text-slate-800">{cfg.label}</span>
                          <span className="text-xs text-slate-500">{h.user_name}</span>
                          <span className="text-xs text-slate-400">{fmtDateTime(h.created_at)}</span>
                        </div>
                        {h.old_value && h.new_value && (
                          <p className="text-xs text-slate-500">
                            {h.old_value} <span className="text-slate-400">→</span> <strong className="text-slate-700">{h.new_value}</strong>
                          </p>
                        )}
                        {!h.old_value && h.new_value && (
                          <p className="text-xs text-slate-500">{h.new_value}</p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-sm text-slate-400">Sin historial</p>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-700 mb-3">Datos del caso</h2>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-slate-400 text-xs uppercase tracking-wide">Ingreso</dt>
                  <dd className="font-medium text-slate-800 mt-0.5">{fmt(data.entry_date)}</dd>
                </div>
                {data.due_date && (
                  <div>
                    <dt className="text-slate-400 text-xs uppercase tracking-wide">Vencimiento</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">{fmt(data.due_date)}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-400 text-xs uppercase tracking-wide">Área</dt>
                  <dd className="font-medium text-slate-800 mt-0.5">{areaDisplay}</dd>
                </div>
                <div>
                  <dt className="text-slate-400 text-xs uppercase tracking-wide flex items-center justify-between">
                    Responsable
                    {!showAssignPanel && (
                      <button
                        onClick={() => setShowAssignPanel(true)}
                        className="text-brand-600 hover:text-brand-800 font-medium normal-case tracking-normal transition-colors"
                      >
                        {data.responsible_contact_id ? 'Reasignar' : 'Asignar'}
                      </button>
                    )}
                  </dt>
                  <dd className="font-medium text-slate-800 mt-0.5">
                    {responsibleDisplay || <span className="text-slate-300 italic font-normal">Sin asignar</span>}
                  </dd>
                  {showAssignPanel && (
                    <div className="mt-2 space-y-2">
                      <select
                        className="input text-sm"
                        value={assignContactId}
                        onChange={e => setAssignContactId(e.target.value)}
                      >
                        <option value="">Sin asignar</option>
                        {contacts.map(c => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name} — {c.cargo_label || c.cargo} ({c.area})
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-2">
                        <button onClick={handleAssign} disabled={savingAssign} className="btn-primary text-xs py-1 px-3">
                          {savingAssign ? '...' : 'Confirmar'}
                        </button>
                        <button
                          onClick={() => { setShowAssignPanel(false); setAssignContactId(String(data.responsible_contact_id || '')); }}
                          className="btn-secondary text-xs py-1 px-3"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <dt className="text-slate-400 text-xs uppercase tracking-wide">Cargado por</dt>
                  <dd className="font-medium text-slate-800 mt-0.5">{data.created_by_name}</dd>
                </div>
                <div>
                  <dt className="text-slate-400 text-xs uppercase tracking-wide">Última actualización</dt>
                  <dd className="text-slate-500 mt-0.5">{fmtDateTime(data.updated_at)}</dd>
                </div>
              </dl>
            </div>

            {/* Resident info */}
            {(data.resident_name || data.resident_phone || data.resident_address || data.resident_email) && (
              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-700 mb-3">Vecino / Solicitante</h2>
                <dl className="space-y-3 text-sm">
                  {data.resident_name && (
                    <div>
                      <dt className="text-slate-400 text-xs uppercase tracking-wide">Nombre</dt>
                      <dd className="font-medium text-slate-800 mt-0.5">{data.resident_name}</dd>
                    </div>
                  )}
                  {data.resident_phone && (
                    <div>
                      <dt className="text-slate-400 text-xs uppercase tracking-wide">Teléfono</dt>
                      <dd className="mt-0.5"><a href={`tel:${data.resident_phone}`} className="text-brand-600 hover:underline font-medium">{data.resident_phone}</a></dd>
                    </div>
                  )}
                  {data.resident_address && (
                    <div>
                      <dt className="text-slate-400 text-xs uppercase tracking-wide">Dirección</dt>
                      <dd className="text-slate-700 mt-0.5">{data.resident_address}</dd>
                    </div>
                  )}
                  {data.resident_email && (
                    <div>
                      <dt className="text-slate-400 text-xs uppercase tracking-wide">Email</dt>
                      <dd className="mt-0.5"><a href={`mailto:${data.resident_email}`} className="text-brand-600 hover:underline">{data.resident_email}</a></dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">¿Eliminar caso?</h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-slate-600">
                Se eliminará permanentemente el caso <strong className="text-slate-800">#{data.id} — {data.title}</strong> junto con su historial, notas y adjuntos.
              </p>
            </div>
            <div className="px-5 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={deleting}>Cancelar</button>
              <button className="btn-danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
