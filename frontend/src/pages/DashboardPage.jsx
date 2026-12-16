import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Radar,
  Bot,
  Users,
  Lock,
  Calendar,
  Sparkles,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, geoApi, agentsApi } from '../services/api';

const ROLE_DESCRIPTIONS = [
  {
    role: 'administrador',
    label: 'Administrador',
    desc: 'Gestión completa de campañas, tareas, agentes, miembros y auditoría.',
  },
  {
    role: 'analista',
    label: 'Analista',
    desc: 'Crea y edita campañas, tareas, metas, métricas y ejecuta agentes de IA.',
  },
  {
    role: 'cliente',
    label: 'Cliente',
    desc: 'Consulta campañas, reportes y resultados GEO en modo de solo lectura.',
  },
  {
    role: 'auditor',
    label: 'Auditor',
    desc: 'Revisa trazabilidad, ejecuciones y registros de auditoría en solo lectura.',
  },
];

function getStatusPillClass(estado) {
  if (estado === 'activa') return 'status-pill status-pill-volt';
  if (estado === 'borrador' || estado === 'planificacion') return 'status-pill status-pill-lilac';
  return 'status-pill status-pill-emerald';
}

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

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'administrador';
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'tu organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [campaigns, setCampaigns] = useState([]);
  const [tasksByCampaign, setTasksByCampaign] = useState({});
  const [pendingAlerts, setPendingAlerts] = useState([]);
  const [echoMap, setEchoMap] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [togglingTaskId, setTogglingTaskId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [campRes, geoRes, execRes] = await Promise.allSettled([
          campaignsApi.list(),
          geoApi.getEchoMap(),
          agentsApi.listExecutions(),
        ]);

        if (!active) return;

        const campList =
          campRes.status === 'fulfilled'
            ? Array.isArray(campRes.value)
              ? campRes.value
              : campRes.value?.campanas || campRes.value?.items || []
            : [];
        setCampaigns(campList);

        if (geoRes.status === 'fulfilled') {
          setEchoMap(geoRes.value);
        }

        if (execRes.status === 'fulfilled') {
          const execList = Array.isArray(execRes.value)
            ? execRes.value
            : execRes.value?.ejecuciones || execRes.value?.items || [];
          setExecutions(execList);
        }

        // Load tasks and alerts for the 3 most recent campaigns
        const recent = campList.slice(0, 3);
        const taskMap = {};
        const alertsCollected = [];

        await Promise.all(
          recent.map(async (camp) => {
            const [tRes, aRes] = await Promise.allSettled([
              campaignsApi.listTasks(camp.id),
              campaignsApi.listAlerts(camp.id),
            ]);
            if (tRes.status === 'fulfilled') {
              const list = Array.isArray(tRes.value)
                ? tRes.value
                : tRes.value?.tareas || tRes.value?.items || [];
              taskMap[camp.id] = list;
            }
            if (aRes.status === 'fulfilled') {
              const aList = Array.isArray(aRes.value)
                ? aRes.value
                : aRes.value?.alertas || aRes.value?.items || [];
              aList
                .filter((a) => a.estado === 'pendiente')
                .forEach((a) => alertsCollected.push({ ...a, campana_nombre: camp.nombre }));
            }
          })
        );

        if (!active) return;
        setTasksByCampaign(taskMap);
        setPendingAlerts(alertsCollected);
      } catch (err) {
        if (active) {
          setError(err.message || 'No se pudo cargar el resumen de tu espacio.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTask = async (campaignId, task) => {
    if (!canWrite || togglingTaskId) return;
    setTogglingTaskId(task.id);
    const nextState = !task.completada;

    try {
      await campaignsApi.updateTask(campaignId, task.id, { completada: nextState });
      setTasksByCampaign((prev) => ({
        ...prev,
        [campaignId]: (prev[campaignId] || []).map((t) =>
          t.id === task.id ? { ...t, completada: nextState } : t
        ),
      }));
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la tarea.');
    } finally {
      setTogglingTaskId(null);
    }
  };

  const upcomingCount = campaigns.filter(
    (c) => c.estado === 'borrador' || c.estado === 'planificacion'
  ).length;
  const activeOrDoneCount = campaigns.filter(
    (c) => c.estado === 'activa' || c.estado === 'completada'
  ).length;

  const recentCampaigns = campaigns.slice(0, 3);
  const incompleteTasksCount = Object.values(tasksByCampaign)
    .flat()
    .filter((t) => !t.completada).length;

  const geoItems = Array.isArray(echoMap)
    ? echoMap
    : echoMap?.ecos || echoMap?.items || echoMap?.consultas || [];

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* Cabecera */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName}</div>
            <h1 className="dash-title">Inicio privado</h1>
            <p className="dash-subtitle">
              Hola, <strong>{user?.nombre}</strong>. Aquí tienes el estado real de tus campañas,
              alertas y lecturas recientes.
            </p>
          </div>

          <div className="dash-header-actions">
            {!canWrite && (
              <span className="readonly-badge">
                <Lock size={14} />
                Modo solo lectura ({user?.rol})
              </span>
            )}
            {canWrite && (
              <Link to="/chat" className="btn btn-primary btn-pill">
                Iniciar nuevo análisis <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {/* Tarjeta de alerta destacada */}
        <section className="dash-alert-card" aria-label="Alertas y pendientes">
          <div className="dash-alert-icon" aria-hidden="true">
            {pendingAlerts.length > 0 ? (
              <AlertTriangle size={20} color="#151519" />
            ) : (
              <CheckCircle2 size={20} color="#151519" />
            )}
          </div>
          <div className="dash-alert-body">
            {loading ? (
              <p className="card-text">Consultando alertas y tareas pendientes...</p>
            ) : pendingAlerts.length > 0 ? (
              <>
                <h2 className="dash-alert-title">
                  {pendingAlerts.length} alerta{pendingAlerts.length === 1 ? '' : 's'} pendiente
                  {pendingAlerts.length === 1 ? '' : 's'} de revisión
                </h2>
                <p className="card-text">
                  Última señal en <strong>{pendingAlerts[0].campana_nombre}</strong>:{' '}
                  {pendingAlerts[0].mensaje || pendingAlerts[0].tipo || 'Desviación detectada'}.
                </p>
              </>
            ) : incompleteTasksCount > 0 ? (
              <>
                <h2 className="dash-alert-title">
                  Sin alertas críticas · {incompleteTasksCount} tarea
                  {incompleteTasksCount === 1 ? '' : 's'} pendiente
                  {incompleteTasksCount === 1 ? '' : 's'}
                </h2>
                <p className="card-text">
                  Revisa la lista de tareas en tus campañas recientes para mantener el plan al día.
                </p>
              </>
            ) : (
              <>
                <h2 className="dash-alert-title">Sin alertas pendientes</h2>
                <p className="card-text">
                  Todas tus campañas monitoreadas están dentro de los umbrales configurados.
                </p>
              </>
            )}
          </div>
          <Link to="/campanas" className="btn btn-secondary">
            Ir a campañas
          </Link>
        </section>

        {/* Dos tarjetas de conteo real */}
        <section className="grid-2 dash-kpi-grid">
          <article className="dash-kpi-card dash-kpi-lilac">
            <div className="card-step" style={{ color: '#151519' }}>
              BORRADOR + PLANIFICACIÓN
            </div>
            <div className="dash-kpi-number">{loading ? '—' : upcomingCount}</div>
            <h2 className="dash-kpi-title">Campañas por lanzar</h2>
            <p className="dash-kpi-desc">
              Campañas en preparación previa al lanzamiento con investigación y metas definidas.
            </p>
            <Link to="/campanas" className="dash-kpi-link">
              Ver por lanzar →
            </Link>
          </article>

          <article className="dash-kpi-card dash-kpi-emerald">
            <div className="card-step" style={{ color: '#E6FF3A' }}>
              ACTIVAS + COMPLETADAS
            </div>
            <div className="dash-kpi-number">{loading ? '—' : activeOrDoneCount}</div>
            <h2 className="dash-kpi-title">Campañas activas o finalizadas</h2>
            <p className="dash-kpi-desc">
              Campañas en curso con seguimiento de KPIs o cerradas con aprendizajes registrados.
            </p>
            <Link to="/campanas" className="dash-kpi-link dash-kpi-link-light">
              Ver activas y finalizadas →
            </Link>
          </article>
        </section>

        {/* Campañas recientes */}
        <section className="dash-section">
          <div className="dash-section-head">
            <div>
              <div className="eyebrow">SEGUIMIENTO OPERATIVO</div>
              <h2 className="section-heading">Campañas de {orgName}</h2>
            </div>
            <div className="dash-section-links">
              <Link to="/historial" className="btn btn-secondary">
                Abrir historial completo
              </Link>
              <Link to="/campanas" className="btn btn-secondary">
                Ver todas
              </Link>
              <Link to="/chat" className="btn btn-secondary">
                Consultar en chat
              </Link>
            </div>
          </div>

          {loading ? (
            <p className="hero-note">Cargando campañas...</p>
          ) : recentCampaigns.length === 0 ? (
            <div className="card dash-empty">
              <h3 className="card-title">Aún no hay campañas registradas</h3>
              <p className="card-text" style={{ marginBottom: 16 }}>
                Crea tu primera campaña para registrar metas, métricas, alertas y tareas de equipo.
              </p>
              <Link to="/campanas" className="btn btn-primary btn-pill">
                Ir al módulo de campañas <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="grid-3">
              {recentCampaigns.map((camp) => {
                const tasks = tasksByCampaign[camp.id] || [];
                return (
                  <article key={camp.id} className="card dash-camp-card">
                    <div className="dash-camp-top">
                      <span className={getStatusPillClass(camp.estado)}>{camp.estado}</span>
                      <span className="dash-camp-date">
                        <Calendar size={13} />
                        {formatDate(camp.fecha_inicio || camp.creado_en)}
                      </span>
                    </div>
                    <h3 className="card-title">{camp.nombre}</h3>

                    <div className="dash-tasks-box">
                      <div className="card-step" style={{ marginBottom: 6 }}>
                        Tareas ({tasks.length})
                      </div>
                      {tasks.length === 0 ? (
                        <p className="card-text" style={{ fontSize: '0.84rem' }}>
                          Sin tareas asignadas todavía.
                        </p>
                      ) : (
                        <ul className="dash-task-list">
                          {tasks.slice(0, 4).map((task) => (
                            <li key={task.id} className="dash-task-item">
                              <label className="dash-task-label">
                                <input
                                  type="checkbox"
                                  checked={Boolean(task.completada)}
                                  disabled={!canWrite || togglingTaskId === task.id}
                                  onChange={() => handleToggleTask(camp.id, task)}
                                />
                                <span className={task.completada ? 'task-done' : ''}>
                                  {task.titulo}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="dash-camp-footer">
                      <Link to="/campanas" className="inline-link">
                        Abrir campaña
                      </Link>
                      <Link to="/chat" className="inline-link">
                        Analizar en chat
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Lectura reciente con contexto */}
        <section className="dash-section">
          <div className="dash-section-head">
            <div>
              <div className="eyebrow">EVIDENCIA Y TRAZABILIDAD</div>
              <h2 className="section-heading">Lectura reciente con contexto</h2>
            </div>
            <Link to="/geo" className="btn btn-secondary">
              Abrir Observatorio GEO
            </Link>
          </div>

          {loading ? (
            <p className="hero-note">Cargando lecturas recientes...</p>
          ) : geoItems.length === 0 && executions.length === 0 ? (
            <div className="card dash-empty">
              <h3 className="card-title">Sin lecturas GEO ni ejecuciones de agentes aún</h3>
              <p className="card-text" style={{ marginBottom: 16 }}>
                Ejecuta tu primera consulta en el Observatorio GEO o lanza un agente desde el chat
                para ver hallazgos con fuente y fecha aquí.
              </p>
              <div className="hero-cta" style={{ justifyContent: 'center', marginBottom: 0 }}>
                <Link to="/geo" className="btn btn-primary btn-pill">
                  Ir a GEO y Competencia
                </Link>
                <Link to="/chat" className="btn btn-secondary btn-pill">
                  Ir a Chat y Agentes
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid-2">
              <article className="card">
                <div className="eyebrow">
                  <Radar size={15} />
                  Observatorio GEO · Mapa de Ecos
                </div>
                {geoItems.length === 0 ? (
                  <p className="card-text">Sin consultas GEO registradas todavía.</p>
                ) : (
                  <ul className="dash-context-list">
                    {geoItems.slice(0, 3).map((item, idx) => (
                      <li key={item.id || idx}>
                        <strong>{item.consulta || item.prompt || 'Consulta GEO'}</strong>
                        <span className="hero-note">
                          {item.modelo || 'Modelo registrado'} ·{' '}
                          {formatDate(item.ejecutado_en || item.creado_en)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>

              <article className="card">
                <div className="eyebrow">
                  <Bot size={15} />
                  Ejecuciones recientes de agentes
                </div>
                {executions.length === 0 ? (
                  <p className="card-text">Sin ejecuciones de agentes registradas todavía.</p>
                ) : (
                  <ul className="dash-context-list">
                    {executions.slice(0, 3).map((ex) => (
                      <li key={ex.id}>
                        <strong>{ex.agente || ex.tipo_agente || 'Agente Órbita'}</strong>
                        <span className="hero-note">
                          Estado: {ex.estado || 'completado'} · {formatDate(ex.creado_en)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </div>
          )}
        </section>

        {/* Acceso rápido a Equipo y Roles (Admin) */}
        {isAdmin && (
          <section className="dash-section" aria-label="Gestión de equipo y roles">
            <div className="dash-section-head">
              <div>
                <div className="eyebrow">
                  <Users size={15} /> SOLO ADMINISTRADOR · EQUIPO Y ROLES
                </div>
                <h2 className="section-heading">Supervisión y gestión de equipo</h2>
                <p className="card-text">
                  Administra miembros, roles, carga de trabajo y actividad reciente de {orgName} desde la sección dedicada.
                </p>
              </div>
              <Link to="/equipo" className="btn btn-primary btn-pill">
                Gestionar equipo y roles <ArrowRight size={15} />
              </Link>
            </div>
          </section>
        )}

        {/* Equipo y permisos */}
        <section className="dash-section">
          <div className="eyebrow">
            <Users size={15} />
            GOBERNANZA Y RBAC
          </div>
          <h2 className="section-heading">Equipo y permisos</h2>
          <p className="section-sub" style={{ marginBottom: 20 }}>
            Sesión activa: <strong>{user?.nombre}</strong> ({user?.correo}) con rol{' '}
            <strong>{user?.rol}</strong> en <strong>{orgName}</strong>.
          </p>

          <div className="grid-4">
            {ROLE_DESCRIPTIONS.map((item) => {
              const isCurrent = user?.rol === item.role;
              return (
                <article
                  key={item.role}
                  className={`card dash-role-card ${isCurrent ? 'dash-role-active' : ''}`}
                >
                  <div className="card-step">
                    {isCurrent ? 'TU ROL ACTIVO' : item.role.toUpperCase()}
                  </div>
                  <h3 className="card-title">{item.label}</h3>
                  <p className="card-text">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
