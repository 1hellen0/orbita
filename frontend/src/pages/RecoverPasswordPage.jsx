import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailOpen } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export default function RecoverPasswordPage() {
  const [correo, setCorreo] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!correo.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="Inicio Órbita">
            <BrandLogo />
          </Link>
          <div className="header-actions" style={{ display: 'flex' }}>
            <Link to="/login" className="btn btn-secondary">
              <ArrowLeft size={16} />
              Volver a iniciar sesión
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
              Recuperación · Acceso asistido
            </div>

            <h1 className="contact-title">Recupera tu contraseña.</h1>
            <p className="contact-lead">
              Indícanos el correo asociado a tu espacio en Órbita para registrar la solicitud de
              restablecimiento de acceso.
            </p>

            <div className="login-roles-card">
              <div className="login-roles-header">
                <span className="confirm-volt-dot" aria-hidden="true" />
                <span className="login-roles-label">FLUJO SEGURO</span>
              </div>
              <p className="login-roles-text" style={{ marginBottom: 0 }}>
                Este flujo es asistido / de demostración mientras no haya un servidor SMTP
                configurado en el entorno. Para restablecer contraseñas reales, el administrador de
                tu organización gestiona el cambio de forma segura.
              </p>
            </div>
          </div>

          {/* Columna derecha con plano posterior Lila Suave */}
          <div className="login-card-frame">
            <div className="login-layer-lilac" aria-hidden="true" />

            <div className="login-card">
              <div className="login-card-header">
                <span className="login-card-eyebrow">RESTABLECER ACCESO</span>
                <span className="login-brand-pill">
                  <span className="confirm-volt-dot" aria-hidden="true" />
                  Órbita
                </span>
              </div>

              {submitted ? (
                <div role="status" aria-live="polite">
                  <div className="recover-mail-circle" aria-hidden="true">
                    <MailOpen size={24} color="#151519" />
                  </div>
                  <h2 className="confirm-title" style={{ fontSize: '1.85rem' }}>
                    Solicitud de recuperación registrada.
                  </h2>
                  <p className="confirm-lead" style={{ marginBottom: 16 }}>
                    Recibimos la solicitud para <strong>{correo.trim()}</strong>.
                  </p>
                  <div className="legal-notice-box" style={{ marginBottom: 22 }}>
                    <strong>Nota transparente:</strong> en este entorno no se envían correos SMTP
                    reales. Si necesitas restablecer tu acceso de inmediato, coordina con el
                    administrador de tu organización o escríbenos por soporte.
                  </div>
                  <div className="welcome-actions" style={{ marginTop: 0 }}>
                    <Link to="/login" className="btn btn-primary btn-pill welcome-primary-btn">
                      Volver a iniciar sesión
                    </Link>
                    <Link to="/contacto" className="inline-link welcome-secondary-link">
                      Contactar soporte
                    </Link>
                  </div>
                </div>
              ) : (
                <form className="contact-form" onSubmit={handleSubmit}>
                  <div className="form-field">
                    <label htmlFor="recover-correo" className="form-label">
                      Correo electrónico registrado *
                    </label>
                    <input
                      id="recover-correo"
                      type="email"
                      required
                      autoComplete="email"
                      className="form-input"
                      placeholder="nombre@organizacion.com"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary btn-pill contact-submit">
                    Enviar instrucciones →
                  </button>
                </form>
              )}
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
            <Link to="/">Volver a la landing</Link>
            <Link to="/legal">Privacidad y términos</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
