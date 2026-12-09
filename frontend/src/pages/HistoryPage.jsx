import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  BarChart3,
  MessageSquare,
  FileText,
  Sparkles,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, conversationsApi, reportsApi, agentsApi } from '../services/api';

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

function MetricsBarChart({ metrics }) {
  if (!metrics || metrics.length === 0) {
    return (
      <div className="history-empty-box">
        <p className="card-text" style={{ marginBottom: 12 }}>
          Esta campaña aún no tiene métricas registradas para graficar.
        </p>
        <Link to="/campanas" className="btn btn-secondary">
          Registrar métricas en Campañas
        </Link>
      </div>
    );
  }

  const slice = metrics.slice(-8);
  const numericValues = slice.map((m) => Math.max(0, Number(m.valor) || 0));
  const maxVal = Math.max(...numericValues, 1);

  return (
    <div className="history-chart-wrap">
      <svg
        viewBox={`0 0 ${Math.max(slice.length * 76, 300)} 180`}
        className="history-svg-chart"
        role="img"
        aria-label="Gráfica de métricas registradas de la campaña"
      >
        {slice.map((metric, idx) => {
          const val = numericValues[idx];
          const barHeight = Math.max(10, Math.round((val / maxVal) * 115));
          const x = idx * 76 + 18;
          const y = 135 - barHeight;
          const isLast = idx === slice.length - 1;
          const fill = isLast ? '#E6FF3A' : idx % 2 === 0 ? '#06392C' : '#CD9BFF';
          const label = (metric.nombre_metrica || `M${idx + 1}`).slice(0, 10);

          return (
            <g key={metric.id || idx}>
              <rect
                x={x}
                y={y}
                width={42}
                height={barHeight}
                rx={6}
                fill={fill}
                stroke="#151519"
                strokeWidth="1.5"
              />
              <text
                x={x + 21}
                y={y - 6}
                textAnchor="middle"
                fontSize="11"
                fontFamily="Red Hat Mono, monospace"
                fill="#151519"
                fontWeight="600"
              >
                {val}
              </text>
              <text
                x={x + 21}
                y={156}
                textAnchor="middle"
                fontSize="10"
                fontFamily="Red Hat Mono, monospace"
                fill="#47464B"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function HistoryPage() {
  const { user } = useAuth();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [campaigns, setCampaigns] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [reports, setReports] = useState([]);

  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('todas');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [typeFilter, setTypeFilter] = useState('todos');

  const [selectedKey, setSelectedKey] = useState(null);
  const [selectedMetrics, setSelectedMetrics] = useState([]);
  const [loadingMetrics, setLoadingMetrics] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      setError('');
      try {
        const [campRes, convRes, repRes] = await Promise.allSettled([
          campaignsApi.list(),
          conversationsApi.list(),
          reportsApi.list(),
        ]);

        if (!active) return;

        const campList =
          campRes.status === 'fulfilled'
            ? Array.isArray(campRes.value)
              ? campRes.value
              : campRes.value?.campanas || campRes.value?.items || []
            : [];
        const convList =
          convRes.status === 'fulfilled'
            ? Array.isArray(convRes.value)
              ? convRes.value
              : convRes.value?.conversaciones || convRes.value?.items || []
            : [];
        const repList =
          repRes.status === 'fulfilled'
            ? Array.isArray(repRes.value)
              ? repRes.value
              : repRes.value?.informes || repRes.value?.items || []
            : [];

        setCampaigns(campList);
        setConversations(convList);
        setReports(repList);
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar el historial.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const unifiedItems = useMemo(() => {
    const campItems = campaigns.map((c) => ({
      key: `campana-${c.id}`,
      id: c.id,
      tipo: 'campana',
      campana_id: c.id,
      titulo: c.nombre,
      estado: c.estado || 'borrador',
      fecha: c.fecha_inicio || c.creado_en,
      periodo: c.fecha_fin
        ? `${formatDate(c.fecha_inicio)} — ${formatDate(c.fecha_fin)}`
        : formatDate(c.fecha_inicio || c.creado_en),
      resumen: c.objetivo || c.descripcion || '',
      fuentes: [],
      raw: c,
    }));

    const convItems = conversations.map((cv) => ({
      key: `conversacion-${cv.id}`,
      id: cv.id,
      tipo: 'conversacion',
      campana_id: cv.campana_id || null,
      titulo: cv.titulo || 'Conversación de marketing',
      estado: 'activa',
      fecha: cv.actualizado_en || cv.creado_en,
      periodo: formatDate(cv.actualizado_en || cv.creado_en),
      resumen: cv.resumen || '',
      fuentes: Array.isArray(cv.contexto_utilizado)
        ? cv.contexto_utilizado
        : cv.contexto_utilizado
          ? [String(cv.contexto_utilizado)]
          : [],
      raw: cv,
    }));

    const repItems = reports.map((r) => ({
      key: `informe-${r.id}`,
      id: r.id,
      tipo: 'informe',
      campana_id: r.campana_id || null,
      titulo: r.titulo || 'Informe generado',
      estado: 'completada',
      fecha: r.creado_en,
      periodo: formatDate(r.creado_en),
      resumen: r.resumen || r.contenido || '',
      fuentes: [],
      raw: r,
    }));

    return [...campItems, ...convItems, ...repItems].sort(
      (a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0)
    );
  }, [campaigns, conversations, reports]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (typeFilter !== 'todos' && item.tipo !== typeFilter) return false;
      if (statusFilter !== 'todos' && item.estado !== statusFilter) return false;
      if (campaignFilter !== 'todas' && item.campana_id !== campaignFilter) return false;
      if (q && !`${item.titulo} ${item.resumen}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [unifiedItems, search, typeFilter, statusFilter, campaignFilter]);

  const selectedItem = useMemo(() => {
    if (!filteredItems.length) return null;
    return filteredItems.find((i) => i.key === selectedKey) || filteredItems[0];
  }, [filteredItems, selectedKey]);

  useEffect(() => {
    let active = true;
    setAiResult(null);
    setAiError('');

    async function loadMetricsForSelected() {
      if (!selectedItem?.campana_id) {
        setSelectedMetrics([]);
        return;
      }
      setLoadingMetrics(true);
      try {
        const res = await campaignsApi.listMetrics(selectedItem.campana_id);
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.metricas || res?.items || [];
        setSelectedMetrics(list);
      } catch (_err) {
        if (active) setSelectedMetrics([]);
      } finally {
        if (active) setLoadingMetrics(false);
      }
    }

    loadMetricsForSelected();
    return () => {
      active = false;
    };
  }, [selectedItem?.key, selectedItem?.campana_id]);

  const handleGenerateAiAnalysis = async () => {
    if (!canWrite || !selectedItem) return;
    setAiLoading(true);
    setAiError('');
    setAiResult(null);

    try {
      const payload = {
        campana_id: selectedItem.campana_id || undefined,
        objetivo: selectedItem.resumen || selectedItem.titulo,
        contexto: `Análisis desde historial para ${selectedItem.titulo} (${selectedItem.estado}).`,
      };
      const res = await agentsApi.runAgent('strategy-advisor', payload);
      const text =
        res?.resultado?.resumen ||
        res?.resultado?.recomendacion ||
        res?.respuesta ||
        (typeof res?.resultado === 'string' ? res.resultado : JSON.stringify(res?.resultado || res));
      setAiResult(text);
    } catch (err) {
      setAiError(
        err.message ||
          'No se pudo generar el análisis con IA (verifica si GEMINI_API_KEY está configurada en el backend).'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const derivedSources = useMemo(() => {
    const metricSources = selectedMetrics
      .map((m) => m.fuente)
      .filter(Boolean);
    const itemSources = selectedItem?.fuentes || [];
    return Array.from(new Set([...metricSources, ...itemSources]));
  }, [selectedMetrics, selectedItem]);

  return (
    <AppLayout>
      <div className="container dash-container">
        <section className="dash-header">
          <div>
            <div className="eyebrow">
              {orgName} · {user?.nombre}
            </div>
            <h1 className="dash-title">Historial de análisis y conversaciones</h1>
            <p className="dash-subtitle">
              Consulta campañas pasadas, métricas registradas, informes y conversaciones con su
              evidencia y fuentes.
            </p>
          </div>
          <Link to="/chat" className="btn btn-primary btn-pill">
            Ir al chat <ArrowRight size={16} />
          </Link>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {/* Barra de filtros reales */}
        <section className="history-filters card" aria-label="Filtros de historial">
          <div className="history-search-box">
            <Search size={16} color="#47464B" />
            <input
              type="search"
              className="history-search-input"
              placeholder="Buscar por nombre o resumen..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            aria-label="Filtrar por campaña"
            className="form-input"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
          >
            <option value="todas">Todas las campañas</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado"
            className="form-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="todos">Todos los estados</option>
            <option value="borrador">Borrador</option>
            <option value="planificacion">Planificación</option>
            <option value="activa">Activa</option>
            <option value="pausada">Pausada</option>
            <option value="completada">Completada</option>
          </select>

          <select
            aria-label="Filtrar por tipo"
            className="form-input"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="todos">Todos los tipos</option>
            <option value="campana">Campaña</option>
            <option value="conversacion">Conversación</option>
            <option value="informe">Informe</option>
          </select>
        </section>

        {loading ? (
          <p className="hero-note">Cargando historial de {orgName}...</p>
        ) : filteredItems.length === 0 ? (
          <div className="card dash-empty">
            <h2 className="card-title">No hay registros que coincidan con los filtros</h2>
            <p className="card-text" style={{ marginBottom: 16 }}>
              Ajusta los filtros o crea una nueva campaña o conversación para comenzar a construir
              tu historial trazable.
            </p>
            <Link to="/campanas" className="btn btn-primary btn-pill">
              Ir a Campañas
            </Link>
          </div>
        ) : (
          <div className="history-grid">
            {/* Lista izquierda (5 cols) */}
            <aside className="history-list" aria-label="Listado de registros">
              {filteredItems.map((item) => {
                const isSelected = selectedItem?.key === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`history-list-item ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedKey(item.key)}
                  >
                    <div className="history-item-top">
                      <span className="history-type-tag">
                        {item.tipo === 'campana' && <BarChart3 size={13} />}
                        {item.tipo === 'conversacion' && <MessageSquare size={13} />}
                        {item.tipo === 'informe' && <FileText size={13} />}
                        {item.tipo}
                      </span>
                      <span className="history-item-date">{formatDate(item.fecha)}</span>
                    </div>
                    <strong className="history-item-title">{item.titulo}</strong>
                    <span className="history-item-status">Estado: {item.estado}</span>
                  </button>
                );
              })}
            </aside>

            {/* Detalle derecho (7 cols) */}
            {selectedItem && (
              <section className="card history-detail">
                <div className="history-detail-head">
                  <div>
                    <div className="eyebrow">{selectedItem.tipo.toUpperCase()}</div>
                    <h2 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 4 }}>
                      {selectedItem.titulo}
                    </h2>
                    <span className="dash-camp-date">
                      <Calendar size={13} />
                      Período: {selectedItem.periodo}
                    </span>
                  </div>
                  <span className="status-pill status-pill-volt">{selectedItem.estado}</span>
                </div>

                {/* Gráfica SVG de métricas reales */}
                <div className="history-block">
                  <div className="card-step">Métricas registradas (datos reales)</div>
                  {loadingMetrics ? (
                    <p className="hero-note">Consultando métricas de la campaña...</p>
                  ) : selectedItem.campana_id ? (
                    <MetricsBarChart metrics={selectedMetrics} />
                  ) : (
                    <p className="card-text">
                      Este registro no está vinculado a una campaña con métricas numéricas.
                    </p>
                  )}
                </div>

                {/* Fuentes consultadas */}
                <div className="history-block">
                  <div className="card-step">Fuentes consultadas</div>
                  {derivedSources.length === 0 ? (
                    <p className="card-text">
                      Sin fuentes declaradas aún para este registro.
                    </p>
                  ) : (
                    <div className="audience-pills">
                      {derivedSources.map((src) => (
                        <span key={src} className="pill">
                          {src}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bloque Verde Esmeralda de Recomendación IA */}
                <div className="history-ai-box">
                  <div className="login-roles-header">
                    <Sparkles size={16} color="#E6FF3A" />
                    <span className="login-roles-label">
                      RECOMENDACIÓN DE IA · SUJETA A REVISIÓN DEL EQUIPO
                    </span>
                  </div>

                  {aiError && (
                    <div className="form-alert form-alert-error" role="alert">
                      {aiError}
                    </div>
                  )}

                  {aiResult ? (
                    <p className="login-roles-text" style={{ whiteSpace: 'pre-line' }}>
                      {aiResult}
                    </p>
                  ) : selectedItem.resumen ? (
                    <p className="login-roles-text">{selectedItem.resumen}</p>
                  ) : (
                    <p className="login-roles-text">
                      Aún no hay una recomendación registrada para este elemento.
                    </p>
                  )}

                  <div className="history-ai-actions">
                    {canWrite && (
                      <button
                        type="button"
                        className="btn btn-volt btn-pill"
                        disabled={aiLoading}
                        onClick={handleGenerateAiAnalysis}
                      >
                        {aiLoading ? 'Generando análisis...' : 'Generar análisis con IA'}
                      </button>
                    )}
                    <Link to="/chat" className="dash-kpi-link dash-kpi-link-light">
                      Continuar en el chat →
                    </Link>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
