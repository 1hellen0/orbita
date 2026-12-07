import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Target,
  Activity,
  ListTodo,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, agentsApi } from '../services/api';

const STATES = ['borrador', 'planificacion', 'activa', 'pausada', 'completada'];

function getStatusPillClass(estado) {
  if (estado === 'activa') return 'status-pill status-pill-volt';
  if (estado === 'borrador' || estado === 'planificacion') return 'status-pill status-pill-lilac';
  return 'status-pill status-pill-emerald';
}

export default function CampaignsPage() {
  const { user } = useAuth();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [campaigns, setCampaigns] = useState([]);
  const [statusFilter, setStatusFilter] = useState('todas');
  const [selectedId, setSelectedId] = useState(null);

  // Detail state
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Forms
  const [newCampName, setNewCampName] = useState('');
  const [newCampState, setNewCampState] = useState('planificacion');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newGoalMetric, setNewGoalMetric] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newMetricName, setNewMetricName] = useState('');
  const [newMetricVal, setNewMetricVal] = useState('');
  const [advisorMode, setAdvisorMode] = useState('previo_lanzamiento');

  const [busy, setBusy] = useState('');
  const [aiResult, setAiResult] = useState(null);

  const loadCampaigns = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await campaignsApi.list();
      const list = Array.isArray(res) ? res : res?.campanas || res?.items || [];
      setCampaigns(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las campañas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const filteredCampaigns = useMemo(() => {
    if (statusFilter === 'todas') return campaigns;
    return campaigns.filter((c) => c.estado === statusFilter);
  }, [campaigns, statusFilter]);

  const selectedCampaign = useMemo(() => {
    if (!filteredCampaigns.length) return null;
    return filteredCampaigns.find((c) => c.id === selectedId) || filteredCampaigns[0];
  }, [filteredCampaigns, selectedId]);

  const loadDetail = async (campId) => {
    if (!campId) return;
    setLoadingDetail(true);
    setAiResult(null);
    try {
      const [tRes, gRes, mRes, aRes] = await Promise.allSettled([
        campaignsApi.listTasks(campId),
        campaignsApi.listGoals(campId),
        campaignsApi.listMetrics(campId),
        campaignsApi.listAlerts(campId),
      ]);
      setTasks(
        tRes.status === 'fulfilled'
          ? Array.isArray(tRes.value)
            ? tRes.value
            : tRes.value?.tareas || tRes.value?.items || []
          : []
      );
      setGoals(
        gRes.status === 'fulfilled'
          ? Array.isArray(gRes.value)
            ? gRes.value
            : gRes.value?.metas || gRes.value?.items || []
          : []
      );
      setMetrics(
        mRes.status === 'fulfilled'
          ? Array.isArray(mRes.value)
            ? mRes.value
            : mRes.value?.metricas || mRes.value?.items || []
          : []
      );
      setAlerts(
        aRes.status === 'fulfilled'
          ? Array.isArray(aRes.value)
            ? aRes.value
            : aRes.value?.alertas || aRes.value?.items || []
          : []
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (selectedCampaign?.id) {
      loadDetail(selectedCampaign.id);
    }
  }, [selectedCampaign?.id]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!canWrite || !newCampName.trim()) return;
    setBusy('create-camp');
    setError('');
    setNotice('');
    try {
      const res = await campaignsApi.create({
        nombre: newCampName.trim(),
        estado: newCampState,
      });
      const created = res?.campana || res;
      setNewCampName('');
      setNotice('Campaña creada correctamente.');
      await loadCampaigns();
      if (created?.id) setSelectedId(created.id);
    } catch (err) {
      setError(err.message || 'No se pudo crear la campaña.');
    } finally {
      setBusy('');
    }
  };

  const handleUpdateState = async (nextState) => {
    if (!canWrite || !selectedCampaign) return;
    setBusy('update-state');
    setError('');
    setNotice('');
    try {
      await campaignsApi.update(selectedCampaign.id, { estado: nextState });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === selectedCampaign.id ? { ...c, estado: nextState } : c))
      );
      setNotice(`Estado actualizado a "${nextState}".`);
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el estado.');
    } finally {
      setBusy('');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!canWrite || !selectedCampaign || !newTaskTitle.trim()) return;
    setBusy('add-task');
    setError('');
    try {
      await campaignsApi.createTask(selectedCampaign.id, { titulo: newTaskTitle.trim() });
      setNewTaskTitle('');
      await loadDetail(selectedCampaign.id);
    } catch (err) {
      setError(err.message || 'No se pudo agregar la tarea.');
    } finally {
      setBusy('');
    }
  };

  const handleToggleTask = async (task) => {
    if (!canWrite || !selectedCampaign) return;
    setBusy(`task-${task.id}`);
    try {
      await campaignsApi.updateTask(selectedCampaign.id, task.id, {
        completada: !task.completada,
      });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completada: !t.completada } : t))
      );
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la tarea.');
    } finally {
      setBusy('');
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!canWrite || !selectedCampaign || !newGoalMetric.trim() || !newGoalTarget) return;
    setBusy('add-goal');
    setError('');
    try {
      await campaignsApi.createGoal(selectedCampaign.id, {
        nombre_metrica: newGoalMetric.trim(),
        valor_objetivo: Number(newGoalTarget),
      });
      setNewGoalMetric('');
      setNewGoalTarget('');
      await loadDetail(selectedCampaign.id);
    } catch (err) {
      setError(err.message || 'No se pudo crear la meta KPI.');
    } finally {
      setBusy('');
    }
  };

  const handleAddMetric = async (e) => {
    e.preventDefault();
    if (!canWrite || !selectedCampaign || !newMetricName.trim() || !newMetricVal) return;
    setBusy('add-metric');
    setError('');
    try {
      await campaignsApi.createMetric(selectedCampaign.id, {
        nombre_metrica: newMetricName.trim(),
        valor: Number(newMetricVal),
      });
      setNewMetricName('');
      setNewMetricVal('');
      await loadDetail(selectedCampaign.id);
    } catch (err) {
      setError(err.message || 'No se pudo registrar la métrica.');
    } finally {
      setBusy('');
    }
  };

  const handleUpdateAlert = async (alertId, estado) => {
    if (!canWrite) return;
    setBusy(`alert-${alertId}`);
    setError('');
    try {
      await campaignsApi.updateAlertStatus(alertId, estado);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, estado } : a)));
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la alerta.');
    } finally {
      setBusy('');
    }
  };

  const handleRunAgent = async (slug, extra = {}) => {
    if (!canWrite || !selectedCampaign) return;
    setBusy(`agent-${slug}`);
    setError('');
    setAiResult(null);
    try {
      const res = await agentsApi.runAgent(slug, {
        campana_id: selectedCampaign.id,
        ...extra,
      });
      const out = res?.resultado || res;
      setAiResult({
        slug,
        text: out?.resumen || (typeof out === 'string' ? out : JSON.stringify(out, null, 2)),
      });
      if (slug === 'campaign-monitor') {
        await loadDetail(selectedCampaign.id);
      }
    } catch (err) {
      setError(
        err.message || `No se pudo ejecutar el agente ${slug} (verifica GEMINI_API_KEY en backend).`
      );
    } finally {
      setBusy('');
    }
  };

  return (
    <AppLayout>
      <div className="container dash-container">
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName}</div>
            <h1 className="dash-title">Campañas, Metas y Alertas</h1>
            <p className="dash-subtitle">
              Gestiona el ciclo completo de tus campañas, compara métricas contra metas KPI y
              coordina tareas y asistentes de IA.
            </p>
          </div>
          {!canWrite && (
            <span className="readonly-badge">
              <Lock size={14} /> Modo solo lectura ({user?.rol})
            </span>
          )}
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

        <div className="history-grid">
          {/* Columna izquierda: filtro + lista + crear */}
          <aside className="chat-sidebar">
            <div className="card" style={{ background: '#EFE9DC' }}>
              <div className="form-field" style={{ marginBottom: 14 }}>
                <label htmlFor="camp-status-filter" className="form-label">
                  Filtrar por estado
                </label>
                <select
                  id="camp-status-filter"
                  className="form-input"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="todas">Todas ({campaigns.length})</option>
                  {STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <p className="hero-note">Cargando campañas...</p>
              ) : filteredCampaigns.length === 0 ? (
                <p className="card-text">No hay campañas con este filtro.</p>
              ) : (
                <div className="history-list">
                  {filteredCampaigns.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`history-list-item ${selectedCampaign?.id === c.id ? 'active' : ''}`}
                      onClick={() => setSelectedId(c.id)}
                    >
                      <div className="history-item-top">
                        <span className={getStatusPillClass(c.estado)}>{c.estado}</span>
                      </div>
                      <strong className="history-item-title">{c.nombre}</strong>
                    </button>
                  ))}
                </div>
              )}

              {canWrite && (
                <form className="geo-subform" style={{ marginTop: 18 }} onSubmit={handleCreateCampaign}>
                  <div className="card-step">Nueva campaña</div>
                  <input
                    type="text"
                    required
                    minLength={2}
                    className="form-input"
                    placeholder="Nombre de la campaña..."
                    value={newCampName}
                    onChange={(e) => setNewCampName(e.target.value)}
                  />
                  <div className="geo-inline-form">
                    <select
                      className="form-input"
                      value={newCampState}
                      onChange={(e) => setNewCampState(e.target.value)}
                    >
                      {STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={busy === 'create-camp'}
                    >
                      <Plus size={15} /> Crear
                    </button>
                  </div>
                </form>
              )}
            </div>
          </aside>

          {/* Columna derecha: Detalle de campaña */}
          <section className="chat-sidebar">
            {!selectedCampaign ? (
              <div className="card dash-empty">
                <h2 className="card-title">Selecciona o crea una campaña</h2>
                <p className="card-text">
                  Aquí verás sus tareas, metas KPI, métricas, alertas y asistentes de IA.
                </p>
              </div>
            ) : (
              <>
                <div className="card">
                  <div className="history-detail-head">
                    <div>
                      <div className="eyebrow">CAMPAÑA SELECCIONADA</div>
                      <h2 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 0 }}>
                        {selectedCampaign.nombre}
                      </h2>
                    </div>
                    {canWrite ? (
                      <select
                        aria-label="Cambiar estado de campaña"
                        className="form-input"
                        style={{ width: 'auto' }}
                        value={selectedCampaign.estado}
                        disabled={busy === 'update-state'}
                        onChange={(e) => handleUpdateState(e.target.value)}
                      >
                        {STATES.map((st) => (
                          <option key={st} value={st}>
                            Estado: {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={getStatusPillClass(selectedCampaign.estado)}>
                        {selectedCampaign.estado}
                      </span>
                    )}
                  </div>

                  {loadingDetail ? (
                    <p className="hero-note" style={{ marginTop: 14 }}>
                      Cargando detalle de la campaña...
                    </p>
                  ) : (
                    <div className="camp-blocks">
                      {/* Bloque 1: Tareas */}
                      <div className="camp-block">
                        <div className="eyebrow">
                          <ListTodo size={14} /> Tareas ({tasks.length})
                        </div>
                        {tasks.length === 0 ? (
                          <p className="card-text">Sin tareas registradas.</p>
                        ) : (
                          <ul className="dash-task-list">
                            {tasks.map((task) => (
                              <li key={task.id} className="dash-task-item">
                                <label className="dash-task-label">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(task.completada)}
                                    disabled={!canWrite || busy === `task-${task.id}`}
                                    onChange={() => handleToggleTask(task)}
                                  />
                                  <span className={task.completada ? 'task-done' : ''}>
                                    {task.titulo}
                                  </span>
                                </label>
                              </li>
                            ))}
                          </ul>
                        )}
                        {canWrite && (
                          <form className="geo-inline-form" onSubmit={handleAddTask}>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Nueva tarea..."
                              value={newTaskTitle}
                              onChange={(e) => setNewTaskTitle(e.target.value)}
                            />
                            <button
                              type="submit"
                              className="btn btn-primary"
                              disabled={busy === 'add-task'}
                            >
                              <Plus size={15} />
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Bloque 2: Metas KPI, Métricas y Alertas */}
                      <div className="camp-block">
                        <div className="eyebrow">
                          <Target size={14} /> Metas KPI ({goals.length}) y Métricas ({metrics.length})
                        </div>
                        <div className="grid-2">
                          <div>
                            <div className="card-step">Metas</div>
                            {goals.length === 0 ? (
                              <p className="card-text">Sin metas definidas.</p>
                            ) : (
                              <ul className="dash-context-list">
                                {goals.map((g) => (
                                  <li key={g.id}>
                                    <strong>{g.nombre_metrica}</strong>
                                    <span className="hero-note">Objetivo: {g.valor_objetivo}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {canWrite && (
                              <form className="geo-inline-form" onSubmit={handleAddGoal}>
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="Métrica (ej. clics)"
                                  value={newGoalMetric}
                                  onChange={(e) => setNewGoalMetric(e.target.value)}
                                />
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ maxWidth: 100 }}
                                  placeholder="Meta"
                                  value={newGoalTarget}
                                  onChange={(e) => setNewGoalTarget(e.target.value)}
                                />
                                <button
                                  type="submit"
                                  className="btn btn-primary"
                                  disabled={busy === 'add-goal'}
                                >
                                  <Plus size={15} />
                                </button>
                              </form>
                            )}
                          </div>

                          <div>
                            <div className="card-step">Métricas registradas</div>
                            {metrics.length === 0 ? (
                              <p className="card-text">Sin métricas registradas.</p>
                            ) : (
                              <ul className="dash-context-list">
                                {metrics.map((m) => (
                                  <li key={m.id}>
                                    <strong>
                                      {m.nombre_metrica}: {m.valor}
                                    </strong>
                                    <span className="hero-note">
                                      Fuente: {m.fuente || 'manual'}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {canWrite && (
                              <form className="geo-inline-form" onSubmit={handleAddMetric}>
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="Métrica"
                                  value={newMetricName}
                                  onChange={(e) => setNewMetricName(e.target.value)}
                                />
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ maxWidth: 100 }}
                                  placeholder="Valor"
                                  value={newMetricVal}
                                  onChange={(e) => setNewMetricVal(e.target.value)}
                                />
                                <button
                                  type="submit"
                                  className="btn btn-primary"
                                  disabled={busy === 'add-metric'}
                                >
                                  <Plus size={15} />
                                </button>
                              </form>
                            )}
                          </div>
                        </div>

                        {/* Alertas */}
                        <div style={{ marginTop: 18 }}>
                          <div className="eyebrow">
                            <AlertTriangle size={14} /> Alertas ({alerts.length})
                          </div>
                          {alerts.length === 0 ? (
                            <p className="card-text">
                              <CheckCircle2
                                size={14}
                                style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }}
                              />
                              Sin alertas disparadas para esta campaña.
                            </p>
                          ) : (
                            <div className="geo-query-list">
                              {alerts.map((a) => (
                                <div key={a.id} className="geo-query-item">
                                  <div>
                                    <strong>{a.mensaje || a.tipo || 'Alerta de desviación'}</strong>
                                    <div className="hero-note">Estado: {a.estado}</div>
                                  </div>
                                  {canWrite && a.estado !== 'resuelta' && (
                                    <div className="dash-section-links">
                                      {a.estado === 'pendiente' && (
                                        <button
                                          type="button"
                                          className="btn btn-secondary"
                                          style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                          disabled={busy === `alert-${a.id}`}
                                          onClick={() => handleUpdateAlert(a.id, 'vista')}
                                        >
                                          Marcar vista
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="btn btn-primary"
                                        style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                        disabled={busy === `alert-${a.id}`}
                                        onClick={() => handleUpdateAlert(a.id, 'resuelta')}
                                      >
                                        Resolver
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bloque 3: Asistentes IA de campaña */}
                      {canWrite && (
                        <div className="history-ai-box">
                          <div className="login-roles-header">
                            <Sparkles size={16} color="#E6FF3A" />
                            <span className="login-roles-label">
                              ASISTENTES IA DE CAMPAÑA (SUJETOS A REVISIÓN HUMANA)
                            </span>
                          </div>
                          <div className="camp-ai-actions">
                            <button
                              type="button"
                              className="btn btn-volt btn-pill"
                              disabled={Boolean(busy)}
                              onClick={() => handleRunAgent('audience')}
                            >
                              {busy === 'agent-audience' ? 'Ejecutando...' : 'Agente 2 · Audiencia'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-lilac btn-pill"
                              disabled={Boolean(busy)}
                              onClick={() => handleRunAgent('campaign-monitor')}
                            >
                              <Activity size={14} />
                              {busy === 'agent-campaign-monitor'
                                ? 'Monitoreando...'
                                : 'Agente 6 · Monitor KPI'}
                            </button>
                            <div className="camp-advisor-group">
                              <select
                                aria-label="Modo del asesor estratégico"
                                className="form-input"
                                style={{ width: 'auto' }}
                                value={advisorMode}
                                onChange={(e) => setAdvisorMode(e.target.value)}
                              >
                                <option value="previo_lanzamiento">Previo lanzamiento</option>
                                <option value="resultados">Resultados</option>
                                <option value="contingencia">Contingencia</option>
                              </select>
                              <button
                                type="button"
                                className="btn btn-volt btn-pill"
                                disabled={Boolean(busy)}
                                onClick={() =>
                                  handleRunAgent('strategy-advisor', { modo: advisorMode })
                                }
                              >
                                {busy === 'agent-strategy-advisor'
                                  ? 'Analizando...'
                                  : 'Agente 8 · Asesor'}
                              </button>
                            </div>
                          </div>

                          {aiResult && (
                            <div style={{ marginTop: 14 }}>
                              <div className="login-roles-label" style={{ marginBottom: 4 }}>
                                RESULTADO ({aiResult.slug})
                              </div>
                              <p
                                className="login-roles-text"
                                style={{ whiteSpace: 'pre-line', marginBottom: 0 }}
                              >
                                {aiResult.text}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
