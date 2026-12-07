import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Bot, Lock, ArrowRight, UserCheck, Cpu, FileText } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { governanceApi, agentsApi } from '../services/api';

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString('es-CR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (_e) {
    return dateStr;
  }
}

export default function AuditGovernancePage() {
  const { user } = useAuth();
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [agentExecutions, setAgentExecutions] = useState([]);
  const [filter, setFilter] = useState('todas'); // 'todas' | 'humana' | 'sistema'

  useEffect(() => {
    let active = true;
    async function loadAudit() {
      setLoading(true);
      setError('');
      try {
        const [logsRes, execRes] = await Promise.allSettled([
          governanceApi.getAuditLogs({ limit: 50 }),
          agentsApi.listExecutions(),
        ]);

        if (!active) return;

        if (logsRes.status === 'fulfilled') {
          const items = Array.isArray(logsRes.value)
            ? logsRes.value
            : logsRes.value?.items || logsRes.value?.eventos || [];
          setAuditLogs(items);
        }

        if (execRes.status === 'fulfilled') {
          const items = Array.isArray(execRes.value)
            ? execRes.value
            : execRes.value?.ejecuciones || execRes.value?.items || [];
          setAgentExecutions(items);
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar la bitácora de auditoría.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAudit();
    return () => {
      active = false;
    };
  }, []);

  const unifiedTimeline = useMemo(() => {
    const humanEvents = auditLogs.map((ev) => ({
      key: `audit-${ev.id}`,
      category: 'humana',
      title: ev.accion || 'Evento de seguridad',
      detail: `Entidad: ${ev.entidad || 'sistema'} · Resultado: ${ev.resultado || 'ok'}`,
      badge: 'Revisión humana',
      fecha: ev.creado_en,
    }));

    const aiEvents = agentExecutions.map((ex) => ({
      key: `ai-${ex.id}`,
      category: 'sistema',
      title: `Agente ${ex.agente || ex.tipo_agente || 'Órbita'}`,
      detail: `Proveedor: ${ex.proveedor || '—'} · Modelo: ${ex.modelo || '—'} · Estado: ${ex.estado || '—'}`,
      badge: 'Sistema / IA',
      fecha: ex.creado_en,
    }));

    return [...humanEvents, ...aiEvents].sort(
      (a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0)
    );
  }, [auditLogs, agentExecutions]);

  const humanCount = unifiedTimeline.filter((e) => e.category === 'humana').length;
  const aiCount = unifiedTimeline.filter((e) => e.category === 'sistema').length;

  const filteredTimeline = useMemo(() => {
    if (filter === 'humana') return unifiedTimeline.filter((e) => e.category === 'humana');
    if (filter === 'sistema') return unifiedTimeline.filter((e) => e.category === 'sistema');
    return unifiedTimeline;
  }, [unifiedTimeline, filter]);

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* Cabecera editorial */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName} · TRAZABILIDAD Y GOBERNANZA</div>
            <h1 className="dash-title">Auditoría</h1>
            <p className="dash-subtitle">
              Registro cronológico de aprobaciones humanas y ejecuciones del sistema e IA, sin
              publicación automática y con eventos saneados.
            </p>
          </div>
          <div className="dash-header-actions">
            <span className="readonly-badge">
              <Lock size={14} /> Solo lectura ({user?.rol})
            </span>
            <Link to="/campanas" className="btn btn-primary btn-pill">
              Revisar campañas <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {/* Barra de filtros + Garantía de control */}
        <div className="audit-toolbar">
          <div className="camp-filter-tabs" style={{ marginBottom: 0 }} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'todas'}
              className={`camp-tab-pill ${filter === 'todas' ? 'active' : ''}`}
              onClick={() => setFilter('todas')}
            >
              Todas ({unifiedTimeline.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'humana'}
              className={`camp-tab-pill ${filter === 'humana' ? 'active' : ''}`}
              onClick={() => setFilter('humana')}
            >
              Acción humana ({humanCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'sistema'}
              className={`camp-tab-pill ${filter === 'sistema' ? 'active' : ''}`}
              onClick={() => setFilter('sistema')}
            >
              Sistema / IA ({aiCount})
            </button>
          </div>

          <span className="audit-control-pill">
            <span className="login-pill-dot-emerald" aria-hidden="true" />
            <span className="audit-control-desktop">Publicación automática desactivada</span>
            <span className="audit-control-mobile">Control humano activo</span>
          </span>
        </div>

        {/* Bitácora cronológica unificada */}
        {loading ? (
          <p className="hero-note">Cargando bitácora de {orgName}...</p>
        ) : filteredTimeline.length === 0 ? (
          <div className="card dash-empty" style={{ marginBottom: 28 }}>
            <h2 className="card-title">Sin eventos registrados en esta vista</h2>
            <p className="card-text">
              Cuando se registren acciones de seguridad o ejecuciones de agentes de IA en{' '}
              <strong>{orgName}</strong>, aparecerán aquí en orden cronológico.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop timeline */}
            <section className="audit-timeline-desktop" aria-label="Bitácora cronológica">
              <div className="audit-timeline-header">
                <span>Bitácora reciente de {orgName}</span>
                <span className="stitch-meta-light">
                  {filteredTimeline.length} registro{filteredTimeline.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="audit-timeline-rows">
                {filteredTimeline.map((item) => {
                  const isHuman = item.category === 'humana';
                  return (
                    <div key={item.key} className="audit-timeline-row">
                      <div className="audit-row-left">
                        <span
                          className={`audit-actor-circle ${isHuman ? 'human' : 'ai'}`}
                          aria-hidden="true"
                        >
                          {isHuman ? <UserCheck size={15} color="#151519" /> : <Cpu size={15} color="#151519" />}
                        </span>
                        <div>
                          <div className="audit-row-title-line">
                            <strong>{item.title}</strong>
                            <span
                              className={
                                isHuman
                                  ? 'status-pill status-pill-volt'
                                  : 'status-pill status-pill-lilac'
                              }
                            >
                              {item.badge}
                            </span>
                          </div>
                          <p className="card-text" style={{ fontSize: '0.86rem' }}>
                            {item.detail}
                          </p>
                        </div>
                      </div>
                      <span className="mono-cell">{formatDateTime(item.fecha)}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Mobile stacked cards */}
            <section className="audit-timeline-mobile" aria-label="Bitácora móvil">
              {filteredTimeline.map((item) => {
                const isHuman = item.category === 'humana';
                return (
                  <article key={item.key} className="audit-mobile-card">
                    <div className="dash-camp-top">
                      <span
                        className={
                          isHuman
                            ? 'status-pill status-pill-volt'
                            : 'status-pill status-pill-lilac'
                        }
                      >
                        {item.badge}
                      </span>
                      <span className="mono-cell">{formatDateTime(item.fecha)}</span>
                    </div>
                    <strong style={{ fontSize: '0.96rem' }}>{item.title}</strong>
                    <p className="card-text" style={{ fontSize: '0.84rem' }}>
                      {item.detail}
                    </p>
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* Detalle técnico de ejecuciones de IA y Gobernanza Ley N.° 8968 */}
        <div className="chat-sidebar" style={{ gap: 24, marginTop: 28 }}>
          <section className="card">
            <div className="eyebrow">
              <Bot size={15} /> Detalle técnico de ejecuciones de IA ({agentExecutions.length})
            </div>
            {agentExecutions.length === 0 ? (
              <p className="card-text">No hay ejecuciones de agentes registradas todavía.</p>
            ) : (
              <div className="audit-table-wrap">
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Agente</th>
                      <th>Proveedor / Modelo</th>
                      <th>Estado</th>
                      <th>Latencia</th>
                      <th>Tokens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentExecutions.map((ex) => (
                      <tr key={ex.id}>
                        <td className="mono-cell">{formatDateTime(ex.creado_en)}</td>
                        <td>
                          <strong>{ex.agente || ex.tipo_agente || '—'}</strong>
                        </td>
                        <td className="mono-cell">
                          {ex.proveedor || '—'} / {ex.modelo || '—'}
                        </td>
                        <td>
                          <span className="status-pill status-pill-lilac">
                            {ex.estado || '—'}
                          </span>
                        </td>
                        <td className="mono-cell">
                          {ex.latencia_ms != null ? `${ex.latencia_ms} ms` : '—'}
                        </td>
                        <td className="mono-cell">
                          {ex.tokens_totales != null
                            ? ex.tokens_totales
                            : ex.tokens_entrada != null || ex.tokens_salida != null
                              ? `${ex.tokens_entrada || 0} / ${ex.tokens_salida || 0}`
                              : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card" style={{ background: '#EFE9DC' }}>
            <div className="eyebrow">
              <Shield size={15} /> Gobernanza y Ley N.° 8968 (Costa Rica)
            </div>
            <p className="card-text" style={{ marginBottom: 16 }}>
              Los registros de auditoría nunca almacenan contraseñas, tokens JWT ni claves de API.
              Puedes consultar los textos legales vigentes o gestionar solicitudes de eliminación y
              anonimización de cuenta desde tu perfil.
            </p>
            <div className="dash-section-links">
              <Link to="/legal" className="btn btn-secondary btn-pill">
                <FileText size={15} /> Política de Privacidad y Términos
              </Link>
              <Link to="/perfil" className="btn btn-primary btn-pill">
                Solicitudes de eliminación (Ley N.° 8968) →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
