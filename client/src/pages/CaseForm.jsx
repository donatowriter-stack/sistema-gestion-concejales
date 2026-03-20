import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api';
import Layout from '../components/Layout';
import { useAuth } from '../App';

const AREAS = [
  'Municipio / Ejecutivo municipal',
  'Secretaría de Obras Públicas',
  'Secretaría de Servicios Urbanos',
  'Otros concejales / Bloques',
  'Otra área',
];

const STATUSES = [
  { value: 'pendiente',     label: 'Pendiente' },
  { value: 'en_tramite',    label: 'En trámite / Derivado' },
  { value: 'requiere_info', label: 'Requiere más info' },
  { value: 'rechazado',     label: 'Rechazado' },
  { value: 'cerrado',       label: 'Cerrado / Resuelto' },
];

const CARGOS = [
  { value: 'secretario',    label: 'Secretario/a' },
  { value: 'subsecretario', label: 'Subsecretario/a' },
  { value: 'director',      label: 'Director/a' },
  { value: 'coordinador',   label: 'Coordinador/a' },
  { value: 'empleado',      label: 'Empleado/a' },
];

const emptyContact = { name: '', cargo: 'empleado', area: '', phone: '', email: '' };

function SectionTitle({ children }) {
  return <h3 className="text-sm font-semibold text-slate-700 mb-3">{children}</h3>;
}

