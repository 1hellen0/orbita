import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Megaphone,
  Share2,
  Bot,
  Radar,
  Users,
  Activity,
  ArrowRight,
  Target,
  TrendingUp,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, agentsApi, geoApi } from '../services/api';

const STATE_META = [
  { key: 'por_lanzar', label: 'Por lanzar', color: '#CD9BFF', match: ['borrador', 'planificacion'] },
  { key: 'activa', label: 'Activa', color: '#E6FF3A', match: ['activa', 'en_progreso'] },
  { key: 'pausada', label: 'Pausada', color: '#8A8479', match: ['pausada'] },
  { key: 'finalizada', label: 'Finalizada', color: '#06392C', match: ['completada', 'cancelada'] },
];

function formatNumber(n) {
  return Number(n || 0).toLocaleString('es-CR');
}

function SvgDonut({ segments, total }) {
  const radius = 56;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="charts-donut-wrap">
      <svg viewBox="0 0 160 160" className="charts-donut-svg" role="img" aria-label="Gráfico circular de estados">
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#E5DEC9"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          segments.map((seg) => {
            if (seg.value <= 0) return null;
            const ratio = seg.value / total;
            const dash = ratio * circumference;
            const offset = -accumulated * circumference;
            accumulated += ratio;
            return (
              <circle
                key={seg.key}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                transform="rotate(-90 80 80)"
              />
            );
          })}
        <text x="80" y="76" textAnchor="middle" className="charts-donut-total">
          {total}
        </text>
        <text x="80" y="94" textAnchor="middle" className="charts-donut-sub">
          campañas
        </text>
      </svg>

      <ul className="charts-legend">
        {segments.map((seg) => (
          <li key={seg.key} className="charts-legend-item">
            <span className="charts-legend-dot" style={{ background: seg.color }} />
            <span>{seg.label}</span>
            <strong className="mono-cell">{seg.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SvgHorizontalBars({ items, color = '#06392C', unitSuffix = '', emptyText }) {
  if (!items || items.length === 0) {
    return <p className="card-text">{emptyText}</p>;
  }
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="charts-bars-list">
      {items.map((item) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="charts-bar-row">
            <div className="charts-bar-head">
              <span className="charts-bar-label" title={item.label}>
                {item.label}
              </span>
              <strong className="mono-cell">
                {formatNumber(item.value)}
                {unitSuffix}
              </strong>
            </div>
            <svg viewBox="0 0 320 14" className="charts-bar-svg" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="2" width="320" height="10" rx="5" fill="#E5DEC9" />
              <rect x="0" y="2" width={(320 * pct) / 100} height="10" rx="5" fill={item.color || color} />
            </svg>
            {item.meta && <div className="hero-note">{item.meta}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function ChartsPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'administrador';
  const canReadExecutions = user?.rol !== 'cliente';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');

  const [campaigns, setCampaigns] = useState([]);
  const [campaignDetails, setCampaignDetails] = useState({});
  const [goalsByCampaign, setGoalsByCampaign] = useState({});
  const [metricsByCampaign, setMetricsByCampaign] = useState({});
  const [executions, setExecutions] = useState([]);
  const [echoMap, setEchoMap] = useState(null);
  const [teamWorkload, setTeamWorkload] = useState([]);
  const [teamActivity, setTeamActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoading(true);
      setError('');
      try {
        const [campRes, execRes, geoRes, workRes] = await Promise.allSettled([
          campaignsApi.list(),
          canReadExecutions ? agentsApi.listExecutions() : Promise.resolve(null),
          geoApi.getEchoMap(),
          isAdmin ? campaignsApi.getTeamWorkload() : Promise.resolve(null),
        ]);

        if (!active) return;

        const campList =
          campRes.status === 'fulfilled'
            ? Array.isArray(campRes.value)
              ? campRes.value
              : campRes.value?.items || campRes.value?.campanas || []
            : [];
        setCampaigns(campList);

        if (execRes.status === 'fulfilled' && execRes.value) {
          const list = Array.isArray(execRes.value)
            ? execRes.value
            : execRes.value?.ejecuciones || execRes.value?.items || [];
          setExecutions(list);
        }

        if (geoRes.status === 'fulfilled') {
          setEchoMap(geoRes.value || null);
        }

        if (isAdmin && workRes.status === 'fulfilled' && workRes.value) {
          setTeamWorkload(workRes.value.miembros || []);
        }

        // Load details (canales), goals and metrics for registered campaigns
        const detailMap = {};
        const goalsMap = {};
        const metricsMap = {};
        await Promise.allSettled(
          campList.slice(0, 20).map(async (c) => {
            const [dRes, gRes, mRes] = await Promise.allSettled([
              campaignsApi.getById(c.id),
              campaignsApi.listGoals(c.id),
              campaignsApi.listMetrics(c.id),
            ]);
            if (dRes.status === 'fulfilled' && dRes.value) detailMap[c.id] = dRes.value;
            if (gRes.status === 'fulfilled' && gRes.value) {
              goalsMap[c.id] = Array.isArray(gRes.value)
                ? gRes.value
                : gRes.value?.metas || gRes.value?.items || [];
            }
            if (mRes.status === 'fulfilled' && mRes.value) {
              metricsMap[c.id] = Array.isArray(mRes.value)
                ? mRes.value
                : mRes.value?.metricas || mRes.value?.items || [];
            }
          })
        );
        if (active) {
          setCampaignDetails(detailMap);
          setGoalsByCampaign(goalsMap);
          setMetricsByCampaign(metricsMap);
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudieron cargar las métricas gráficas.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [isAdmin, canReadExecutions]);

  useEffect(() => {
    let active = true;
    if (!isAdmin) return () => { active = false; };
    setActivityLoading(true);
    campaignsApi
      .getTeamActivity(selectedCampaignId || null)
      .then((res) => {
        if (active) setTeamActivity(res?.actividad || []);
      })
      .catch(() => {
        if (active) setTeamActivity([]);
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedCampaignId]);

  const filteredCampaigns = useMemo(() => {
    if (!selectedCampaignId) return campaigns;
    return campaigns.filter((c) => c.id === selectedCampaignId);
  }, [campaigns, selectedCampaignId]);

  // 1. Estados de campañas
  const statusSegments = useMemo(() => {
    return STATE_META.map((meta) => ({
      ...meta,
      value: filteredCampaigns.filter((c) =>
        meta.match.includes(String(c.estado || 'borrador').toLowerCase())
      ).length,
    }));
  }, [filteredCampaigns]);

  // 2. Presupuesto en USD por campaña
  const budgetItems = useMemo(() => {
    return filteredCampaigns
      .filter((c) => c.presupuesto != null && Number(c.presupuesto) > 0)
      .slice(0, 8)
      .map((c) => ({
        label: c.nombre,
        value: Number(c.presupuesto),
        color: '#06392C',
        meta: `Estado: ${c.estado || 'borrador'} · ${c.moneda || 'USD'}`,
      }));
  }, [filteredCampaigns]);

  // 3. Canales más usados
  const channelItems = useMemo(() => {
    const counts = new Map();
    filteredCampaigns.forEach((c) => {
      const detail = campaignDetails[c.id] || c;
      const canales = Array.isArray(detail?.canales) ? detail.canales : [];
      canales.forEach((ch) => {
        const name = typeof ch === 'string' ? ch : ch?.canal;
        if (!name) return;
        counts.set(name, (counts.get(name) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([label, value]) => ({ label, value, color: '#CD9BFF' }))
      .sort((a, b) => b.value - a.value);
  }, [filteredCampaigns, campaignDetails]);

  // 4. Uso de Agentes IA y consumo (tokens de entrada y salida separados)
  const agentStats = useMemo(() => {
    const scoped = selectedCampaignId
      ? executions.filter((ex) => {
          const p = ex.parametros_json || {};
          return p.campanaId === selectedCampaignId || p.campana_id === selectedCampaignId;
        })
      : executions;

    const map = new Map();
    let totalIn = 0;
    let totalOut = 0;

    scoped.forEach((ex) => {
      const name = ex.agente || 'agente';
      const prev = map.get(name) || {
        count: 0,
        latencySum: 0,
        latencyCount: 0,
        tokensIn: 0,
        tokensOut: 0,
      };
      prev.count += 1;
      if (typeof ex.latencia_ms === 'number') {
        prev.latencySum += ex.latencia_ms;
        prev.latencyCount += 1;
      }
      const tIn = Number(ex.tokens_entrada || 0);
      const tOut = Number(ex.tokens_salida || 0);
      prev.tokensIn += tIn;
      prev.tokensOut += tOut;
      totalIn += tIn;
      totalOut += tOut;
      map.set(name, prev);
    });

    const items = Array.from(map.entries())
      .map(([label, stat]) => {
        const avgMs = stat.latencyCount > 0 ? Math.round(stat.latencySum / stat.latencyCount) : 0;
        return {
          label,
          count: stat.count,
          avgMs,
          tokensIn: stat.tokensIn,
          tokensOut: stat.tokensOut,
        };
      })
      .sort((a, b) => b.tokensIn + b.tokensOut - (a.tokensIn + a.tokensOut));

    const maxTokens = Math.max(
      ...items.map((i) => Math.max(i.tokensIn, i.tokensOut)),
      1
    );

    return { items, totalIn, totalOut, maxTokens };
  }, [executions, selectedCampaignId]);

  // 5. Balance del Mapa de Ecos (GEO)
  const echoBalance = useMemo(() => {
    const nodes = Array.isArray(echoMap?.nodes) ? echoMap.nodes : [];
    const edges = Array.isArray(echoMap?.edges) ? echoMap.edges : [];
    if (nodes.length === 0) return [];

    const connectedSourceIds = new Set(edges.map((e) => e.source || e.from || e.origen));
    let propio = 0;
    let terceros = 0;
    let huecos = 0;

    nodes.forEach((n) => {
      const tipo = String(n.tipo || n.type || '').toLowerCase();
      if (tipo === 'marca' || n.es_propia) {
        propio += 1;
      } else if (tipo === 'respuesta' || tipo === 'mencion' || tipo === 'competidor' || tipo === 'fuente') {
        terceros += 1;
      } else if (tipo === 'consulta') {
        if (connectedSourceIds.has(n.id)) propio += 1;
        else huecos += 1;
      } else {
        huecos += 1;
      }
    });

    return [
      { label: 'Eco propio / consultas con evidencia', value: propio, color: '#06392C' },
      { label: 'Terceros / respuestas e IA', value: terceros, color: '#CD9BFF' },
      { label: 'Huecos editoriales sin cobertura', value: huecos, color: '#151519' },
    ];
  }, [echoMap]);

  // 6. Cumplimiento de Metas (Objetivo vs Valor actual)
  const goalsComparison = useMemo(() => {
    const rows = [];
    filteredCampaigns.forEach((c) => {
      const cGoals = goalsByCampaign[c.id] || [];
      const cMetrics = metricsByCampaign[c.id] || [];
      cGoals.forEach((g) => {
        const latest = cMetrics.find(
          (m) =>
            String(m.nombre_metrica || '').toLowerCase() ===
            String(g.nombre_metrica || '').toLowerCase()
        );
        const objetivo = Number(g.valor_objetivo || 0);
        const actual = latest ? Number(latest.valor || 0) : 0;
        const pctReal = objetivo > 0 ? Math.round((actual / objetivo) * 100) : 0;
        rows.push({
          id: g.id,
          label: selectedCampaignId ? g.nombre_metrica : `${g.nombre_metrica} (${c.nombre})`,
          objetivo,
          actual,
          pctReal,
        });
      });
    });
    const maxVal = Math.max(...rows.map((r) => Math.max(r.objetivo, r.actual)), 1);
    return { rows: rows.slice(0, 10), maxVal };
  }, [filteredCampaigns, goalsByCampaign, metricsByCampaign, selectedCampaignId]);

  // 7. Métricas de Rendimiento Registradas (metricas_campana)
  const recordedMetricsItems = useMemo(() => {
    const map = new Map();
    filteredCampaigns.forEach((c) => {
      const cMetrics = metricsByCampaign[c.id] || [];
      cMetrics.forEach((m) => {
        const name = m.nombre_metrica || 'Métrica';
        const prev = map.get(name) || { total: 0, count: 0, latest: 0, latestDate: null };
        const val = Number(m.valor || 0);
        prev.total += val;
        prev.count += 1;
        if (!prev.latestDate) {
          prev.latest = val;
          prev.latestDate = m.creada_en || m.fecha || null;
        }
        map.set(name, prev);
      });
    });
    return Array.from(map.entries())
      .map(([label, stat]) => ({
        label,
        value: stat.total,
        color: '#06392C',
        meta: `${stat.count} lectura${stat.count === 1 ? '' : 's'} · Última: ${formatNumber(stat.latest)}`,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredCampaigns, metricsByCampaign]);

  // 8. Admin: Carga del equipo (completadas vs pendientes)
  const workloadChart = useMemo(() => {
    if (!isAdmin) return [];
    return teamWorkload.map((m) => ({
      id: m.usuario_id,
      nombre: m.nombre,
      rol: m.rol,
      completadas: Number(m.tareas?.completadas || 0),
      pendientes: Number(m.tareas?.pendientes || 0),
    }));
  }, [isAdmin, teamWorkload]);

  // 7. Admin: Actividad del equipo por miembro y tipo
  const activityByMember = useMemo(() => {
    if (!isAdmin || teamActivity.length === 0) return [];
    const map = new Map();
    teamActivity.forEach((ev) => {
      const key = ev.usuario_nombre || 'Sistema';
      const prev = map.get(key) || { label: key, value: 0, types: new Set() };
      prev.value += 1;
      if (ev.tipo) prev.types.add(ev.tipo);
      map.set(key, prev);
    });
    return Array.from(map.values())
      .map((item) => ({
        label: item.label,
        value: item.value,
        color: '#06392C',
        meta: `Tipos: ${Array.from(item.types).join(', ')}`,
      }))
      .sort((a, b) => b.value - a.value);
  }, [isAdmin, teamActivity]);

  return (
    <AppLayout>
      <div className="container dash-container">
        <section className="dash-header">
          <div>
            <div className="eyebrow">
              <BarChart3 size={15} /> ANALÍTICA VISUAL EN TIEMPO REAL · {orgName}
            </div>
            <h1 className="dash-title">Gráficos</h1>
            <p className="dash-subtitle">
              Visualización directa de campañas, canales, consumo de IA, Mapa de Ecos y equipo desde
              PostgreSQL.
            </p>
          </div>

          <div className="charts-filter-box">
            <label htmlFor="charts-campaign-filter" className="form-label">
              Filtrar por campaña
            </label>
            <select
              id="charts-campaign-filter"
              className="form-input"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
            >
              <option value="">Todas las campañas ({campaigns.length})</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="hero-note">Cargando datos reales de {orgName}...</p>
        ) : (
          <div className="charts-grid">
            {/* 1. Campañas por estado */}
            <article className="card">
              <div className="eyebrow">
                <Megaphone size={15} /> Campañas por estado
              </div>
              {filteredCampaigns.length === 0 ? (
                <div className="dash-empty">
                  <p className="card-text">No hay campañas registradas en esta selección.</p>
                  <Link to="/campanas" className="btn btn-primary btn-pill">
                    Crear campaña <ArrowRight size={15} />
                  </Link>
                </div>
              ) : (
                <SvgDonut segments={statusSegments} total={filteredCampaigns.length} />
              )}
            </article>

            {/* 2. Presupuesto por campaña (USD) */}
            <article className="card">
              <div className="eyebrow">
                <Megaphone size={15} /> Presupuesto por campaña (USD)
              </div>
              <SvgHorizontalBars
                items={budgetItems}
                unitSuffix=" USD"
                emptyText="Ninguna campaña seleccionada tiene presupuesto numérico registrado."
              />
            </article>

            {/* 3. Canales más usados */}
            <article className="card">
              <div className="eyebrow">
                <Share2 size={15} /> Canales más usados
              </div>
              <SvgHorizontalBars
                items={channelItems}
                color="#CD9BFF"
                emptyText="Aún no hay canales asociados a las campañas seleccionadas."
              />
            </article>

            {/* 4. Uso de Agentes IA y consumo */}
            <article className="card charts-card-wide">
              <div className="eyebrow">
                <Bot size={15} /> Uso de Agentes IA y consumo
              </div>
              {!canReadExecutions ? (
                <p className="card-text">
                  El detalle de ejecuciones de IA está reservado para roles operativos y auditoría.
                </p>
              ) : agentStats.items.length === 0 ? (
                <p className="card-text">
                  {selectedCampaignId
                    ? 'Sin ejecuciones de agentes IA vinculadas a esta campaña.'
                    : 'Aún no hay ejecuciones de agentes IA registradas.'}
                </p>
              ) : (
                <>
                  <div className="audience-pills" style={{ marginBottom: 12 }}>
                    <span className="pill">
                      Entrada total: {formatNumber(agentStats.totalIn)} tokens
                    </span>
                    <span className="pill pill-dato">
                      Salida total: {formatNumber(agentStats.totalOut)} tokens
                    </span>
                  </div>
                  <div className="charts-legend" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12 }}>
                    <span className="charts-legend-item">
                      <span className="charts-legend-dot" style={{ background: '#06392C' }} />
                      Entrada
                    </span>
                    <span className="charts-legend-item">
                      <span className="charts-legend-dot" style={{ background: '#CD9BFF' }} />
                      Salida
                    </span>
                  </div>
                  <div className="charts-agents-grid">
                    {agentStats.items.map((ag) => {
                      const inPct = ag.tokensIn > 0 ? Math.max(4, Math.round((ag.tokensIn / agentStats.maxTokens) * 100)) : 0;
                      const outPct = ag.tokensOut > 0 ? Math.max(4, Math.round((ag.tokensOut / agentStats.maxTokens) * 100)) : 0;
                      return (
                        <div key={ag.label} className="charts-grouped-row">
                          <div className="charts-bar-head">
                            <strong className="charts-bar-label" title={ag.label}>
                              {ag.label}
                            </strong>
                            <span className="mono-cell" style={{ fontSize: '0.76rem' }}>
                              {ag.count} ejec. · {formatNumber(ag.avgMs)} ms prom.
                            </span>
                          </div>
                          <div className="charts-grouped-bars">
                            <div className="charts-bar-head">
                              <span className="hero-note">Entrada</span>
                              <span className="mono-cell" style={{ fontSize: '0.76rem' }}>
                                {formatNumber(ag.tokensIn)}
                              </span>
                            </div>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none" aria-hidden="true">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * inPct) / 100} height="10" rx="5" fill="#06392C" />
                            </svg>
                            <div className="charts-bar-head">
                              <span className="hero-note">Salida</span>
                              <span className="mono-cell" style={{ fontSize: '0.76rem' }}>
                                {formatNumber(ag.tokensOut)}
                              </span>
                            </div>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none" aria-hidden="true">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * outPct) / 100} height="10" rx="5" fill="#CD9BFF" />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </article>

            {/* 5. Balance del Mapa de Ecos (GEO) */}
            <article className="card" style={{ background: '#EFE9DC' }}>
              <div className="eyebrow">
                <Radar size={15} /> Balance del Mapa de Ecos (GEO)
              </div>
              <SvgHorizontalBars
                items={echoBalance}
                emptyText="El Mapa de Ecos está en 0. Crea consultas en GEO y Competencia para ver la distribución."
              />
            </article>

            {/* 6. Cumplimiento de Metas (Objetivo vs Valor actual) */}
            <article className="card">
              <div className="eyebrow">
                <Target size={15} /> Cumplimiento de Metas (Objetivo vs Actual)
              </div>
              {goalsComparison.rows.length === 0 ? (
                <p className="card-text">
                  {selectedCampaignId
                    ? 'Esta campaña aún no tiene metas KPI registradas.'
                    : 'Aún no hay metas KPI registradas en las campañas.'}
                </p>
              ) : (
                <>
                  <div className="charts-legend" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12 }}>
                    <span className="charts-legend-item">
                      <span className="charts-legend-dot" style={{ background: '#06392C' }} />
                      Objetivo
                    </span>
                    <span className="charts-legend-item">
                      <span className="charts-legend-dot" style={{ background: '#CD9BFF' }} />
                      Valor actual
                    </span>
                  </div>
                  <div className="charts-agents-grid">
                    {goalsComparison.rows.map((g) => {
                      const objPct = Math.max(4, Math.round((g.objetivo / goalsComparison.maxVal) * 100));
                      const actPct =
                        g.actual > 0
                          ? Math.max(4, Math.round((g.actual / goalsComparison.maxVal) * 100))
                          : 0;
                      return (
                        <div key={g.id} className="charts-grouped-row">
                          <div className="charts-bar-head">
                            <strong className="charts-bar-label" title={g.label}>
                              {g.label}
                            </strong>
                            <span
                              className={
                                g.pctReal >= 100
                                  ? 'status-pill status-pill-volt'
                                  : 'status-pill status-pill-lilac'
                              }
                            >
                              {g.pctReal}% avance
                            </span>
                          </div>
                          <div className="charts-grouped-bars">
                            <div className="charts-bar-head">
                              <span className="hero-note">Objetivo</span>
                              <span className="mono-cell" style={{ fontSize: '0.76rem' }}>
                                {formatNumber(g.objetivo)}
                              </span>
                            </div>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none" aria-hidden="true">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * objPct) / 100} height="10" rx="5" fill="#06392C" />
                            </svg>
                            <div className="charts-bar-head">
                              <span className="hero-note">Valor actual</span>
                              <span className="mono-cell" style={{ fontSize: '0.76rem' }}>
                                {formatNumber(g.actual)}
                              </span>
                            </div>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none" aria-hidden="true">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * actPct) / 100} height="10" rx="5" fill="#CD9BFF" />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </article>

            {/* 7. Métricas de Rendimiento Registradas */}
            <article className="card">
              <div className="eyebrow">
                <TrendingUp size={15} /> Métricas de Rendimiento Registradas
              </div>
              <SvgHorizontalBars
                items={recordedMetricsItems}
                color="#06392C"
                emptyText={
                  selectedCampaignId
                    ? 'Esta campaña aún no tiene métricas registradas.'
                    : 'Aún no hay métricas de rendimiento registradas en las campañas.'
                }
              />
            </article>

            {/* 6. Solo Admin: Carga del equipo */}
            {isAdmin && (
              <article className="card">
                <div className="eyebrow">
                  <Users size={15} /> Carga del equipo (Admin)
                </div>
                {workloadChart.length === 0 ? (
                  <p className="card-text">No hay miembros activos registrados.</p>
                ) : (
                  <div className="charts-agents-grid">
                    {workloadChart.map((m) => {
                      const maxTask = Math.max(
                        ...workloadChart.map((w) => Math.max(w.completadas, w.pendientes)),
                        1
                      );
                      const compPct = Math.round((m.completadas / maxTask) * 100);
                      const pendPct = Math.round((m.pendientes / maxTask) * 100);
                      return (
                        <div key={m.id} className="charts-grouped-row">
                          <div className="charts-bar-head">
                            <strong>{m.nombre}</strong>
                            <span className="status-pill status-pill-lilac">{m.rol}</span>
                          </div>
                          <div className="charts-grouped-bars">
                            <span className="hero-note">Completadas ({m.completadas})</span>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * compPct) / 100} height="10" rx="5" fill="#06392C" />
                            </svg>
                            <span className="hero-note">Pendientes ({m.pendientes})</span>
                            <svg viewBox="0 0 320 12" className="charts-bar-svg" preserveAspectRatio="none">
                              <rect x="0" y="1" width="320" height="10" rx="5" fill="#E5DEC9" />
                              <rect x="0" y="1" width={(320 * pendPct) / 100} height="10" rx="5" fill="#CD9BFF" />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            )}

            {/* 7. Solo Admin: Actividad del equipo */}
            {isAdmin && (
              <article className="card charts-span-full">
                <div className="eyebrow">
                  <Activity size={15} /> Actividad del equipo (Admin)
                </div>
                {activityLoading ? (
                  <p className="hero-note">Actualizando actividad por campaña...</p>
                ) : (
                  <SvgHorizontalBars
                    items={activityByMember}
                    color="#06392C"
                    unitSuffix=" acciones"
                    emptyText="No hay acciones registradas del equipo para el filtro seleccionado."
                  />
                )}
              </article>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
