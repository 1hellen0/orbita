import { Navigate, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="base-page">
        <main className="base-main">
          <div className="container" style={{ maxWidth: 520, textAlign: 'center' }}>
            <p className="hero-note">Verificando sesión en Órbita...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(user.rol)) {
    return (
      <div className="base-page">
        <header className="site-header">
          <div className="container header-inner">
            <Link to="/dashboard">
              <BrandLogo />
            </Link>
            <Link to="/dashboard" className="btn btn-secondary">
              <ArrowLeft size={16} />
              Volver al panel
            </Link>
          </div>
        </header>
        <main className="base-main editorial-grid-bg">
          <div className="container" style={{ maxWidth: 600 }}>
            <div className="card" style={{ border: '2px solid #151519', background: '#F5F0E6' }}>
              <div className="eyebrow" style={{ color: '#BA1A1A' }}>
                <ShieldAlert size={16} />
                403 · Acceso restringido
              </div>
              <h1 className="section-heading">Tu rol no tiene permiso para esta sección</h1>
              <p className="card-text" style={{ marginBottom: 20 }}>
                Tu sesión actual tiene el rol <strong>{user.rol || 'sin asignar'}</strong>. Si
                necesitas acceso a este módulo, solicítalo al administrador de tu organización.
              </p>
              <Link to="/dashboard" className="btn btn-primary">
                <ArrowLeft size={16} />
                Volver al panel
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return children;
}