function NewContactModal({ onSave, onClose }) {
  const [form, setForm] = useState(emptyContact);
  const [saving, setSaving] = useState(false);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.area.trim()) {
      toast.error('Nombre y área son requeridos');
      return;
    }
    setSaving(true);
    try {
      const saved = await api.createContact(form);
      onSave(saved);
      toast.success('Contacto agregado a la agenda');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Agregar a la agenda</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none transition-colors">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="label">Nombre y apellido *</label>
            <input className="input" value={form.name} onChange={e => set('name', e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Cargo *</label>
              <select className="input" value={form.cargo} onChange={e => set('cargo', e.target.value)}>
                {CARGOS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Área *</label>
              <input className="input" value={form.area} onChange={e => set('area', e.target.value)} placeholder="Ej: Obras Públicas" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Teléfono</label>
              <input className="input" type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-1 border-t border-slate-100 mt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const empty = {
  type: 'reclamo',
  title: '',
  resident_name: '',
  resident_phone: '',
  resident_address: '',
  resident_email: '',
  description: '',
  area: '',
  area_custom: '',
  status: 'pendiente',
  status_note: '',
  responsible_contact_id: '',
  entry_date: new Date().toISOString().split('T')[0],
  due_date: '',
};

export default function CaseForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.username === 'admin';

  const [form, setForm] = useState(empty);
  const [contacts, setContacts] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);

  useEffect(() => {
    api.getContacts().then(setContacts).catch(() => {});

    if (isEdit) {
      setLoading(true);
      api.getCase(id)
        .then(data => {
          setForm({
            type: data.type || 'reclamo',
            title: data.title || '',
            resident_name: data.resident_name || '',
            resident_phone: data.resident_phone || '',
            resident_address: data.resident_address || '',
            resident_email: data.resident_email || '',
            description: data.description || '',
            area: data.area || '',
            area_custom: data.area_custom || '',
            status: data.status || 'pendiente',
            status_note: data.status_note || '',
            responsible_contact_id: data.responsible_contact_id || '',
            entry_date: data.entry_date || new Date().toISOString().split('T')[0],
            due_date: data.due_date || '',
          });
        })
        .catch(err => { toast.error(err.message); navigate('/'); })
        .finally(() => setLoading(false));
    }
  }, [id, isEdit, navigate]);

  function set(key, value) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function handleNewContact(saved) {
    setContacts(prev => [...prev, saved].sort((a, b) => a.name.localeCompare(b.name)));
    set('responsible_contact_id', String(saved.id));
    setShowContactModal(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('El título es requerido'); return; }
    if (!form.resident_name.trim()) { toast.error('El nombre y apellido es requerido'); return; }
    if (!form.resident_phone.trim()) { toast.error('El teléfono es requerido'); return; }

    setSaving(true);
    try {
      const payload = { ...form };
      if (payload.responsible_contact_id === '') payload.responsible_contact_id = null;

      let saved;
      if (isEdit) {
        saved = await api.updateCase(id, payload);
      } else {
        saved = await api.createCase(payload);
      }

      if (files.length > 0) {
        await api.uploadAttachments(saved.id, files);
      }

      toast.success(isEdit ? 'Caso actualizado' : 'Caso creado');
      navigate(`/casos/${saved.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  const subTitle = isEdit ? `Caso #${id} | Editar caso` : 'Nuevo caso';

  if (loading) return (
    <Layout title={subTitle} back>
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
      </div>
    </Layout>
  );

  return (
    <Layout title={subTitle} back>
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto pb-6 space-y-5">

        {/* Datos del caso */}
        <div className="card p-5">
          <SectionTitle>Datos del caso</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Tipo *</label>
              <select className="input" value={form.type} onChange={e => set('type', e.target.value)}>
                <option value="reclamo">Reclamo de vecino</option>
                <option value="expediente">Expediente / Nota</option>
              </select>
            </div>
            <div>
              <label className="label">
                Fecha de ingreso
                {isEdit && !isAdmin && <span className="text-slate-400 font-normal ml-1">(solo admin)</span>}
              </label>
              <input
                type="date"
                className={`input ${isEdit && !isAdmin ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''}`}
                value={form.entry_date}
                onChange={e => set('entry_date', e.target.value)}
                disabled={isEdit && !isAdmin}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Título *</label>
              <input
                type="text"
                className="input"
                value={form.title}
                onChange={e => set('title', e.target.value)}
                placeholder="Descripción breve del caso"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Descripción</label>
              <textarea
                className="input min-h-[100px] resize-y"
                value={form.description}
                onChange={e => set('description', e.target.value)}
                placeholder="Detalle del caso..."
              />
            </div>
          </div>
        </div>

        {/* Datos del vecino */}
        <div className="card p-5">
          <SectionTitle>Datos del vecino / solicitante</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nombre y apellido *</label>
              <input
                type="text"
                className="input"
                value={form.resident_name}
                onChange={e => set('resident_name', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Teléfono *</label>
              <input
                type="tel"
                className="input"
                value={form.resident_phone}
                onChange={e => set('resident_phone', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Dirección</label>
              <input type="text" className="input" value={form.resident_address} onChange={e => set('resident_address', e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.resident_email} onChange={e => set('resident_email', e.target.value)} />
            </div>
          </div>
        </div>

        {/* Gestión */}
        <div className="card p-5">
          <SectionTitle>Gestión y derivación</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Área de derivación</label>
              <select className="input" value={form.area} onChange={e => set('area', e.target.value)}>
                <option value="">Sin área asignada</option>
                {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            {form.area === 'Otra área' && (
              <div>
                <label className="label">Especificar área</label>
                <input
                  type="text"
                  className="input"
                  value={form.area_custom}
                  onChange={e => set('area_custom', e.target.value)}
                  placeholder="Nombre del área"
                />
              </div>
            )}
            <div>
              <label className="label">Estado</label>
              <select className="input" value={form.status} onChange={e => set('status', e.target.value)}>
                {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            {form.status === 'requiere_info' && (
              <div className="sm:col-span-2">
                <label className="label">¿Qué información se necesita?</label>
                <input
                  type="text"
                  className="input"
                  value={form.status_note}
                  onChange={e => set('status_note', e.target.value)}
                  placeholder="Especificá qué información falta"
                />
              </div>
            )}
            <div>
              <label className="label">Responsable</label>
              <select
                className="input"
                value={form.responsible_contact_id}
                onChange={e => {
                  if (e.target.value === '__new__') {
                    setShowContactModal(true);
                  } else {
                    set('responsible_contact_id', e.target.value);
                  }
                }}
              >
                <option value="">Sin asignar</option>
                <option value="__new__">➕ Agregar nuevo contacto a la agenda...</option>
                {contacts.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} — {c.cargo_label || c.cargo} ({c.area})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fecha de vencimiento / seguimiento</label>
              <input type="date" className="input" value={form.due_date} onChange={e => set('due_date', e.target.value)} />
            </div>
          </div>
        </div>

        {/* Adjuntos — solo en creación */}
        {!isEdit && (
          <div className="card p-5">
            <SectionTitle>Archivos adjuntos</SectionTitle>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 transition-colors group">
              <svg className="w-8 h-8 text-slate-300 group-hover:text-brand-400 mb-2 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
              </svg>
              <span className="text-sm text-slate-500 group-hover:text-slate-700 transition-colors">
                {files.length > 0
                  ? `${files.length} archivo(s) seleccionado(s)`
                  : 'Hacé clic o arrastrá archivos aquí'}
              </span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={e => setFiles(Array.from(e.target.files))}
              />
            </label>
            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-slate-500">
                    <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                    </svg>
                    {f.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear caso'}
          </button>
        </div>
      </form>

      {showContactModal && (
        <NewContactModal onSave={handleNewContact} onClose={() => setShowContactModal(false)} />
      )}
    </Layout>
  );
}
