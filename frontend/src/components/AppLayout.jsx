import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, User, Shield } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const canViewAudit = user?.rol === 'administrador' || user?.rol === 'auditor';
  const orgLabel = user?.organizacion_nombre || 'Mi organización';

  const navItems = [
    { to: '/dashboard', label: 'Inicio' },
    { to: '/campanas', label: 'Campañas' },
    { to: '/historial', label: 'Historial' },
    { to: '/geo', label: 'GEO y Competencia' },
    { to: '/chat', label: 'Chat de marketing' },
    ...(canViewAudit ? [{ to: '/auditoria', label: 'Auditoría' }] : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <header className="site-header app-header">
        <div className="container header-inner">
          <div className="app-header-left">
            <Link to="/dashboard" aria-label="Inicio privado Órbita">
              <BrandLogo size="sm" />
            </Link>

            <nav className="app-nav-links" aria-label="Navegación privada">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `app-nav-link ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="app-header-right">
            <div className="app-user-pill" title={`${orgLabel} · ${user?.nombre} (${user?.rol})`}>
              <span className="confirm-volt-dot" aria-hidden="true" />
              <span className="app-user-pill-text">
                {orgLabel} · {user?.nombre} ({user?.rol || 'usuario'})
              </span>
            </div>

            <Link to="/perfil" className="btn btn-secondary app-icon-btn" title="Perfil y privacidad">
              <User size={15} />
              <span>Perfil</span>
            </Link>

            <button type="button" className="btn btn-secondary app-icon-btn" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>

          <button
            type="button"
            className="menu-toggle"
            aria-label="Abrir menú privado"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Barra secundaria rápida en móvil */}
        <nav className="mobile-quick-bar" aria-label="Accesos rápidos móviles">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `mobile-quick-link ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Menú desplegable móvil */}
        <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
          <div className="app-user-pill" style={{ alignSelf: 'flex-start' }}>
            <span className="confirm-volt-dot" aria-hidden="true" />
            <span>
              {orgLabel} · {user?.nombre} ({user?.rol || 'usuario'})
            </span>
          </div>
          {navItems.map((item) => (
            <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link to="/perfil" onClick={() => setMenuOpen(false)}>
            Perfil y privacidad
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setMenuOpen(false);
              handleLogout();
            }}
          >
            <LogOut size={15} />
            Salir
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
  );
}
