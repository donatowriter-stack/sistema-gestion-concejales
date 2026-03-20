import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api';
import { useAuth } from '../App';

function UserAvatar({ name }) {
  const initials = name
    ? name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';
  return (
    <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold flex items-center justify-center flex-shrink-0">
      {initials}
    </div>
  );
}

export default function Layout({ children, title, back }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleLogout() {
    await api.logout().catch(() => {});
    setUser(null);
    navigate('/login');
    toast.success('Sesión cerrada');
  }

  const isAgenda = location.pathname === '/agenda';
  const isUsuarios = location.pathname === '/usuarios';
  const isCasos = !isAgenda && !isUsuarios;
  const isAdmin = user?.username === 'admin';

  const tabBase = 'flex items-center gap-1.5 px-3 py-4 text-sm font-medium border-b-2 transition-colors';
  const tabActive = 'border-brand-600 text-brand-600';
  const tabInactive = 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Main header */}
      <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-stretch justify-between">
          <nav className="flex items-stretch gap-1">
            <Link to="/" className={`${tabBase} ${isCasos ? tabActive : tabInactive}`}>
              <span className="text-base">🏛️</span>
              <span className="hidden sm:inline">Gestión de casos</span>
            </Link>
            <Link to="/agenda" className={`${tabBase} ${isAgenda ? tabActive : tabInactive}`}>
              <span className="text-base">📋</span>
              <span className="hidden sm:inline">Agenda de contactos</span>
            </Link>
            {isAdmin && (
              <Link to="/usuarios" className={`${tabBase} ${isUsuarios ? tabActive : tabInactive}`}>
                <span className="text-base">👥</span>
                <span className="hidden sm:inline">Usuarios</span>
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            <UserAvatar name={user?.display_name} />
            <span className="text-sm text-slate-700 font-medium hidden sm:inline">{user?.display_name}</span>
            <span className="text-slate-200 hidden sm:inline select-none">|</span>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-500 hover:text-slate-800 transition-colors"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* Sub-header: back arrow + breadcrumb title */}
      {(back || title) && (
        <div className="bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-2">
            {back && (
              <button
                onClick={() => navigate(-1)}
                className="text-slate-500 hover:text-slate-800 text-sm flex items-center gap-1 transition-colors"
              >
                ← Volver
              </button>
            )}
            {back && title && <span className="text-slate-300 select-none">|</span>}
            {title && (
              <span className="text-sm text-slate-600 font-medium">{title}</span>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  );
}
