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
import { campaignsApi, geoApi, agentsApi, organizationsApi } from '../services/api';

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

  // Admin-only team supervision state
  const [teamWorkload, setTeamWorkload] = useState([]);
  const [teamActivity, setTeamActivity] = useState([]);
  const [activityCampaignFilter, setActivityCampaignFilter] = useState('');
  const [teamActivityLoading, setTeamActivityLoading] = useState(false);
  const [teamAiLoading, setTeamAiLoading] = useState(false);
  const [teamAiResult, setTeamAiResult] = useState(null);
  const [teamAiError, setTeamAiError] = useState('');

  // Admin-only members CRUD state
  const [orgMembers, setOrgMembers] = useState([]);
  const [memberForm, setMemberForm] = useState({
    nombre: '',
    correo: '',
    password: '',
    rol: 'analista',
  });
  const [memberBusy, setMemberBusy] = useState('');
  const [memberError, setMemberError] = useState('');
  const [memberNotice, setMemberNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [campRes, geoRes, execRes, teamRes, actRes, memRes] = await Promise.allSettled([
          campaignsApi.list(),
          geoApi.getEchoMap(),
          agentsApi.listExecutions(),
          isAdmin ? campaignsApi.getTeamWorkload() : Promise.resolve(null),
          isAdmin ? campaignsApi.getTeamActivity() : Promise.resolve(null),
          isAdmin ? organizationsApi.listMembers() : Promise.resolve(null),
        ]);

        if (!active) return;

        if (isAdmin && teamRes.status === 'fulfilled' && teamRes.value) {
          setTeamWorkload(teamRes.value.miembros || []);
        }

        if (isAdmin && actRes.status === 'fulfilled' && actRes.value) {
          setTeamActivity(actRes.value.actividad || []);
        }

        if (isAdmin && memRes.status === 'fulfilled' && memRes.value) {
          setOrgMembers(memRes.value.items || []);
        }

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

  const handleAnalyzeTeamWorkload = async () => {
    if (!isAdmin || teamAiLoading) return;
    setTeamAiLoading(true);
    setTeamAiError('');
    setTeamAiResult(null);
    try {
      const res = await agentsApi.runTeamSupervision();
      setTeamAiResult(res?.resultado || res);
    } catch (err) {
      setTeamAiError(
        err.message || 'No se pudo analizar la carga del equipo con IA en este momento.'
      );
    } finally {
      setTeamAiLoading(false);
    }
  };

  const refreshTeamAdminData = async () => {
    const [memRes, workRes] = await Promise.allSettled([
      organizationsApi.listMembers(),
      campaignsApi.getTeamWorkload(),
    ]);
    if (memRes.status === 'fulfilled' && memRes.value) {
      setOrgMembers(memRes.value.items || []);
    }
    if (workRes.status === 'fulfilled' && workRes.value) {
      setTeamWorkload(workRes.value.miembros || []);
    }
  };

  const handleCreateMember = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setMemberBusy('create');
    setMemberError('');
    setMemberNotice('');
    try {
      await organizationsApi.createMember(memberForm);
      setMemberForm({ nombre: '', correo: '', password: '', rol: 'analista' });
      setMemberNotice('Miembro agregado correctamente a la organización.');
      await refreshTeamAdminData();
    } catch (err) {
      setMemberError(err.message || 'No se pudo agregar al miembro.');
    } finally {
      setMemberBusy('');
    }
  };

  const handleUpdateMember = async (targetUserId, payload) => {
    if (!isAdmin) return;
    setMemberBusy(targetUserId);
    setMemberError('');
    setMemberNotice('');
    try {
      await organizationsApi.updateMember(targetUserId, payload);
      setMemberNotice('Permisos del miembro actualizados.');
      await refreshTeamAdminData();
    } catch (err) {
      setMemberError(err.message || 'No se pudo actualizar el miembro.');
    } finally {
      setMemberBusy('');
    }
  };

  const handleDeleteMember = async (targetUserId, memberName) => {
    if (!isAdmin) return;
    setMemberBusy(targetUserId);
    setMemberError('');
    setMemberNotice('');
    try {
      await organizationsApi.deleteMember(targetUserId);
      setMemberNotice(`Se retiró la membresía de ${memberName}.`);
      await refreshTeamAdminData();
    } catch (err) {
      setMemberError(err.message || 'No se pudo retirar al miembro.');
    } finally {
      setMemberBusy('');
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

        {/* Supervisión de equipo (Admin) */}
        {isAdmin && (
          <section className="dash-section" aria-label="Supervisión de equipo">
            <div className="dash-section-head">
              <div>
                <div className="eyebrow">
                  <Users size={15} /> SUPERVISIÓN EJECUTIVA · SOLO ADMINISTRADOR
                </div>
                <h2 className="section-heading">Supervisión de equipo (Admin)</h2>
                <p className="card-text">
                  Carga real de campañas y tareas por miembro activo de {orgName}.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                disabled={teamAiLoading}
                onClick={handleAnalyzeTeamWorkload}
              >
                <Sparkles size={15} />
                {teamAiLoading ? 'Analizando equipo...' : 'Analizar carga del equipo con IA'}
              </button>
            </div>

            {teamAiError && (
              <div className="form-alert form-alert-error" role="alert">
                {teamAiError}
              </div>
            )}

            {teamWorkload.length === 0 ? (
              <div className="card dash-empty">
                <p className="card-text">No se encontraron miembros activos en la organización.</p>
              </div>
            ) : (
              <div className="grid-2" style={{ marginBottom: 18 }}>
                {teamWorkload.map((member) => (
                  <article key={member.usuario_id} className="geo-editorial-card">
                    <div className="dash-camp-top">
                      <strong>{member.nombre}</strong>
                      <span className="status-pill status-pill-lilac">{member.rol}</span>
                    </div>
                    <span className="hero-note">{member.correo}</span>
                    <div className="audience-pills">
                      <span className="pill">Campañas: {member.campanas.length}</span>
                      <span className="pill pill-dato">
                        Pendientes: {member.tareas.pendientes}
                      </span>
                      <span className="pill">Completadas: {member.tareas.completadas}</span>
                    </div>
                    {member.campanas.length > 0 && (
                      <p className="card-text" style={{ fontSize: '0.84rem' }}>
                        <strong>En:</strong>{' '}
                        {member.campanas.map((c) => `${c.nombre} (${c.estado})`).join(' · ')}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}

            {teamAiResult && (
              <div className="history-ai-box">
                <div className="login-roles-header">
                  <Sparkles size={16} color="#E6FF3A" />
                  <span className="login-roles-label">
                    DIAGNÓSTICO EJECUTIVO DE EQUIPO · REVISIÓN HUMANA REQUERIDA
                  </span>
                </div>
                <p className="login-roles-text">{teamAiResult.resumen_general}</p>
                {Array.isArray(teamAiResult.cuellos_de_botella) &&
                  teamAiResult.cuellos_de_botella.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div className="login-roles-label">CUELLOS DE BOTELLA</div>
                      <ul className="legal-list" style={{ color: '#F5F0E6', marginTop: 6 }}>
                        {teamAiResult.cuellos_de_botella.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                {Array.isArray(teamAiResult.recomendaciones) &&
                  teamAiResult.recomendaciones.length > 0 && (
                    <div>
                      <div className="login-roles-label">RECOMENDACIONES DE REASIGNACIÓN</div>
                      <ul className="legal-list" style={{ color: '#E6FF3A', marginTop: 6 }}>
                        {teamAiResult.recomendaciones.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}

            <div className="team-activity-block">
              <div className="team-activity-head">
                <div>
                  <h3 className="card-title" style={{ marginBottom: 2 }}>
                    Actividad reciente del equipo
                  </h3>
                  <p className="hero-note">
                    Línea de tiempo real de campañas, tareas, ejecuciones de IA y auditoría.
                  </p>
                </div>
                <select
                  aria-label="Filtrar actividad del equipo por campaña"
                  className="form-input team-activity-select"
                  value={activityCampaignFilter}
                  onChange={async (e) => {
                    const nextCampId = e.target.value;
                    setActivityCampaignFilter(nextCampId);
                    setTeamActivityLoading(true);
                    try {
                      const res = await campaignsApi.getTeamActivity(nextCampId || null);
                      setTeamActivity(res?.actividad || []);
                    } catch (_err) {
                      setTeamActivity([]);
                    } finally {
                      setTeamActivityLoading(false);
                    }
                  }}
                >
                  <option value="">Todas las campañas</option>
                  {campaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {teamActivityLoading ? (
                <p className="hero-note">Cargando actividad reciente...</p>
              ) : teamActivity.length === 0 ? (
                <p className="card-text">
                  No hay actividad registrada para este filtro todavía.
                </p>
              ) : (
                <ul className="team-activity-list">
                  {teamActivity.map((ev) => (
                    <li key={ev.id} className="team-activity-item">
                      <div className="team-activity-main">
                        <div className="team-activity-meta">
                          <strong>{ev.usuario_nombre}</strong>
                          <span className="status-pill status-pill-lilac">{ev.usuario_rol}</span>
                          {ev.campana_nombre && (
                            <span className="pill">{ev.campana_nombre}</span>
                          )}
                        </div>
                        <p className="card-text">{ev.descripcion}</p>
                      </div>
                      <span className="mono-cell team-activity-date">
                        {ev.fecha
                          ? new Date(ev.fecha).toLocaleString('es-CR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Gestión de equipo y roles (Admin CRUD) */}
            <div className="team-activity-block" style={{ marginTop: 20 }}>
              <div className="team-activity-head">
                <div>
                  <div className="eyebrow">SOLO ADMINISTRADOR · MEMBRESÍAS</div>
                  <h3 className="card-title" style={{ marginBottom: 2 }}>
                    Gestión de equipo y roles
                  </h3>
                  <p className="hero-note">
                    Agrega miembros, cambia su rol o activa/desactiva su acceso en {orgName}.
                  </p>
                </div>
              </div>

              {memberError && (
                <div className="form-alert form-alert-error" role="alert" style={{ marginBottom: 12 }}>
                  {memberError}
                </div>
              )}
              {memberNotice && (
                <div className="form-alert form-alert-success" role="status" style={{ marginBottom: 12 }}>
                  {memberNotice}
                </div>
              )}

              <form className="team-mgmt-form" onSubmit={handleCreateMember}>
                <div>
                  <label htmlFor="member-nombre" className="form-label">
                    Nombre
                  </label>
                  <input
                    id="member-nombre"
                    type="text"
                    className="form-input"
                    required
                    minLength={2}
                    placeholder="Ej. Ana Pérez"
                    value={memberForm.nombre}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, nombre: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-correo" className="form-label">
                    Correo
                  </label>
                  <input
                    id="member-correo"
                    type="email"
                    className="form-input"
                    required
                    placeholder="ana@empresa.com"
                    value={memberForm.correo}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, correo: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-password" className="form-label">
                    Contraseña inicial
                  </label>
                  <input
                    id="member-password"
                    type="password"
                    className="form-input"
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                    value={memberForm.password}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, password: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-rol" className="form-label">
                    Rol
                  </label>
                  <select
                    id="member-rol"
                    className="form-input"
                    value={memberForm.rol}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, rol: e.target.value }))}
                  >
                    <option value="administrador">Administrador</option>
                    <option value="analista">Analista</option>
                    <option value="cliente">Cliente</option>
                    <option value="auditor">Auditor</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  disabled={memberBusy === 'create'}
                >
                  {memberBusy === 'create' ? 'Agregando...' : 'Agregar miembro'}
                </button>
              </form>

              {orgMembers.length === 0 ? (
                <p className="card-text">No hay miembros registrados en esta organización.</p>
              ) : (
                <div className="audit-table-wrap" style={{ marginTop: 16 }}>
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Miembro</th>
                        <th>Rol</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgMembers.map((m) => {
                        const isSelf = m.usuario_id === user?.id;
                        const isRowBusy = memberBusy === m.usuario_id;
                        return (
                          <tr key={m.usuario_id}>
                            <td>
                              <strong>{m.nombre}</strong>
                              <div className="hero-note">{m.correo}</div>
                            </td>
                            <td>
                              <select
                                aria-label={`Rol de ${m.nombre}`}
                                className="form-input team-mgmt-role-select"
                                value={m.rol}
                                disabled={isSelf || isRowBusy}
                                onChange={(e) =>
                                  handleUpdateMember(m.usuario_id, { rol: e.target.value })
                                }
                              >
                                <option value="administrador">administrador</option>
                                <option value="analista">analista</option>
                                <option value="cliente">cliente</option>
                                <option value="auditor">auditor</option>
                              </select>
                            </td>
                            <td>
                              <span
                                className={
                                  m.activo
                                    ? 'status-pill status-pill-volt'
                                    : 'status-pill status-pill-lilac'
                                }
                              >
                                {m.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              <div className="team-mgmt-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                  disabled={isSelf || isRowBusy}
                                  onClick={() =>
                                    handleUpdateMember(m.usuario_id, { activo: !m.activo })
                                  }
                                >
                                  {m.activo ? 'Desactivar' : 'Activar'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                  disabled={isSelf || isRowBusy}
                                  onClick={() => handleDeleteMember(m.usuario_id, m.nombre)}
                                >
                                  Quitar
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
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
