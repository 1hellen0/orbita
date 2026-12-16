import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  User,
  Shield,
  LayoutDashboard,
  Megaphone,
  History,
  Radar,
  MessageSquare,
  ClipboardCheck,
  BarChart3,
  Users,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.rol === 'administrador';
  const canViewAudit = user?.rol === 'administrador' || user?.rol === 'auditor';
  const orgLabel = user?.organizacion_nombre || 'Mi organización';

  const navItems = [
    { to: '/dashboard', label: 'Inicio', icon: LayoutDashboard },
    { to: '/campanas', label: 'Campañas', icon: Megaphone },
    { to: '/geo', label: 'GEO y Competencia', icon: Radar },
    { to: '/chat', label: 'Asistente Órbita', icon: MessageSquare },
    { to: '/graficos', label: 'Gráficos', icon: BarChart3 },
    { to: '/historial', label: 'Historial', icon: History },
    ...(canViewAudit ? [{ to: '/auditoria', label: 'Auditoría', icon: ClipboardCheck }] : []),
    ...(isAdmin ? [{ to: '/equipo', label: 'Equipo y Roles', icon: Users }] : []),
  ];

  const handleLogout = () => {
    setSidebarOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="app-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}
        aria-label="Navegación principal privada"
      >
        <div className="app-sidebar-head">
          <Link
            to="/dashboard"
            aria-label="Inicio privado Órbita"
            onClick={() => setSidebarOpen(false)}
          >
            <BrandLogo size="sm" />
          </Link>
          <button
            type="button"
            className="app-sidebar-close"
            aria-label="Cerrar menú lateral"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="app-sidebar-nav" aria-label="Secciones de Órbita">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `app-sidebar-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="app-sidebar-foot">
          <span className="hero-note">
            <Shield size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            {orgLabel}
          </span>
        </div>
      </aside>

      <div className="app-workspace">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <button
              type="button"
              className="app-sidebar-toggle"
              aria-label="Abrir menú lateral"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((prev) => !prev)}
            >
              <Menu size={20} />
            </button>
          </div>

          <div className="app-topbar-right">
            <div className="app-user-pill" title={`${orgLabel} · ${user?.nombre} (${user?.rol})`}>
              <span className="confirm-volt-dot" aria-hidden="true" />
              <span className="app-user-pill-text">
                {orgLabel} · {user?.nombre} ({user?.rol || 'usuario'})
              </span>
            </div>

            <Link to="/perfil" className="btn btn-secondary app-icon-btn" title="Perfil y privacidad">
              <User size={15} />
              <span className="app-btn-label">Perfil</span>
            </Link>

            <button type="button" className="btn btn-secondary app-icon-btn" onClick={handleLogout}>
              <LogOut size={15} />
              <span className="app-btn-label">Salir</span>
            </button>
          </div>
        </header>

        <main className="app-main">{children}</main>

        <footer className="site-footer app-footer">
          <div className="container footer-inner">
            <span className="hero-note">
              <Shield size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Espacio privado aislado · {orgLabel}
            </span>
            <div className="footer-links">
              <Link to="/perfil">Perfil y privacidad</Link>
              <Link to="/legal">Marco legal (Ley N.° 8968)</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
