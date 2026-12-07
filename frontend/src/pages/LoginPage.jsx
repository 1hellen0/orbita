import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login({ correo: correo.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión. Verifica tus credenciales.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="Inicio Órbita">
            <BrandLogo />
          </Link>
          <div className="header-actions" style={{ display: 'flex' }}>
            <Link to="/" className="btn btn-secondary">
              <ArrowLeft size={16} />
              Volver a la landing
            </Link>
          </div>
        </div>
      </header>

      <main className="base-main editorial-grid-bg">
        <div className="container auth-grid">
          {/* Columna izquierda */}
          <div className="auth-intro">
            <div className="eyebrow">
              <Lock size={14} />
              ACCESO PRIVADO · ESPACIO DE ORGANIZACIÓN
            </div>
            <h1 className="contact-title">Vuelve a tus señales y campañas con evidencia.</h1>
            <p className="contact-lead">
              Inicia sesión para consultar tus campañas activas, el Observatorio GEO, el Mapa de
              Ecos y el historial de decisiones de tu organización.
            </p>
            <div className="contact-notes">
              <div className="contact-note-item">
                <span className="card-step">Aislamiento por organización</span>
                <p className="card-text">
                  Cada cuenta accede únicamente a los datos y permisos correspondientes a su rol
                  asignado.
                </p>
              </div>
              <div className="contact-note-item">
                <span className="card-step">Términos y privacidad</span>
                <p className="card-text">
                  Al ingresar confirmas que conoces los{' '}
                  <Link to="/legal" className="inline-link">
                    Términos y Condiciones
                  </Link>{' '}
                  y la{' '}
                  <Link to="/legal" className="inline-link">
                    Política de Privacidad (Ley N.° 8968)
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>

          {/* Columna derecha */}
          <div className="contact-panel">
            <h2 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 6 }}>
              Iniciar sesión
            </h2>
            <p className="card-text" style={{ marginBottom: 20 }}>
              Ingresa con tu correo registrado y contraseña.
            </p>

            {error && (
              <div className="form-alert form-alert-error" role="alert">
                {error}
              </div>
            )}

            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="login-correo" className="form-label">
                  Correo electrónico
                </label>
                <input
                  id="login-correo"
                  type="email"
                  required
                  autoComplete="email"
                  className="form-input"
                  placeholder="nombre@organizacion.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="login-password" className="form-label">
                  Contraseña
                </label>
                <div className="password-field">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    className="form-input"
                    placeholder="Tu contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="legal-notice-box">
                Al continuar aceptas los{' '}
                <Link to="/legal" className="inline-link">
                  Términos y Condiciones
                </Link>{' '}
                y la{' '}
                <Link to="/legal" className="inline-link">
                  Política de Privacidad
                </Link>{' '}
                de Órbita.
              </div>

              <button type="submit" className="btn btn-primary contact-submit" disabled={submitting}>
                {submitting ? 'Verificando acceso...' : 'Entrar a Órbita'}
                {!submitting && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="auth-switch">
              ¿Aún no tienes cuenta?{' '}
              <Link to="/register" className="inline-link">
                Crear cuenta en Órbita
              </Link>
            </p>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link to="/">
            <BrandLogo size="sm" />
          </Link>
          <div className="footer-links">
            <Link to="/legal">Privacidad y términos</Link>
            <Link to="/contacto">Contacto</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
