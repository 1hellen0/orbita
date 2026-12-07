import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

const ORG_TYPE_LABELS = {
  agencia: 'Agencia',
  'empresa-turistica': 'Empresa turística',
  'equipo-marketing': 'Equipo de marketing',
  otro: 'Otro',
};

const STAGE_OPTIONS = [
  { value: 'por-lanzar', label: 'Por lanzar', tone: 'volt' },
  { value: 'activa', label: 'Activa', tone: 'lilac' },
  { value: 'finalizada', label: 'Finalizada', tone: 'lilac' },
];

function generateReferenceCode() {
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `ORB-2026-${randomPart}`;
}

export default function ContactPage() {
  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    organizacion: '',
    tipo_organizacion: 'empresa-turistica',
    etapa: 'por-lanzar',
    reto: '',
  });
  const [submittedRef, setSubmittedRef] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setSubmittedRef(generateReferenceCode());
  };

  const selectedStageOption =
    STAGE_OPTIONS.find((opt) => opt.value === form.etapa) || STAGE_OPTIONS[0];

  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="Inicio Órbita">
            <BrandLogo />
          </Link>
          <Link to="/" className="btn btn-secondary">
            <ArrowLeft size={16} />
            Volver a la landing
          </Link>
        </div>
      </header>

      {submittedRef ? (
        <main className="base-main editorial-grid-bg">
          <div className="container contact-confirm-shell">
            <div className="editorial-frame contact-confirm-frame">
              <div className="confirm-layer-emerald" aria-hidden="true" />
              <div className="confirm-layer-lilac" aria-hidden="true" />

              <section
                className="confirm-visor-card"
                role="status"
                aria-live="polite"
                aria-labelledby="confirm-heading"
              >
                <div className="confirm-visor-bar">
                  <span className="confirm-visor-status">
                    <span className="confirm-volt-dot" aria-hidden="true" />
                    SOLICITUD REGISTRADA · SEGUIMIENTO
                  </span>
                  <span className="confirm-ref-code">{submittedRef}</span>
                </div>

                <div className="confirm-visor-body">
                  <h1 id="confirm-heading" className="confirm-title">
                    Gracias por compartir tu contexto.
                  </h1>
                  <p className="confirm-lead">
                    El equipo de Órbita revisará la etapa y el reto de tu campaña para preparar un
                    seguimiento concreto y alineado a tus objetivos.
                  </p>

                  <dl className="confirm-summary-grid">
                    <div>
                      <dt>Nombre</dt>
                      <dd>{form.nombre}</dd>
                    </div>
                    <div>
                      <dt>Organización</dt>
                      <dd>{form.organizacion}</dd>
                    </div>
                    <div>
                      <dt>Tipo</dt>
                      <dd>{ORG_TYPE_LABELS[form.tipo_organizacion]}</dd>
                    </div>
                    <div>
                      <dt>Etapa</dt>
                      <dd>
                        <span
                          className={`confirm-stage-badge confirm-stage-${selectedStageOption.tone}`}
                        >
                          {selectedStageOption.label}
                        </span>
                      </dd>
                    </div>
                    <div className="confirm-summary-full">
                      <dt>Correo</dt>
                      <dd>{form.correo}</dd>
                    </div>
                  </dl>

                  <div className="hero-cta confirm-actions">
                    <Link to="/" className="btn btn-primary">
                      <ArrowLeft size={16} />
                      Volver a la landing
                    </Link>
                    <Link to="/register" className="btn btn-secondary">
                      Crear cuenta en Órbita <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </main>
      ) : (
        <main className="base-main">
          <div className="container contact-grid">
            {/* Columna izquierda (5/12) */}
            <div className="contact-intro">
              <div className="eyebrow">CONVERSEMOS SOBRE TU PRÓXIMA CAMPAÑA</div>
              <h1 className="contact-title">Toda campaña empieza con una pregunta.</h1>
              <p className="contact-lead">
                Cuéntanos en qué etapa está tu equipo y qué señal o decisión quieres respaldar con
                evidencia. Revisamos cada solicitud con criterio humano para mostrarte cómo encaja
                Órbita en tu flujo actual.
              </p>
              <div className="contact-notes">
                <div className="contact-note-item">
                  <span className="card-step">01 · Diagnóstico claro</span>
                  <p className="card-text">
                    Identificamos qué necesitas observar antes, durante o después del lanzamiento sin
                    promesas infladas.
                  </p>
                </div>
                <div className="contact-note-item">
                  <span className="card-step">02 · Privacidad garantizada</span>
                  <p className="card-text">
                    La información compartida se utiliza únicamente para coordinar tu demostración y
                    bajo principios de la Ley N.° 8968.
                  </p>
                </div>
              </div>
            </div>

            {/* Columna derecha (7/12) */}
            <div className="contact-panel">
              <form className="contact-form" onSubmit={handleSubmit}>
                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="contact-nombre" className="form-label">
                      Nombre completo *
                    </label>
                    <input
                      id="contact-nombre"
                      name="nombre"
                      type="text"
                      required
                      className="form-input"
                      placeholder="Ej. Laura Méndez"
                      value={form.nombre}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="contact-correo" className="form-label">
                      Correo electrónico *
                    </label>
                    <input
                      id="contact-correo"
                      name="correo"
                      type="email"
                      required
                      className="form-input"
                      placeholder="laura@organizacion.com"
                      value={form.correo}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="contact-organizacion" className="form-label">
                      Organización *
                    </label>
                    <input
                      id="contact-organizacion"
                      name="organizacion"
                      type="text"
                      required
                      className="form-input"
                      placeholder="Ej. EcoLodges Costa Rica"
                      value={form.organizacion}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="contact-tipo" className="form-label">
                      Tipo de organización
                    </label>
                    <select
                      id="contact-tipo"
                      name="tipo_organizacion"
                      className="form-input"
                      value={form.tipo_organizacion}
                      onChange={handleChange}
                    >
                      <option value="agencia">Agencia</option>
                      <option value="empresa-turistica">Empresa turística</option>
                      <option value="equipo-marketing">Equipo de marketing</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                </div>

                <fieldset className="form-fieldset">
                  <legend className="form-label">Etapa de la campaña</legend>
                  <div className="stage-pills">
                    {STAGE_OPTIONS.map((option) => {
                      const isSelected = form.etapa === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`stage-pill ${
                            isSelected ? `stage-pill-active-${option.tone}` : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name="etapa"
                            value={option.value}
                            checked={isSelected}
                            onChange={handleChange}
                            className="sr-only"
                          />
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="form-field">
                  <label htmlFor="contact-reto" className="form-label">
                    ¿Cuál es el reto o pregunta que quieres resolver? *
                  </label>
                  <textarea
                    id="contact-reto"
                    name="reto"
                    rows={4}
                    required
                    className="form-input form-textarea"
                    placeholder="Cuéntanos brevemente tu objetivo, canales o qué te gustaría observar en el Observatorio GEO..."
                    value={form.reto}
                    onChange={handleChange}
                  />
                </div>

                <button type="submit" className="btn btn-primary contact-submit">
                  Enviar consulta <ArrowRight size={16} />
                </button>
              </form>
            </div>
          </div>
        </main>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link to="/" aria-label="Volver a inicio Órbita">
            <BrandLogo size="sm" />
          </Link>
          <span>© 2026 Órbita · Cada señal conduce a su evidencia.</span>
          <div className="footer-links">
            <Link to="/">Volver a la landing</Link>
            <Link to="/legal">Privacidad y términos</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
