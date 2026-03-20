import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api';
import Layout from '../components/Layout';
import { useAuth } from '../App';

function NewUserModal({ onSave, onClose }) {
  const [form, setForm] = useState({ username: '', display_name: '', password: '' });
  const [saving, setSaving] = useState(false);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await api.createUser(form);
      onSave(saved);
      toast.success(`Usuario "${saved.display_name}" creado`);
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
          <h2 className="font-semibold text-slate-900">Nuevo usuario</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none transition-colors">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="label">Nombre para mostrar *</label>
            <input
              className="input"
              value={form.display_name}
              onChange={e => set('display_name', e.target.value)}
              placeholder="Ej: María González"
              required
            />
          </div>
          <div>
            <label className="label">Nombre de usuario *</label>
            <input
              className="input"
              value={form.username}
              onChange={e => set('username', e.target.value.toLowerCase().replace(/\s/g, ''))}
              placeholder="Ej: maria (sin espacios)"
              required
            />
          </div>
          <div>
            <label className="label">Contraseña inicial *</label>
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={e => set('password', e.target.value)}
              placeholder="Mínimo 6 caracteres"
              required
            />
          </div>
          <div className="flex justify-end gap-3 pt-1 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Creando...' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({ user, onClose }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password !== confirm) { toast.error('Las contraseñas no coinciden'); return; }
    setSaving(true);
    try {
      await api.resetPassword(user.id, password);
      toast.success(`Contraseña de "${user.display_name}" restablecida`);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Restablecer contraseña</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none transition-colors">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600">
            Nueva contraseña para <strong className="text-slate-800">{user.display_name}</strong>{' '}
            <span className="text-slate-400 font-mono text-xs">({user.username})</span>
          </p>
          <div>
            <label className="label">Nueva contraseña *</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              required
            />
          </div>
          <div>
            <label className="label">Confirmar contraseña *</label>
            <input
              className="input"
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-3 pt-1 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Restablecer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (currentUser && currentUser.username !== 'admin') navigate('/');
  }, [currentUser, navigate]);

  useEffect(() => {
    api.listUsers()
      .then(setUsers)
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleCreated(newUser) {
    setUsers(prev => [...prev, newUser].sort((a, b) => a.display_name.localeCompare(b.display_name)));
    setShowNewModal(false);
  }

  async function handleDelete(u) {
    setDeletingId(u.id);
    try {
      await api.deleteUser(u.id);
      setUsers(prev => prev.filter(x => x.id !== u.id));
      toast.success(`Usuario "${u.display_name}" eliminado`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingId(null);
      setDeleteTarget(null);
    }
  }

  async function handleToggleBlock(u) {
    setTogglingId(u.id);
    try {
      const updated = await api.setBlocked(u.id, !u.blocked);
      setUsers(prev => prev.map(x => x.id === updated.id ? updated : x));
      toast.success(updated.blocked ? `${u.display_name} bloqueado` : `${u.display_name} desbloqueado`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <Layout>
      <div className="flex flex-col gap-4 max-w-3xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Gestión de usuarios</h1>
            <p className="text-sm text-slate-400 mt-0.5">Solo visible para el administrador</p>
          </div>
          <button className="btn-primary" onClick={() => setShowNewModal(true)}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nuevo usuario
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        ) : (
          <div className="card overflow-hidden">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Nombre</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Usuario</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Estado</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map(u => {
                  const isMe = u.username === 'admin';
                  return (
                    <tr key={u.id} className={u.blocked ? 'bg-rose-50/50' : 'hover:bg-slate-50 transition-colors'}>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {u.display_name}
                        {isMe && (
                          <span className="ml-2 text-xs bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded-full font-medium">
                            Admin
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-500 font-mono">{u.username}</td>
                      <td className="px-4 py-3">
                        {u.blocked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Bloqueado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Activo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-3">
                        <button
                          onClick={() => setResetTarget(u)}
                          className="text-xs text-brand-600 hover:underline"
                        >
                          Restablecer contraseña
                        </button>
                        {!isMe && (
                          <button
                            onClick={() => handleToggleBlock(u)}
                            disabled={togglingId === u.id}
                            className={`text-xs hover:underline ${u.blocked ? 'text-emerald-600' : 'text-amber-600'}`}
                          >
                            {togglingId === u.id ? '...' : u.blocked ? 'Desbloquear' : 'Bloquear'}
                          </button>
                        )}
                        {!isMe && (
                          <button
                            onClick={() => setDeleteTarget(u)}
                            className="text-xs text-rose-500 hover:underline"
                          >
                            Eliminar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showNewModal && (
        <NewUserModal onSave={handleCreated} onClose={() => setShowNewModal(false)} />
      )}
      {resetTarget && (
        <ResetPasswordModal user={resetTarget} onClose={() => setResetTarget(null)} />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-modal ring-1 ring-slate-900/5 w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">Eliminar usuario</h2>
              <button onClick={() => setDeleteTarget(null)} className="text-slate-400 hover:text-slate-600 text-xl leading-none transition-colors">×</button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600">
                ¿Seguro que querés eliminar a{' '}
                <strong className="text-slate-800">{deleteTarget.display_name}</strong>{' '}
                <span className="text-slate-400 font-mono text-xs">({deleteTarget.username})</span>?
              </p>
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
                Los casos cargados por este usuario quedarán a nombre del administrador.
              </p>
              <div className="flex justify-end gap-3 pt-1 border-t border-slate-100">
                <button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancelar</button>
                <button
                  onClick={() => handleDelete(deleteTarget)}
                  disabled={deletingId === deleteTarget.id}
                  className="btn-danger"
                >
                  {deletingId === deleteTarget.id ? 'Eliminando...' : 'Eliminar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
