import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useOnlineSync } from '../lib/useOnlineSync';

const NAV = [
  { to: '/', label: 'Painel', end: true, adminOnly: false },
  { to: '/veiculos', label: 'Veículos', adminOnly: false },
  { to: '/motoristas', label: 'Motoristas', adminOnly: false },
  { to: '/uso', label: 'Uso', adminOnly: false },
  { to: '/manutencao', label: 'Manutenção', adminOnly: false },
  { to: '/multas', label: 'Multas', adminOnly: false },
  { to: '/usuarios', label: 'Usuários', adminOnly: true },
  { to: '/relatorios', label: 'Relatórios', adminOnly: false },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { isOnline, pendingCount, syncing } = useOnlineSync();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          Central da Frota
          <small>Redeprime</small>
        </div>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 10 }}>
          {NAV.filter(n => !n.adminOnly || user?.papel === 'admin').map(n => (
            <NavLink
              key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--line)' }}>
          <span className={`offline-badge ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? '● Online' : '● Offline'}
            {pendingCount > 0 && ` · ${pendingCount} pendente(s)${syncing ? '…' : ''}`}
          </span>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>Perfil atual</div>
          <div style={{ fontWeight: 700 }}>{user?.nome}</div>
          <div style={{ fontSize: 11.5 }} className="chip grey">{user?.papel === 'admin' ? 'Administrador' : 'Comum'}</div>
          <button className="btn small ghost" style={{ marginTop: 10, width: '100%' }} onClick={logout}>Trocar perfil</button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
