import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './lib/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Vehicles from './pages/Vehicles';
import Drivers from './pages/Drivers';
import Usages from './pages/Usages';
import Maintenance from './pages/Maintenance';
import Fines from './pages/Fines';
import Users from './pages/Users';
import Reports from './pages/Reports';

function RequireAdmin({ children }) {
  const { user } = useAuth();
  if (user?.papel !== 'admin') {
    return (
      <div className="banner warn">
        <span>⚠</span>
        <div>Acesso restrito a administradores.</div>
      </div>
    );
  }
  return children;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Login />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="veiculos" element={<Vehicles />} />
        <Route path="motoristas" element={<Drivers />} />
        <Route path="uso" element={<Usages />} />
        <Route path="manutencao" element={<Maintenance />} />
        <Route path="multas" element={<Fines />} />
        <Route path="usuarios" element={<RequireAdmin><Users /></RequireAdmin>} />
        <Route path="relatorios" element={<Reports />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
