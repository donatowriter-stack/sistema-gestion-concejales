import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api';
import Layout from '../components/Layout';

const CARGOS = [
  { value: 'secretario',    label: 'Secretario/a' },
  { value: 'subsecretario', label: 'Subsecretario/a' },
  { value: 'director',      label: 'Director/a' },
  { value: 'coordinador',   label: 'Coordinador/a' },
  { value: 'empleado',      label: 'Empleado/a' },
];

const CARGO_COLORS = {
  secretario:    'bg-violet-100 text-violet-700',
  subsecretario: 'bg-brand-100 text-brand-700',
  director:      'bg-sky-100 text-sky-700',
  coordinador:   'bg-teal-100 text-teal-700',
  empleado:      'bg-slate-100 text-slate-600',
};

const emptyForm = { name: '', cargo: 'empleado', area: '', phone: '', email: '', notes: '' };

function ContactAvatar({ name }) {
  const initials = name ? name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() : '?';
  return (
    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center flex-shrink-0">
      {initials}
    </div>
  );
}

function ContactModal({ contact, onSave, onClose }) {
  const [form, setForm] = useState(contact || emptyForm);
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
      let saved;
      if (contact?.id) {
        saved = await api.updateContact(contact.id, form);
      } else {
        saved = await api.createContact(form);
      }
      onSave(saved);
      toast.success(contact?.id ? 'Contacto actualizado' : 'Contacto agregado');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">{contact?.id ? 'Editar contacto' : 'Nuevo contacto'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none transition-colors">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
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
          <div>
            <label className="label">Notas</label>
            <textarea className="input resize-none min-h-[64px]" value={form.notes} onChange={e => set('notes', e.target.value)} />
          </div>
          <div className="flex justify-end gap-3 pt-1 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : contact?.id ? 'Guardar' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ContactList() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    api.getContacts()
      .then(setContacts)
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleSaved(saved) {
    setContacts(prev => {
      const idx = prev.findIndex(c => c.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved].sort((a, b) => a.name.localeCompare(b.name));
    });
    setModal(null);
  }

  async function handleDelete(id) {
    try {
      await api.deleteContact(id);
      setContacts(prev => prev.filter(c => c.id !== id));
      toast.success('Contacto eliminado');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConfirmDelete(null);
    }
  }

  const filtered = contacts.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.area.toLowerCase().includes(search.toLowerCase()) ||
    c.cargo.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout>
      <div className="flex flex-col gap-4">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Agenda de contactos</h1>
            <p className="text-sm text-slate-400 mt-0.5">Personal municipal compartido · {filtered.length} contacto{filtered.length !== 1 ? 's' : ''}</p>
          </div>
          <button className="btn-primary" onClick={() => setModal('new')}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nuevo contacto
          </button>
        </div>

        {/* Search */}
        <div className="card p-3">
          <input
            className="input"
            placeholder="Buscar por nombre, área o cargo..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card py-16 flex flex-col items-center gap-3 text-center">
            <svg className="w-12 h-12 text-slate-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="text-slate-400 font-medium">{search ? 'Sin resultados' : 'La agenda está vacía'}</p>
            {!search && (
              <button className="btn-primary mt-1" onClick={() => setModal('new')}>Agregar el primero</button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="card overflow-hidden hidden lg:block">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Nombre</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Cargo</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Área</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Teléfono</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Email</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <ContactAvatar name={c.name} />
                          <span className="font-medium text-sm text-slate-900">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${CARGO_COLORS[c.cargo] || 'bg-slate-100 text-slate-600'}`}>
                          {c.cargo_label || c.cargo}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{c.area}</td>
                      <td className="px-4 py-3 text-sm">
                        {c.phone ? <a href={`tel:${c.phone}`} className="text-brand-600 hover:underline">{c.phone}</a> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {c.email ? <a href={`mailto:${c.email}`} className="text-brand-600 hover:underline">{c.email}</a> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setModal(c)} className="text-xs text-brand-600 hover:underline mr-4">Editar</button>
                        <button onClick={() => setConfirmDelete(c)} className="text-xs text-rose-500 hover:underline">Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden card divide-y divide-slate-100">
              {filtered.map(c => (
                <div key={c.id} className="p-4">
                  <div className="flex items-start gap-3 mb-1">
                    <ContactAvatar name={c.name} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-slate-900 truncate">{c.name}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${CARGO_COLORS[c.cargo] || 'bg-slate-100 text-slate-600'}`}>
                          {c.cargo_label || c.cargo}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{c.area}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs">
                    {c.phone && <a href={`tel:${c.phone}`} className="text-brand-600 hover:underline">{c.phone}</a>}
                    {c.email && <a href={`mailto:${c.email}`} className="text-brand-600 hover:underline">{c.email}</a>}
                  </div>
                  <div className="flex gap-3 mt-2">
                    <button onClick={() => setModal(c)} className="text-xs text-brand-600 hover:underline">Editar</button>
                    <button onClick={() => setConfirmDelete(c)} className="text-xs text-rose-500 hover:underline">Eliminar</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {modal && (
        <ContactModal
          contact={modal === 'new' ? null : modal}
          onSave={handleSaved}
          onClose={() => setModal(null)}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">¿Eliminar contacto?</h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-slate-600">
                Se eliminará <strong className="text-slate-800">{confirmDelete.name}</strong>. Si está asignado a algún caso, quedará sin responsable.
              </p>
            </div>
            <div className="px-5 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>Cancelar</button>
              <button className="btn-danger" onClick={() => handleDelete(confirmDelete.id)}>Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
