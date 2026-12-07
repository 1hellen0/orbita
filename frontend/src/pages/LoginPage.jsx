import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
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

  const handleFillDemo = () => {
    setError('');
    setCorreo('admin.demo@orbita.example');
    setPassword('password');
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
              Volver al sitio público
            </Link>
          </div>
        </div>
      </header>

      <main className="base-main editorial-grid-bg">
        <div className="container auth-grid">
          {/* Columna izquierda */}
          <div className="auth-intro">
            <div className="login-volt-pill">
              <span className="login-pill-dot-emerald" aria-hidden="true" />
              Espacio privado · Acceso seguro
            </div>

            <h1 className="contact-title">Inicia sesión en tu espacio de trabajo.</h1>
            <p className="contact-lead">
              Accede al panel de campañas, consulta el historial de decisiones con evidencia y
              conversa con el chat de marketing respaldado por tus propios datos.
            </p>

            <div className="login-roles-card">
              <div className="login-roles-header">
                <span className="confirm-volt-dot" aria-hidden="true" />
                <span className="login-roles-label">ACCESO POR ROLES</span>
              </div>
              <p className="login-roles-text">
                Cada cuenta accede únicamente a los módulos y acciones permitidos para su rol
                asignado: <strong>administrador</strong>, <strong>analista</strong>,{' '}
                <strong>cliente</strong> o <strong>auditor</strong>.
              </p>
              <button
                type="button"
                className="login-demo-btn"
                onClick={handleFillDemo}
              >
                Rellenar credenciales demo (seed)
              </button>
            </div>
          </div>

          {/* Columna derecha con plano posterior Lila Suave */}
          <div className="login-card-frame">
            <div className="login-layer-lilac" aria-hidden="true" />

            <div className="login-card">
              <div className="login-card-header">
                <span className="login-card-eyebrow">ACCESO A ORGANIZACIÓN</span>
                <span className="login-brand-pill">
                  <span className="confirm-volt-dot" aria-hidden="true" />
                  Órbita
                </span>
              </div>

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
                  <div className="login-password-label-row">
                    <label htmlFor="login-password" className="form-label">
                      Contraseña
                    </label>
                    <button
                      type="button"
                      className="login-forgot-link"
                      onClick={() => setShowForgotHelp((prev) => !prev)}
                    >
                      Olvidé mi contraseña
                    </button>
                  </div>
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

                {showForgotHelp && (
                  <div className="form-alert form-alert-warn" role="status">
                    <Info size={16} style={{ flexShrink: 0 }} />
                    <span>
                      Para restablecer tu acceso, contacta al administrador de tu organización o
                      escríbenos en{' '}
                      <Link to="/contacto" className="inline-link">
                        Hablemos de Órbita
                      </Link>
                      .
                    </span>
                  </div>
                )}

                <div className="legal-notice-box">
                  Al iniciar sesión confirmas que conoces los{' '}
                  <Link to="/legal" className="inline-link">
                    Términos y Condiciones
                  </Link>{' '}
                  y la{' '}
                  <Link to="/legal" className="inline-link">
                    Política de Privacidad
                  </Link>
                  .
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-pill contact-submit"
                  disabled={submitting}
                >
                  {submitting ? 'Verificando acceso...' : 'Iniciar sesión →'}
                </button>
              </form>

              <div className="login-card-footer">
                <span>¿Tu equipo aún no tiene acceso?</span>
                <Link to="/register" className="btn btn-lilac btn-pill">
                  Crear cuenta <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link to="/">
            <BrandLogo size="sm" />
          </Link>
          <div className="footer-links">
            <Link to="/contacto">Hablemos de Órbita</Link>
            <Link to="/legal">Privacidad y términos</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
