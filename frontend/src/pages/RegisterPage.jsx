import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();

  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    organizacion_nombre: '',
    password: '',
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
      setError(
        'Debes aceptar los Términos y Condiciones y la Política de Privacidad para continuar.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await register({
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        organizacion_nombre: form.organizacion_nombre.trim(),
        password: form.password,
        acepta_terminos: true,
        acepta_privacidad: true,
      });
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
            <Link to="/login" className="btn btn-secondary">
              Ya tengo cuenta · Iniciar sesión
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
              Crear cuenta · Espacio seguro
            </div>

            <h1 className="contact-title">Crea el espacio privado de tu organización.</h1>
            <p className="contact-lead">
              Cada cuenta en Órbita opera en un entorno aislado por organización, con control de
              acceso por rol y trazabilidad completa de consentimiento conforme a la Ley N.° 8968.
            </p>

            <div className="login-roles-card">
              <div className="login-roles-header">
                <span className="confirm-volt-dot" aria-hidden="true" />
                <span className="login-roles-label">ESPACIO DEDICADO</span>
              </div>
              <p className="login-roles-text" style={{ marginBottom: 0 }}>
                Tu organización mantiene completamente separados sus <strong>campañas</strong>,{' '}
                <strong>métricas</strong>, <strong>consultas GEO</strong> y{' '}
                <strong>chat de marketing</strong>. Ninguna otra organización puede ver ni cruzar tu
                información.
              </p>
            </div>
          </div>

          {/* Columna derecha con plano posterior Lila Suave */}
          <div className="login-card-frame">
            <div className="login-layer-lilac" aria-hidden="true" />

            <div className="login-card">
              <div className="login-card-header">
                <span className="login-card-eyebrow">ALTA DE ORGANIZACIÓN</span>
                <span className="login-brand-pill">
                  <span className="confirm-volt-dot" aria-hidden="true" />
                  Órbita
                </span>
              </div>

              {registered ? (
                <div role="status" aria-live="polite">
                  <div className="welcome-badge">
                    <CheckCircle2 size={20} color="#06392C" />
                    <span>ESPACIO CREADO · BIENVENIDA</span>
                  </div>
                  <h2 className="confirm-title" style={{ fontSize: '1.9rem' }}>
                    ¡Bienvenido a Órbita! Tu cuenta quedó lista.
                  </h2>
                  <p className="confirm-lead">
                    Qué gusto tenerte aquí. Tu espacio ya está listo para que explores las señales
                    de tu audiencia, sigas a tu competencia y planifiques tu próxima campaña con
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
                </div>
              ) : (
                <>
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
                      <label htmlFor="reg-org" className="form-label">
                        Nombre de la organización *
                      </label>
                      <input
                        id="reg-org"
                        name="organizacion_nombre"
                        type="text"
                        required
                        minLength={2}
                        className="form-input"
                        placeholder="Ej. Estudio Turístico Arenal"
                        value={form.organizacion_nombre}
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

                    <button
                      type="submit"
                      className="btn btn-primary btn-pill contact-submit"
                      disabled={submitting}
                    >
                      {submitting ? 'Creando tu espacio...' : 'Crear cuenta →'}
                    </button>
                  </form>
                </>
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
