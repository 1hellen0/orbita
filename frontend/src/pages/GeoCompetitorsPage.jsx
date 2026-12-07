import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Plus,
  Radar,
  Sparkles,
  Lock,
  ExternalLink,
  Play,
  Layers,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { brandsApi, competitorsApi, geoApi, agentsApi } from '../services/api';

function formatDate(dateStr) {
  if (!dateStr) return 'Sin fecha';
  try {
    return new Date(dateStr).toLocaleDateString('es-CR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch (_e) {
    return dateStr;
  }
}

function EchoMapSvg({ echoMap, selectedNodeId, onSelectNode }) {
  const nodes = echoMap?.nodes || [];
  const edges = echoMap?.edges || [];

  const positioned = useMemo(() => {
    const cx = 320;
    const cy = 200;
    const ringRadius = {
      consulta: 62,
      respuesta: 112,
      mencion: 152,
      marca: 152,
      competidor: 152,
      fuente: 182,
    };

    const groups = {};
    nodes.forEach((n) => {
      const t = n.tipo || n.type || 'consulta';
      if (!groups[t]) groups[t] = [];
      groups[t].push(n);
    });

    const coords = {};
    Object.entries(groups).forEach(([tipo, list]) => {
      const r = ringRadius[tipo] || 135;
      list.forEach((node, idx) => {
        const angle = (idx / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2;
        coords[node.id] = {
          ...node,
          x: Math.round(cx + r * Math.cos(angle)),
          y: Math.round(cy + r * Math.sin(angle)),
        };
      });
    });

    return coords;
  }, [nodes]);

  if (nodes.length === 0) {
    return (
      <div className="history-empty-box">
        <p className="card-text">
          Aún no hay nodos ni relaciones en el Mapa de Ecos. Crea una consulta GEO y ejecuta el
          Observador GEO (Agente 4) para construir el grafo con evidencia.
        </p>
      </div>
    );
  }

  const getNodeColor = (tipo) => {
    if (tipo === 'consulta') return '#E6FF3A';
    if (tipo === 'respuesta') return '#CD9BFF';
    if (tipo === 'fuente') return '#151519';
    return '#06392C';
  };

  return (
    <div className="echo-svg-wrap">
      <svg
        viewBox="0 0 640 400"
        className="echo-svg"
        role="img"
        aria-label="Mapa de Ecos orbital interactivo"
      >
        {/* Anillos orbitales */}
        <circle cx="320" cy="200" r="62" fill="none" stroke="#C8C5CB" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="112" fill="none" stroke="#C8C5CB" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="152" fill="none" stroke="#C8C5CB" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="182" fill="none" stroke="#C8C5CB" strokeDasharray="2 4" />

        {/* Aristas */}
        {edges.map((edge, idx) => {
          const from = positioned[edge.source || edge.from];
          const to = positioned[edge.target || edge.to];
          if (!from || !to) return null;
          return (
            <line
              key={edge.id || idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#06392C"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          );
        })}

        {/* Nodos */}
        {Object.values(positioned).map((node) => {
          const tipo = node.tipo || node.type || 'consulta';
          const isSelected = selectedNodeId === node.id;
          const fill = getNodeColor(tipo);
          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node)}
              style={{ cursor: 'pointer' }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={isSelected ? 14 : 10}
                fill={fill}
                stroke={isSelected ? '#E6FF3A' : '#151519'}
                strokeWidth={isSelected ? 3 : 1.5}
              />
              <text
                x={node.x}
                y={node.y + 22}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="Red Hat Mono, monospace"
                fill="#151519"
              >
                {(node.label || node.etiqueta || tipo).slice(0, 14)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function GeoCompetitorsPage() {
  const { user } = useAuth();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [brands, setBrands] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [queries, setQueries] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [echoMap, setEchoMap] = useState({ nodes: [], edges: [], summary: {} });

  const [tab, setTab] = useState('hallazgos'); // 'hallazgos' | 'sin_cambios'
  const [selectedNode, setSelectedNode] = useState(null);

  // Mini-forms state
  const [newBrand, setNewBrand] = useState('');
  const [newCompetitor, setNewCompetitor] = useState('');
  const [newQueryText, setNewQueryText] = useState('');
  const [newQueryFreq, setNewQueryFreq] = useState('semanal');
  const [intelPrompt, setIntelPrompt] = useState('');
  const [intelResult, setIntelResult] = useState(null);
  const [busyAction, setBusyAction] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, cRes, qRes, eRes, mapRes] = await Promise.allSettled([
        brandsApi.list(),
        competitorsApi.list(),
        geoApi.listQueries(),
        geoApi.listExecutions(),
        geoApi.getEchoMap(),
      ]);

      setBrands(
        bRes.status === 'fulfilled'
          ? Array.isArray(bRes.value)
            ? bRes.value
            : bRes.value?.marcas || bRes.value?.items || []
          : []
      );
      setCompetitors(
        cRes.status === 'fulfilled'
          ? Array.isArray(cRes.value)
            ? cRes.value
            : cRes.value?.competidores || cRes.value?.items || []
          : []
      );
      setQueries(
        qRes.status === 'fulfilled'
          ? Array.isArray(qRes.value)
            ? qRes.value
            : qRes.value?.consultas || qRes.value?.items || []
          : []
      );
      setExecutions(
        eRes.status === 'fulfilled'
          ? Array.isArray(eRes.value)
            ? eRes.value
            : eRes.value?.ejecuciones || eRes.value?.items || []
          : []
      );
      if (mapRes.status === 'fulfilled' && mapRes.value) {
        setEchoMap(mapRes.value);
      }
    } catch (err) {
      setError(err.message || 'No se pudo cargar Competencia y Observatorio GEO.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddBrand = async (e) => {
    e.preventDefault();
    if (!canWrite || !newBrand.trim()) return;
    setBusyAction('brand');
    setError('');
    setNotice('');
    try {
      await brandsApi.create({ nombre: newBrand.trim() });
      setNewBrand('');
      setNotice('Marca agregada correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo agregar la marca.');
    } finally {
      setBusyAction('');
    }
  };

  const handleAddCompetitor = async (e) => {
    e.preventDefault();
    if (!canWrite || !newCompetitor.trim()) return;
    setBusyAction('competitor');
    setError('');
    setNotice('');
    try {
      await competitorsApi.create({ nombre: newCompetitor.trim() });
      setNewCompetitor('');
      setNotice('Competidor agregado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo agregar el competidor.');
    } finally {
      setBusyAction('');
    }
  };

  const handleCreateQuery = async (e) => {
    e.preventDefault();
    if (!canWrite || !newQueryText.trim()) return;
    setBusyAction('query');
    setError('');
    setNotice('');
    try {
      await geoApi.createQuery({
        texto_consulta: newQueryText.trim(),
        frecuencia: newQueryFreq,
      });
      setNewQueryText('');
      setNotice('Consulta GEO registrada correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo crear la consulta GEO.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRunCompetitiveIntel = async (e) => {
    e.preventDefault();
    if (!canWrite || !intelPrompt.trim()) return;
    setBusyAction('intel');
    setError('');
    setNotice('');
    setIntelResult(null);
    try {
      const res = await agentsApi.runAgent('competitive-intel', {
        consulta: intelPrompt.trim(),
      });
      const out = res?.resultado || res;
      setIntelResult(
        out?.resumen || (typeof out === 'string' ? out : JSON.stringify(out, null, 2))
      );
    } catch (err) {
      setError(
        err.message || 'No se pudo ejecutar Inteligencia Competitiva (verifica claves de IA/Tavily).'
      );
    } finally {
      setBusyAction('');
    }
  };

  const handleRunGeoObserver = async (consultaId) => {
    if (!canWrite) return;
    setBusyAction(`geo-${consultaId}`);
    setError('');
    setNotice('');
    try {
      await agentsApi.runAgent('geo-observer', { consulta_id: consultaId });
      setNotice('Observador GEO (Agente 4) ejecutado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Error al ejecutar Observador GEO (Agente 4).');
    } finally {
      setBusyAction('');
    }
  };

  const handleRunMentionsEvidence = async (respuestaId) => {
    if (!canWrite || !respuestaId) return;
    setBusyAction(`mentions-${respuestaId}`);
    setError('');
    setNotice('');
    try {
      await agentsApi.runAgent('mentions-evidence', { respuesta_id: respuestaId });
      setNotice('Menciones y Evidencia (Agente 5) ejecutado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Error al ejecutar Menciones y Evidencia (Agente 5).');
    } finally {
      setBusyAction('');
    }
  };

  const withFindings = executions.filter(
    (ex) => Boolean(ex.respuesta_texto || ex.respuesta || ex.menciones?.length)
  );
  const withoutChanges = executions.filter(
    (ex) => !ex.respuesta_texto && !ex.respuesta && !(ex.menciones && ex.menciones.length)
  );
  const visibleExecutions = tab === 'hallazgos' ? withFindings : withoutChanges;

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* Cabecera */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName}</div>
            <h1 className="dash-title">Competencia y Observatorio GEO</h1>
            <p className="dash-subtitle">
              Observa cómo responden los modelos de IA sobre tu marca y tus competidores, separando
              siempre el dato observado de la interpretación.
            </p>
          </div>
          <div className="dash-header-actions">
            {!canWrite && (
              <span className="readonly-badge">
                <Lock size={14} /> Modo solo lectura ({user?.rol})
              </span>
            )}
            <Link to="/chat" className="btn btn-primary btn-pill">
              Investigar en el chat <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="form-alert form-alert-success" role="status">
            {notice}
          </div>
        )}

        {/* SECCIÓN A — Seguimiento de Competencia y Marcas (5 cols / 7 cols) */}
        <section className="geo-grid-a">
          {/* Panel izquierdo (#EFE9DC) */}
          <div className="card" style={{ background: '#EFE9DC', display: 'grid', gap: 20 }}>
            <div>
              <div className="card-step">Marcas propias ({brands.length})</div>
              {brands.length === 0 ? (
                <p className="card-text" style={{ fontSize: '0.86rem' }}>
                  Aún no hay marcas registradas.
                </p>
              ) : (
                <div className="audience-pills">
                  {brands.map((b) => (
                    <span key={b.id} className="pill pill-dato">
                      {b.nombre}
                    </span>
                  ))}
                </div>
              )}
              {canWrite && (
                <form className="geo-inline-form" onSubmit={handleAddBrand}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nueva marca..."
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyAction === 'brand'}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              )}
            </div>

            <div>
              <div className="card-step">Competidores observados ({competitors.length})</div>
              {competitors.length === 0 ? (
                <p className="card-text" style={{ fontSize: '0.86rem' }}>
                  Aún no hay competidores registrados.
                </p>
              ) : (
                <div className="audience-pills">
                  {competitors.map((c) => (
                    <span key={c.id} className="pill">
                      {c.nombre}
                    </span>
                  ))}
                </div>
              )}
              {canWrite && (
                <form className="geo-inline-form" onSubmit={handleAddCompetitor}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nuevo competidor..."
                    value={newCompetitor}
                    onChange={(e) => setNewCompetitor(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyAction === 'competitor'}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              )}
            </div>

            {canWrite && (
              <>
                <form className="geo-subform" onSubmit={handleCreateQuery}>
                  <div className="card-step">Configurar consulta GEO</div>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="Ej. Mejores ecolodges sostenibles en Costa Rica"
                    value={newQueryText}
                    onChange={(e) => setNewQueryText(e.target.value)}
                  />
                  <div className="geo-inline-form">
                    <select
                      className="form-input"
                      value={newQueryFreq}
                      onChange={(e) => setNewQueryFreq(e.target.value)}
                    >
                      <option value="bajo_demanda">Bajo demanda</option>
                      <option value="diaria">Diaria</option>
                      <option value="semanal">Semanal</option>
                      <option value="mensual">Mensual</option>
                    </select>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={busyAction === 'query'}
                    >
                      Guardar
                    </button>
                  </div>
                </form>

                <form className="geo-subform" onSubmit={handleRunCompetitiveIntel}>
                  <div className="card-step">Agente 3 · Inteligencia Competitiva</div>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="Consulta sobre competidores..."
                    value={intelPrompt}
                    onChange={(e) => setIntelPrompt(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-lilac btn-pill"
                    disabled={busyAction === 'intel'}
                  >
                    <Sparkles size={15} />
                    {busyAction === 'intel' ? 'Analizando...' : 'Ejecutar Agente 3'}
                  </button>
                </form>

                {intelResult && (
                  <div className="history-ai-box">
                    <div className="login-roles-label" style={{ marginBottom: 6 }}>
                      RESULTADO AGENTE 3 (SUJETO A REVISIÓN)
                    </div>
                    <p className="login-roles-text" style={{ whiteSpace: 'pre-line', marginBottom: 0 }}>
                      {intelResult}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Panel derecho: Ejecuciones con Tabs */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="geo-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'hallazgos'}
                className={`chat-mode-btn ${tab === 'hallazgos' ? 'active' : ''}`}
                onClick={() => setTab('hallazgos')}
              >
                Con hallazgos ({withFindings.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'sin_cambios'}
                className={`chat-mode-btn ${tab === 'sin_cambios' ? 'active' : ''}`}
                onClick={() => setTab('sin_cambios')}
              >
                Sin cambios nuevos ({withoutChanges.length})
              </button>
            </div>

            {loading ? (
              <p className="hero-note">Cargando ejecuciones GEO...</p>
            ) : visibleExecutions.length === 0 ? (
              <div className="history-empty-box">
                <p className="card-text">
                  No hay ejecuciones en esta pestaña todavía. Ejecuta una consulta GEO para
                  registrar hallazgos con fuente y fecha.
                </p>
              </div>
            ) : (
              <div className="geo-exec-list">
                {visibleExecutions.map((ex) => {
                  const urls = ex.fuentes || ex.urls || [];
                  const responseId = ex.respuesta_id || ex.id;
                  return (
                    <article key={ex.id} className="geo-exec-card">
                      <div className="dash-camp-top">
                        <span className="status-pill status-pill-lilac">
                          {ex.modelo || 'Modelo IA'}
                        </span>
                        <span className="dash-camp-date">
                          {formatDate(ex.ejecutado_en || ex.creado_en)}
                        </span>
                      </div>
                      <h3 className="card-title" style={{ fontSize: '1.05rem', marginTop: 6 }}>
                        {ex.texto_consulta || ex.consulta || 'Ejecución GEO'}
                      </h3>
                      <div className="geo-observed-box">
                        <div className="card-step">Dato / Respuesta observada</div>
                        <p className="card-text">
                          {ex.respuesta_texto || ex.respuesta || 'Sin texto de respuesta registrado.'}
                        </p>
                      </div>
                      <div className="geo-sources-row">
                        {Array.isArray(urls) && urls.length > 0 ? (
                          urls.map((u, i) => (
                            <a
                              key={i}
                              href={typeof u === 'string' ? u : u.url}
                              target="_blank"
                              rel="noreferrer"
                              className="pill"
                            >
                              <ExternalLink size={12} style={{ marginRight: 4 }} />
                              {typeof u === 'string' ? u : u.dominio || u.url}
                            </a>
                          ))
                        ) : (
                          <span className="pill">sin_fuente</span>
                        )}
                      </div>
                      {canWrite && responseId && (
                        <div style={{ marginTop: 10 }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            disabled={busyAction === `mentions-${responseId}`}
                            onClick={() => handleRunMentionsEvidence(responseId)}
                          >
                            <Layers size={14} />
                            {busyAction === `mentions-${responseId}`
                              ? 'Extrayendo...'
                              : 'Analizar menciones (Agente 5)'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECCIÓN B — Observatorio GEO y Mapa de Ecos */}
        <section className="dash-section" style={{ marginTop: 36 }}>
          <div className="eyebrow">
            <Radar size={15} />
            OBSERVATORIO GEO · MAPA DE ECOS
          </div>
          <h2 className="section-heading">Consultas programadas y Mapa de Ecos</h2>

          <div className="geo-grid-b">
            {/* Lista de consultas GEO */}
            <div className="card">
              <div className="card-step">Consultas GEO ({queries.length})</div>
              {queries.length === 0 ? (
                <p className="card-text">
                  Aún no hay consultas GEO registradas. Crea una en el panel superior.
                </p>
              ) : (
                <div className="geo-query-list">
                  {queries.map((q) => (
                    <div key={q.id} className="geo-query-item">
                      <div>
                        <strong>{q.texto_consulta || q.prompt}</strong>
                        <div className="hero-note">Frecuencia: {q.frecuencia || 'bajo_demanda'}</div>
                      </div>
                      {canWrite && (
                        <button
                          type="button"
                          className="btn btn-primary btn-pill"
                          style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                          disabled={busyAction === `geo-${q.id}`}
                          onClick={() => handleRunGeoObserver(q.id)}
                        >
                          <Play size={13} />
                          {busyAction === `geo-${q.id}` ? 'Ejecutando...' : 'Observar (Agente 4)'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mapa de Ecos SVG interactivo */}
            <div className="card">
              <div className="card-step">
                Mapa de Ecos interactivo ({echoMap?.nodes?.length || 0} nodos ·{' '}
                {echoMap?.edges?.length || 0} conexiones)
              </div>
              <EchoMapSvg
                echoMap={echoMap}
                selectedNodeId={selectedNode?.id}
                onSelectNode={(node) => setSelectedNode(node)}
              />
              {selectedNode && (
                <div className="echo-node-detail">
                  <div className="card-step">
                    Evidencia del nodo seleccionado ({selectedNode.tipo || selectedNode.type})
                  </div>
                  <strong>{selectedNode.label || selectedNode.etiqueta || selectedNode.id}</strong>
                  {selectedNode.url && (
                    <p className="hero-note">Fuente: {selectedNode.url}</p>
                  )}
                  {selectedNode.resumen && (
                    <p className="card-text" style={{ marginTop: 4 }}>
                      {selectedNode.resumen}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
