import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Trash2, LogOut } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function ProfilePrivacyPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [motivo, setMotivo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleDeletionSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      await api.requestDeletion({
        password,
        motivo: motivo.trim() || undefined,
      });
      setSuccessMsg(
        'Solicitud de eliminación/anonimización procesada. Cerrando tu sesión por seguridad...'
      );
      setTimeout(() => {
        logout();
        navigate('/login', { replace: true });
      }, 1500);
    } catch (err) {
      setError(
        err.message ||
          'No se pudo procesar la solicitud. Verifica tu contraseña actual e inténtalo de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/dashboard">
            <BrandLogo />
          </Link>
          <div className="header-actions" style={{ display: 'flex' }}>
            <Link to="/dashboard" className="btn btn-secondary">
              <ArrowLeft size={16} />
              Volver al panel
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut size={16} />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="base-main editorial-grid-bg">
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="eyebrow">
            <ShieldCheck size={15} />
            PERFIL Y PRIVACIDAD · LEY N.° 8968
          </div>
          <h1 className="contact-title">Tu cuenta y control de datos</h1>
          <p className="contact-lead">
            Revisa tu rol activo, tu organización y ejerce tus derechos de privacidad y eliminación
            de datos personales.
          </p>

          <section className="card" style={{ marginBottom: 24, background: '#EFE9DC' }}>
            <h2 className="section-heading" style={{ fontSize: '1.5rem', marginBottom: 16 }}>
              Información de la sesión
            </h2>
            <dl className="confirm-summary-grid">
              <div>
                <dt>Nombre</dt>
                <dd>{user?.nombre || '—'}</dd>
              </div>
              <div>
                <dt>Correo electrónico</dt>
                <dd>{user?.correo || '—'}</dd>
              </div>
              <div>
                <dt>Rol activo</dt>
                <dd>
                  <span className="confirm-stage-badge confirm-stage-volt">
                    {user?.rol || 'sin rol'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Organización</dt>
                <dd>{user?.organizacion_nombre || user?.organizacion_id || 'Espacio personal'}</dd>
              </div>
              <div className="confirm-summary-full">
                <dt>Consentimiento legal</dt>
                <dd>
                  Términos y Política de Privacidad aceptados ·{' '}
                  <Link to="/legal" className="inline-link">
                    Consultar documentos legales
                  </Link>
                </dd>
              </div>
            </dl>
          </section>

          <section className="card danger-zone-card">
            <div className="eyebrow" style={{ color: '#BA1A1A' }}>
              <Trash2 size={15} />
              ZONA DE PRIVACIDAD · ELIMINACIÓN / ANONIMIZACIÓN
            </div>
            <h2 className="section-heading" style={{ fontSize: '1.5rem' }}>
              Solicitar eliminación o anonimización de cuenta
            </h2>
            <p className="card-text" style={{ marginBottom: 18 }}>
              Conforme a la Ley N.° 8968 de Costa Rica, puedes solicitar la eliminación o
              anonimización de tus datos personales. Al confirmar, tu sesión se cerrará
              automáticamente.
            </p>

            {error && (
              <div className="form-alert form-alert-error" role="alert">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="form-alert form-alert-success" role="status">
                {successMsg}
              </div>
            )}

            <form className="contact-form" onSubmit={handleDeletionSubmit}>
              <div className="form-field">
                <label htmlFor="del-password" className="form-label">
                  Confirma tu contraseña actual *
                </label>
                <input
                  id="del-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="form-input"
                  placeholder="Ingresa tu contraseña actual"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="del-motivo" className="form-label">
                  Motivo (opcional)
                </label>
                <textarea
                  id="del-motivo"
                  rows={3}
                  className="form-input form-textarea"
                  placeholder="Puedes indicar el motivo de tu solicitud..."
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-danger" disabled={submitting}>
                <Trash2 size={16} />
                {submitting
                  ? 'Procesando solicitud...'
                  : 'Confirmar solicitud de eliminación / anonimización'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
