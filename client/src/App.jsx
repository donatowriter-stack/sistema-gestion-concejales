import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, createContext, useContext } from 'react';
import { api } from './api';
import Login from './pages/Login';
import CaseList from './pages/CaseList';
import CaseDetail from './pages/CaseDetail';
import CaseForm from './pages/CaseForm';
import ContactList from './pages/ContactList';
import UserManagement from './pages/UserManagement';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
    </div>
  );
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={user && !loading ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/" element={<ProtectedRoute><CaseList /></ProtectedRoute>} />
          <Route path="/casos/nuevo" element={<ProtectedRoute><CaseForm /></ProtectedRoute>} />
          <Route path="/casos/:id" element={<ProtectedRoute><CaseDetail /></ProtectedRoute>} />
          <Route path="/casos/:id/editar" element={<ProtectedRoute><CaseForm /></ProtectedRoute>} />
          <Route path="/agenda" element={<ProtectedRoute><ContactList /></ProtectedRoute>} />
          <Route path="/usuarios" element={<ProtectedRoute><UserManagement /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
