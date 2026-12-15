import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Menu,
  X,
  ArrowRight,
  Compass,
  Activity,
  FileText,
  Radar,
  ShieldCheck,
  MessageSquare,
  QrCode,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import MobileQrModal from '../components/MobileQrModal';
import { useAuth } from '../context/AuthContext';
import heroStudioImg from '../assets/hero-studio.png';

const PUBLIC_APP_URL = 'https://orbita-nu-six.vercel.app';

// Un QR en http://localhost no sirve al teléfono: usa el origen actual solo si es HTTPS.
function getMobileQrUrl() {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return window.location.origin;
  }
  return PUBLIC_APP_URL;
}

const FAQS = [
  {
    q: '¿Órbita garantiza que mi marca aparecerá en respuestas de inteligencia artificial?',
    a: 'No. Órbita observa y registra respuestas reales con su fecha, modelo y fuente citada, pero no promete manipular modelos de terceros ni garantizar menciones.',
  },
  {
    q: '¿La inteligencia artificial ejecuta cambios o campañas automáticamente?',
    a: 'No. Cada diagnóstico, recomendación o medida de contingencia se presenta como sugerencia respaldada en evidencia y requiere revisión y aprobación humana.',
  },
  {
    q: '¿Cómo protege Órbita la privacidad y los datos de cada organización?',
    a: 'Cada organización trabaja en un espacio privado aislado con control de acceso por rol, contraseñas cifradas con bcrypt, tokens JWT con expiración y flujo de eliminación/anonimización alineado a la Ley N.° 8968 de Costa Rica.',
  },
  {
    q: '¿Qué diferencia a Órbita de un tablero de métricas tradicional?',
    a: 'Conecta el ciclo completo de campañas (antes, durante y después) con el Observatorio GEO y el Mapa de Ecos, separando siempre el dato observado de la interpretación de la IA.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const mobileQrUrl = getMobileQrUrl();

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(mobileQrUrl, {
      width: 164,
      margin: 1,
      color: {
        dark: '#06392C',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [mobileQrUrl]);

  return (
    <div className="landing-wrapper">
      {/* 1. Header sticky */}
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="Inicio Órbita">
            <BrandLogo />
          </Link>

          <nav className="nav-links" aria-label="Navegación principal">
            <a href="#que-es-orbita">Qué es Órbita</a>
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#por-que-orbita">Por qué Órbita</a>
          </nav>

          <div className="header-actions">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary">
                Ir al panel <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary">
                  Iniciar sesión
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Crear cuenta
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="menu-toggle"
            aria-label="Abrir menú"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
          <a href="#que-es-orbita" onClick={() => setMenuOpen(false)}>
            Qué es Órbita
          </a>
          <a href="#como-funciona" onClick={() => setMenuOpen(false)}>
            Cómo funciona
          </a>
          <a href="#por-que-orbita" onClick={() => setMenuOpen(false)}>
            Por qué Órbita
          </a>
          {user ? (
            <Link to="/dashboard" className="btn btn-primary" onClick={() => setMenuOpen(false)}>
              Ir al panel
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary" onClick={() => setMenuOpen(false)}>
                Iniciar sesión
              </Link>
              <Link to="/register" className="btn btn-primary" onClick={() => setMenuOpen(false)}>
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* 2. Hero con visor editorial en capas */}
        <section id="que-es-orbita" className="hero-section">
          <div className="container hero-grid">
            <div>
              <div className="eyebrow">
                <Compass size={15} />
                Campañas + Observatorio GEO con evidencia
              </div>
              <h1 className="hero-title">
                Planifica, monitorea y decide <span>con evidencia trazable.</span>
              </h1>
              <p className="hero-lead">
                Órbita reúne en un solo espacio privado la investigación previa al lanzamiento,
                el seguimiento de métricas y desviaciones, el Observatorio GEO y el aprendizaje de
                campañas pasadas. Cada señal conduce a su fuente.
              </p>
              <div className="hero-cta">
                {user ? (
                  <Link to="/dashboard" className="btn btn-primary">
                    Abrir mi espacio <ArrowRight size={16} />
                  </Link>
                ) : (
                  <Link to="/register" className="btn btn-primary">
                    Crear cuenta <ArrowRight size={16} />
                  </Link>
                )}
                <a href="#como-funciona" className="btn btn-secondary">
                  Explora cómo funciona
                </a>
              </div>
              <p className="hero-note">
                Separación estricta entre dato observado e interpretación de IA · Revisión humana siempre.
              </p>
            </div>

            <div className="editorial-frame">
              <div className="editorial-layer-back" aria-hidden="true" />
              <div className="editorial-layer-mid" aria-hidden="true" />
              <figure className="editorial-visor">
                <div className="visor-bar">
                  <span>FIG. 01 · ENTORNO DE SEÑALES</span>
                  <span className="visor-corner" aria-hidden="true" />
                </div>
                <img
                  src={heroStudioImg}
                  alt="Estudio creativo con panel de análisis de campañas de marketing"
                />
                <figcaption className="visor-caption">
                  <span>Consulta · Respuesta · Fuente · Decisión</span>
                  <strong>Órbita Studio</strong>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 3. Franja Pensado para */}
        <section className="audience-strip" aria-label="Público objetivo">
          <div className="container audience-inner">
            <span className="audience-label">Pensado para</span>
            <div className="audience-pills">
              <span className="pill">Agencias</span>
              <span className="pill pill-dato">Empresas turísticas</span>
              <span className="pill">Equipos de marketing</span>
              <span className="pill">Pymes</span>
            </div>
          </div>
        </section>

        {/* 3b. Tarjeta QR para abrir en móvil */}
        <section className="section-tight" aria-labelledby="mobile-qr-title">
          <div className="container">
            <div className="mobile-qr-card">
              <div className="mobile-qr-copy">
                <div className="eyebrow">
                  <QrCode size={15} />
                  Móvil
                </div>
                <h2 id="mobile-qr-title" className="mobile-qr-title">
                  Ábrelo en tu móvil
                </h2>
                <p className="mobile-qr-sub">
                  Escanea el código QR para probar Órbita desde tu teléfono.
                </p>
                <a className="mobile-qr-link" href={mobileQrUrl} target="_blank" rel="noopener noreferrer">
                  {mobileQrUrl.replace(/^https?:\/\//, '')}
                </a>
              </div>
              <div className="mobile-qr-code" role="img" aria-label={`Código QR que enlaza a ${mobileQrUrl}`}>
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Código QR para abrir ${mobileQrUrl}`}
                    width={164}
                    height={164}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Problema (3 preguntas) */}
        <section className="section">
          <div className="container">
            <div className="eyebrow">El problema</div>
            <h2 className="section-heading">Tres preguntas que hoy cuestan horas responder</h2>
            <p className="section-sub">
              Cuando los datos viven en hojas sueltas y capturas sin fecha, cada campaña arranca desde cero.
            </p>
            <div className="grid-3">
              <article className="card">
                <div className="card-step">01 · Antes</div>
                <h3 className="card-title">¿Con qué evidencia estamos planeando?</h3>
                <p className="card-text">
                  La investigación de mercado, competencia y presencia en asistentes de IA suele hacerse a mano, sin registrar URLs ni fechas verificables.
                </p>
              </article>
              <article className="card">
                <div className="card-step">02 · Durante</div>
                <h3 className="card-title">¿Cuándo nos desviamos de la meta?</h3>
                <p className="card-text">
                  Sin umbrales claros frente a objetivos numéricos, las caídas de rendimiento se detectan cuando ya no queda margen para corregir.
                </p>
              </article>
              <article className="card">
                <div className="card-step">03 · Después</div>
                <h3 className="card-title">¿Qué aprendimos de la campaña anterior?</h3>
                <p className="card-text">
                  Los informes quedan archivados y las lecciones no se reutilizan en la siguiente decisión ni se consultan con contexto.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 5. Solución (Antes / Durante / Después) */}
        <section id="como-funciona" className="section section-alt">
          <div className="container">
            <div className="eyebrow">Cómo funciona</div>
            <h2 className="section-heading">Un ciclo completo con trazabilidad en cada etapa</h2>
            <p className="section-sub">
              Órbita ordena el trabajo de tu equipo alrededor de evidencia verificable y sugerencias revisables.
            </p>
            <div className="grid-3">
              <article className="card card-antes">
                <div className="card-step">Antes del lanzamiento</div>
                <h3 className="card-title">Investiga demanda, competencia y GEO</h3>
                <p className="card-text">
                  Registra señales públicas con fuente y fecha, perfila tu audiencia y observa cómo los motores de IA describen tu marca frente a competidores.
                </p>
              </article>
              <article className="card card-durante">
                <div className="card-step">Durante el lanzamiento</div>
                <h3 className="card-title">Monitorea metas, desviaciones y alertas</h3>
                <p className="card-text">
                  Compara métricas registradas contra metas KPI, dispara alertas automáticas al superar umbrales y revisa planes de contingencia sugeridos.
                </p>
              </article>
              <article className="card card-despues">
                <div className="card-step">Después del lanzamiento</div>
                <h3 className="card-title">Consulta el historial y genera informes</h3>
                <p className="card-text">
                  Pregunta al chat conversacional sobre tus campañas pasadas —indicando qué datos usó— y consolida aprendizajes e informes descargables.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 6. Beneficios (3 frentes) */}
        <section id="por-que-orbita" className="section">
          <div className="container">
            <div className="eyebrow">Por qué Órbita</div>
            <h2 className="section-heading">Criterio humano respaldado por evidencia</h2>
            <p className="section-sub">
              Diseñado para reducir el ruido y mantener el control en manos de tu equipo.
            </p>
            <div className="grid-3">
              <article className="card card-paper">
                <Radar size={22} color="#06392C" />
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Mapa de Ecos verificable
                </h3>
                <p className="card-text">
                  Conecta cada consulta GEO con la respuesta original, las menciones detectadas y las fuentes citadas (o señala explícitamente cuando no hay fuente).
                </p>
              </article>
              <article className="card card-paper">
                <Activity size={22} color="#06392C" />
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Alertas sin falsos positivos
                </h3>
                <p className="card-text">
                  El cálculo de desviación KPI es determinista; la IA explica el contexto y propone contingencias sin ejecutar cambios sin permiso.
                </p>
              </article>
              <article className="card card-paper">
                <ShieldCheck size={22} color="#151519" />
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Privacidad y roles claros
                </h3>
                <p className="card-text">
                  Aislamiento estricto por organización, permisos por rol (administrador, analista, cliente y auditor) y gobernanza alineada a la Ley N.° 8968.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 7. Escenario ilustrativo turístico */}
        <section className="section section-alt">
          <div className="container">
            <div className="scenario-box">
              <div className="eyebrow">Escenario ilustrativo · Turismo</div>
              <h2 className="section-heading">De una señal observada a una decisión concreta</h2>
              <p className="card-text">
                Ejemplo conceptual de cómo un equipo de marketing turístico utiliza Órbita antes de temporada alta:
              </p>
              <div className="scenario-flow">
                <div className="scenario-node signal">
                  <div className="card-step">
                    1. Señal observada
                  </div>
                  <p className="card-text">
                    En 5 consultas GEO sobre hospedaje sostenible en Costa Rica, dos competidores aparecen citando guías verificadas y tu marca aparece solo en 1 respuesta sin fuente.
                  </p>
                </div>
                <div className="scenario-node">
                  <div className="card-step">2. Oportunidad detectada</div>
                  <p className="card-text">
                    El análisis de audiencia e inteligencia competitiva muestra interés creciente en paquetes familiares con certificaciones ambientales verificables.
                  </p>
                </div>
                <div className="scenario-node dato">
                  <div className="card-step">
                    3. Recomendación revisable
                  </div>
                  <p className="card-text">
                    Publicar una guía transparente con tarifas, certificaciones y preguntas frecuentes; lanzar campaña con meta de clics y alerta de desviación al 15%.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Capacidades */}
        <section className="section">
          <div className="container">
            <div className="eyebrow">Capacidades</div>
            <h2 className="section-heading">Ocho agentes especializados y automatizaciones</h2>
            <p className="section-sub">
              Cada agente deja registro de su ejecución (modelo, estado, latencia y consumo) para auditoría.
            </p>
            <div className="grid-2">
              <article className="card">
                <MessageSquare size={20} color="#06392C" />
                <h3 className="card-title" style={{ marginTop: 10 }}>
                  Chat conversacional con contexto declarado
                </h3>
                <p className="card-text">
                  Consulta campañas, métricas y hallazgos de tu organización; cada respuesta guarda el contexto utilizado y advierte cuando falta información.
                </p>
              </article>
              <article className="card">
                <FileText size={20} color="#06392C" />
                <h3 className="card-title" style={{ marginTop: 10 }}>
                  Informes y workflows automatizados (n8n)
                </h3>
                <p className="card-text">
                  Ejecuciones programadas del Observatorio GEO, monitoreo periódico de campañas activas y flujo trazable de eliminación de datos personales.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 9. Preguntas Frecuentes (bloque oscuro #151519) */}
        <section className="faq-section">
          <div className="container">
            <div className="eyebrow" style={{ color: '#E6FF3A' }}>
              Preguntas frecuentes
            </div>
            <h2 className="section-heading" style={{ color: '#F5F0E6' }}>
              Transparencia sobre lo que Órbita hace y no hace
            </h2>
            <p className="section-sub">
              Cada resultado se respalda en fuentes y fechas; nunca prometemos control sobre respuestas externas.
            </p>
            <div className="faq-list">
              {FAQS.map((item) => (
                <article key={item.q} className="faq-item">
                  <h3 className="faq-q">{item.q}</h3>
                  <p className="faq-a">{item.a}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 10. Cierre CTA */}
        <section className="closing-cta">
          <div className="container">
            <h2 className="section-heading">Convierte señales dispersas en decisiones con evidencia</h2>
            <p className="section-sub">
              Crea tu espacio privado en Órbita o revisa nuestra política de privacidad y términos antes de empezar.
            </p>
            <div className="hero-cta" style={{ justifyContent: 'center' }}>
              <Link to={user ? '/dashboard' : '/contacto'} className="btn btn-primary">
                {user ? 'Ir a mi panel' : 'Hablemos de Órbita'} <ArrowRight size={16} />
              </Link>
              <Link to="/legal" className="btn btn-secondary">
                Privacidad y términos
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <BrandLogo size="sm" />
          <span>© 2026 Órbita · Cada señal conduce a su evidencia.</span>
          <div className="footer-links">
            <a href="#que-es-orbita">Qué es Órbita</a>
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#por-que-orbita">Por qué Órbita</a>
            <Link to="/legal">Privacidad y términos</Link>
            <Link to="/login">Iniciar sesión</Link>
            <button
              type="button"
              className="qr-trigger-desktop"
              onClick={() => setQrOpen(true)}
            >
              <QrCode size={15} />
              Ver en móvil (QR)
            </button>
          </div>
        </div>
      </footer>

      <MobileQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
