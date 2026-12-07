import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, UserPlus } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();

  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    password: '',
    organizacion_nombre: '',
    acepta_terminos: false,
    acepta_privacidad: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const { name, type, checked, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (!form.acepta_terminos || !form.acepta_privacidad) {
      setError('Debes aceptar los Términos y Condiciones y la Política de Privacidad para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        password: form.password,
        acepta_terminos: true,
        acepta_privacidad: true,
      };
      if (form.organizacion_nombre.trim()) {
        payload.organizacion_nombre = form.organizacion_nombre.trim();
      }
      await register(payload);
      setRegistered(true);
    } catch (err) {
      setError(err.message || 'No se pudo crear la cuenta. Revisa los datos ingresados.');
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
        {registered ? (
          <div className="container welcome-shell">
            <div className="login-card-frame">
              <div className="login-layer-lilac" aria-hidden="true" />
              <section
                className="login-card welcome-card"
                role="status"
                aria-live="polite"
                aria-labelledby="welcome-heading"
              >
                <div className="welcome-badge">
                  <CheckCircle2 size={20} color="#06392C" />
                  <span>ESPACIO CREADO · BIENVENIDA</span>
                </div>
                <h1 id="welcome-heading" className="confirm-title">
                  ¡Bienvenido a Órbita! Gracias por elegirnos.
                </h1>
                <p className="confirm-lead">
                  Qué gusto tenerte aquí. Tu espacio ya está listo para que explores las señales de
                  tu audiencia, sigas a tu competencia y planifiques tu próxima campaña con
                  claridad.
                </p>
                <div className="welcome-actions">
                  <Link to="/dashboard" className="btn btn-primary btn-pill welcome-primary-btn">
                    Ir a mi espacio <ArrowRight size={16} />
                  </Link>
                  <Link to="/" className="inline-link welcome-secondary-link">
                    Volver a la landing
                  </Link>
                </div>
              </section>
            </div>
          </div>
        ) : (
        <div className="container auth-grid">
          <div className="auth-intro">
            <div className="eyebrow">
              <UserPlus size={14} />
              CREAR ESPACIO PRIVADO EN ÓRBITA
            </div>
            <h1 className="contact-title">Empieza con evidencia trazable desde el día uno.</h1>
            <p className="contact-lead">
              Al registrarte creamos tu espacio privado de organización con rol de administrador,
              listo para gestionar campañas, el Observatorio GEO y el historial de aprendizajes.
            </p>
            <div className="contact-notes">
              <div className="contact-note-item">
                <span className="card-step">Consentimiento informado</span>
                <p className="card-text">
                  Registramos la fecha de aceptación de términos y privacidad conforme a la Ley N.°
                  8968 de Costa Rica.
                </p>
              </div>
              <div className="contact-note-item">
                <span className="card-step">Control total de tus datos</span>
                <p className="card-text">
                  Podrás solicitar la eliminación o anonimización de tu cuenta en cualquier momento
                  desde tu perfil.
                </p>
              </div>
            </div>
          </div>

          <div className="contact-panel">
            <h2 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 6 }}>
              Crear cuenta
            </h2>
            <p className="card-text" style={{ marginBottom: 20 }}>
              Completa tus datos para habilitar tu espacio en Órbita.
            </p>

            {error && (
              <div className="form-alert form-alert-error" role="alert">
                {error}
              </div>
            )}

            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="reg-nombre" className="form-label">
                  Nombre completo *
                </label>
                <input
                  id="reg-nombre"
                  name="nombre"
                  type="text"
                  required
                  minLength={2}
                  className="form-input"
                  placeholder="Ej. Carlos Rojas"
                  value={form.nombre}
                  onChange={handleChange}
                />
              </div>

              <div className="form-field">
                <label htmlFor="reg-correo" className="form-label">
                  Correo electrónico *
                </label>
                <input
                  id="reg-correo"
                  name="correo"
                  type="email"
                  required
                  autoComplete="email"
                  className="form-input"
                  placeholder="carlos@organizacion.com"
                  value={form.correo}
                  onChange={handleChange}
                />
              </div>

              <div className="form-field">
                <label htmlFor="reg-password" className="form-label">
                  Contraseña (mínimo 8 caracteres) *
                </label>
                <div className="password-field">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="form-input"
                    placeholder="Mínimo 8 caracteres"
                    value={form.password}
                    onChange={handleChange}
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

              <div className="form-field">
                <label htmlFor="reg-org" className="form-label">
                  Nombre de la organización / espacio (opcional)
                </label>
                <input
                  id="reg-org"
                  name="organizacion_nombre"
                  type="text"
                  className="form-input"
                  placeholder="Ej. Estudio Turístico Arenal"
                  value={form.organizacion_nombre}
                  onChange={handleChange}
                />
              </div>

              <div className="checkbox-group">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    name="acepta_terminos"
                    required
                    checked={form.acepta_terminos}
                    onChange={handleChange}
                  />
                  <span>
                    Acepto los{' '}
                    <Link to="/legal" className="inline-link">
                      Términos y Condiciones
                    </Link>{' '}
                    de uso de Órbita. *
                  </span>
                </label>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    name="acepta_privacidad"
                    required
                    checked={form.acepta_privacidad}
                    onChange={handleChange}
                  />
                  <span>
                    Acepto la{' '}
                    <Link to="/legal" className="inline-link">
                      Política de Privacidad (Ley N.° 8968 de Costa Rica)
                    </Link>
                    . *
                  </span>
                </label>
              </div>

              <button type="submit" className="btn btn-primary contact-submit" disabled={submitting}>
                {submitting ? 'Creando tu espacio...' : 'Crear cuenta en Órbita'}
                {!submitting && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="auth-switch">
              ¿Ya tienes cuenta?{' '}
              <Link to="/login" className="inline-link">
                Iniciar sesión
              </Link>
            </p>
          </div>
        </div>
        )}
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
