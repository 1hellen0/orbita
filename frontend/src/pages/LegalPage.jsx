import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, FileText, WifiOff } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { api } from '../services/api';

const FALLBACK_LEGAL = {
  version: 'v1.0 (respaldo local)',
  marco_referencia:
    'Ley N.° 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales (Costa Rica) y su Reglamento Decreto Ejecutivo N.° 37554-JP.',
  politica_privacidad: {
    titulo: 'Política de Privacidad de Órbita',
    resumen:
      'Órbita recopila únicamente los datos necesarios para gestionar cuentas, organizaciones, campañas y análisis con evidencia.',
    datos_recopilados: [
      'Nombre, correo electrónico y contraseña almacenada exclusivamente como hash bcrypt.',
      'Datos de campañas, métricas, consultas y mensajes registrados por el equipo dentro de su espacio privado.',
      'Registros de aceptación de documentos legales y eventos de auditoría saneados (sin contraseñas, tokens ni mensajes completos).',
    ],
    terceros_y_ia:
      'Las consultas enviadas a proveedores de IA o APIs externas minimizan datos personales y nunca incluyen credenciales.',
    derechos:
      'Las personas usuarias pueden ejercer sus derechos de acceso, rectificación, eliminación y anonimización desde su perfil.',
  },
  terminos_condiciones: {
    titulo: 'Términos y Condiciones de Uso de Órbita',
    resumen:
      'Órbita es una herramienta de apoyo para planificar, monitorear y analizar campañas con evidencia y observabilidad GEO.',
    limites_ia: [
      'Las respuestas y recomendaciones generadas por IA son sugerencias revisables por personas y no constituyen verdades absolutas.',
      'Órbita separa la respuesta original observada de su interpretación y no garantiza menciones ni posicionamiento en modelos de terceros.',
    ],
    responsabilidades:
      'Cada organización es responsable de la veracidad de los datos que ingresa y de evitar cargar datos personales innecesarios en campos de texto libre.',
  },
};

export default function LegalPage() {
  const [legal, setLegal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLegal() {
      try {
        const data = await api.getLegal();
        if (active && data) {
          setLegal(data);
          setOfflineFallback(false);
        }
      } catch (_err) {
        if (active) {
          setLegal(FALLBACK_LEGAL);
          setOfflineFallback(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLegal();
    return () => {
      active = false;
    };
  }, []);

  const doc = legal || FALLBACK_LEGAL;
  const privacy = doc.politica_privacidad || FALLBACK_LEGAL.politica_privacidad;
  const terms = doc.terminos_condiciones || FALLBACK_LEGAL.terminos_condiciones;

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

      <main className="base-main">
        <div className="container" style={{ maxWidth: 860 }}>
          <div className="eyebrow">MARCO LEGAL Y GOBERNANZA · LEY N.° 8968</div>
          <h1 className="contact-title">Política de Privacidad y Términos de Uso</h1>
          <p className="contact-lead">
            {doc.marco_referencia ||
              'Transparencia sobre cómo Órbita trata tus datos personales, protege cada organización y delimita el alcance de la inteligencia artificial.'}
          </p>

          {offlineFallback && (
            <div className="form-alert form-alert-warn" role="status">
              <WifiOff size={16} />
              <span>
                Mostrando versión de respaldo local porque el servidor backend no respondió en este
                momento.
              </span>
            </div>
          )}

          {loading ? (
            <p className="hero-note">Cargando documentos legales desde Órbita...</p>
          ) : (
            <div className="legal-stack">
              <section className="card" style={{ background: '#EFE9DC' }}>
                <div className="eyebrow">
                  <ShieldCheck size={15} />
                  Política de Privacidad
                </div>
                <h2 className="section-heading" style={{ fontSize: '1.65rem' }}>
                  {privacy.titulo || 'Política de Privacidad (Ley N.° 8968)'}
                </h2>
                {privacy.resumen && (
                  <p className="card-text" style={{ marginBottom: 14 }}>
                    {privacy.resumen}
                  </p>
                )}
                {Array.isArray(privacy.datos_recopilados) &&
                  privacy.datos_recopilados.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <div className="card-step">Datos recopilados</div>
                      <ul className="legal-list">
                        {privacy.datos_recopilados.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                {privacy.terceros_y_ia && (
                  <div style={{ marginBottom: 14 }}>
                    <div className="card-step">Terceros e inteligencia artificial</div>
                    <p className="card-text">{privacy.terceros_y_ia}</p>
                  </div>
                )}
                {privacy.derechos && (
                  <div>
                    <div className="card-step">Derechos de las personas usuarias</div>
                    <p className="card-text">{privacy.derechos}</p>
                  </div>
                )}
              </section>

              <section className="card">
                <div className="eyebrow">
                  <FileText size={15} />
                  Términos y Condiciones
                </div>
                <h2 className="section-heading" style={{ fontSize: '1.65rem' }}>
                  {terms.titulo || 'Términos y Condiciones de Uso'}
                </h2>
                {terms.resumen && (
                  <p className="card-text" style={{ marginBottom: 14 }}>
                    {terms.resumen}
                  </p>
                )}
                {Array.isArray(terms.limites_ia) && terms.limites_ia.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div className="card-step">Límites de la inteligencia artificial</div>
                    <ul className="legal-list">
                      {terms.limites_ia.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {terms.responsabilidades && (
                  <div>
                    <div className="card-step">Responsabilidades de la organización</div>
                    <p className="card-text">{terms.responsabilidades}</p>
                  </div>
                )}
              </section>

              {doc.version && (
                <p className="hero-note">Versión de referencia legal: {doc.version}</p>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link to="/">
            <BrandLogo size="sm" />
          </Link>
          <div className="footer-links">
            <Link to="/login">Iniciar sesión</Link>
            <Link to="/register">Crear cuenta</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
