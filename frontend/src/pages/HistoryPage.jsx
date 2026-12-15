import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Calendar,
  ArrowRight,
  ListTodo,
  Target,
  AlertTriangle,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, reportsApi } from '../services/api';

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

function isInWork(estado) {
  return ['activa', 'en_progreso', 'planificacion', 'pausada', 'borrador'].includes(estado);
}

function isCompleted(estado) {
  return estado === 'completada';
}

function getStatusPillClass(estado) {
  if (estado === 'activa' || estado === 'en_progreso') return 'status-pill status-pill-volt';
  if (estado === 'completada') return 'status-pill status-pill-emerald';
  return 'status-pill status-pill-lilac';
}

export default function HistoryPage() {
  const { user } = useAuth();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingReportId, setDeletingReportId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [campaigns, setCampaigns] = useState([]);
  const [detailsByCamp, setDetailsByCamp] = useState({});
  const [reports, setReports] = useState([]);

  const [tab, setTab] = useState('todas'); // 'todas' | 'en_trabajo' | 'completadas'
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;

    async function loadOperationalHistory() {
      setLoading(true);
      setError('');
      try {
        const [campRes, repRes] = await Promise.allSettled([
          campaignsApi.list(),
          reportsApi.list(),
        ]);

        if (!active) return;

        const campList =
          campRes.status === 'fulfilled'
            ? Array.isArray(campRes.value)
              ? campRes.value
              : campRes.value?.campanas || campRes.value?.items || []
            : [];
        const repList =
          repRes.status === 'fulfilled'
            ? Array.isArray(repRes.value)
              ? repRes.value
              : repRes.value?.informes || repRes.value?.items || []
            : [];

        setCampaigns(campList);
        setReports(repList);

        // Fetch real tasks, goals and alerts for each campaign
        const detailsMap = {};
        await Promise.all(
          campList.map(async (camp) => {
            const [tRes, gRes, aRes] = await Promise.allSettled([
              campaignsApi.listTasks(camp.id),
              campaignsApi.listGoals(camp.id),
              campaignsApi.listAlerts(camp.id),
            ]);

            const tasks =
              tRes.status === 'fulfilled'
                ? Array.isArray(tRes.value)
                  ? tRes.value
                  : tRes.value?.tareas || tRes.value?.items || []
                : [];
            const goals =
              gRes.status === 'fulfilled'
                ? Array.isArray(gRes.value)
                  ? gRes.value
                  : gRes.value?.metas || gRes.value?.items || []
                : [];
            const alerts =
              aRes.status === 'fulfilled'
                ? Array.isArray(aRes.value)
                  ? aRes.value
                  : aRes.value?.alertas || aRes.value?.items || []
                : [];

            detailsMap[camp.id] = { tasks, goals, alerts };
          })
        );

        if (!active) return;
        setDetailsByCamp(detailsMap);
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar el historial operativo.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOperationalHistory();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const inWork = campaigns.filter((c) => isInWork(c.estado)).length;
    const done = campaigns.filter((c) => isCompleted(c.estado)).length;
    const linkedReports = reports.filter((r) => Boolean(r.campana_id)).length;
    return {
      total: campaigns.length,
      inWork,
      done,
      linkedReports,
    };
  }, [campaigns, reports]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns
      .filter((c) => {
        if (tab === 'en_trabajo' && !isInWork(c.estado)) return false;
        if (tab === 'completadas' && !isCompleted(c.estado)) return false;
        if (q) {
          const haystack = `${c.nombre || ''} ${c.objetivo || ''} ${c.descripcion || ''} ${c.estado || ''}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.creado_en || 0) - new Date(a.creado_en || 0));
  }, [campaigns, tab, search]);

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* Cabecera editorial */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">
              {orgName} · TRAZABILIDAD OPERATIVA
            </div>
            <h1 className="dash-title">Historial Operativo de Campañas</h1>
            <p className="dash-subtitle">
              Consulta todas las campañas en trabajo y completadas con su avance real de tareas,
              metas KPI, alertas e informes entregables.
            </p>
          </div>
          <Link to="/campanas" className="btn btn-primary btn-pill">
            Gestionar en Campañas <ArrowRight size={16} />
          </Link>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {/* Tarjetas resumen con conteos reales */}
        <section className="grid-4" style={{ marginBottom: 28 }} aria-label="Resumen del historial operativo">
          <article className="geo-kpi-card geo-kpi-emerald">
            <div className="card-step" style={{ color: '#E6FF3A' }}>
              TOTAL CAMPAÑAS
            </div>
            <div className="dash-kpi-number">{loading ? '—' : counts.total}</div>
            <p className="geo-kpi-caption">Registradas en {orgName}</p>
          </article>

          <article className="geo-kpi-card geo-kpi-lilac">
            <div className="card-step" style={{ color: '#151519' }}>
              EN TRABAJO
            </div>
            <div className="dash-kpi-number">{loading ? '—' : counts.inWork}</div>
            <p className="geo-kpi-caption">Activas, en planificación, pausadas o borrador</p>
          </article>

          <article className="geo-kpi-card geo-kpi-paper stitch-camp-ink-border">
            <div className="card-step">LISTAS / COMPLETADAS</div>
            <div className="dash-kpi-number">{loading ? '—' : counts.done}</div>
            <p className="geo-kpi-caption">Campañas cerradas con trazabilidad</p>
          </article>

          <article className="geo-kpi-card geo-kpi-paper">
            <div className="card-step">INFORMES VINCULADOS</div>
            <div className="dash-kpi-number">{loading ? '—' : counts.linkedReports}</div>
            <p className="geo-kpi-caption">Entregables asociados a campañas</p>
          </article>
        </section>

        {/* Barra de pestañas y búsqueda */}
        <div className="audit-toolbar">
          <div className="camp-filter-tabs" style={{ marginBottom: 0 }} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'todas'}
              className={`camp-tab-pill ${tab === 'todas' ? 'active' : ''}`}
              onClick={() => setTab('todas')}
            >
              Todas ({counts.total})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'en_trabajo'}
              className={`camp-tab-pill ${tab === 'en_trabajo' ? 'active' : ''}`}
              onClick={() => setTab('en_trabajo')}
            >
              En trabajo ({counts.inWork})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'completadas'}
              className={`camp-tab-pill ${tab === 'completadas' ? 'active' : ''}`}
              onClick={() => setTab('completadas')}
            >
              Listas / Completadas ({counts.done})
            </button>
          </div>

          <div className="history-search-box" style={{ minWidth: 240 }}>
            <Search size={16} color="#47464B" />
            <input
              type="search"
              className="history-search-input"
              placeholder="Buscar campaña u objetivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Listado operativo de campañas */}
        {loading ? (
          <p className="hero-note">Cargando historial operativo de {orgName}...</p>
        ) : filteredCampaigns.length === 0 ? (
          <div className="card dash-empty">
            <h2 className="card-title">No hay campañas en esta vista</h2>
            <p className="card-text" style={{ marginBottom: 16 }}>
              Cambia el filtro de estado o crea una nueva campaña para registrar tareas, metas e
              informes entregables.
            </p>
            <Link to="/campanas" className="btn btn-primary btn-pill">
              Ir a Campañas <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="camp-cards-grid">
            {filteredCampaigns.map((camp) => {
              const detail = detailsByCamp[camp.id] || { tasks: [], goals: [], alerts: [] };
              const completedTasks = detail.tasks.filter((t) => t.completada).length;
              const pendingAlerts = detail.alerts.filter((a) => a.estado === 'pendiente').length;
              const campReports = reports.filter((r) => r.campana_id === camp.id);

              return (
                <article
                  key={camp.id}
                  className={
                    isCompleted(camp.estado)
                      ? 'geo-editorial-card'
                      : 'geo-editorial-card stitch-camp-ink-border'
                  }
                >
                  <div className="dash-camp-top">
                    <span className={getStatusPillClass(camp.estado)}>{camp.estado}</span>
                    <span className="dash-camp-date">
                      <Calendar size={13} />
                      {camp.fecha_fin
                        ? `${formatDate(camp.fecha_inicio)} — ${formatDate(camp.fecha_fin)}`
                        : formatDate(camp.fecha_inicio || camp.creado_en)}
                    </span>
                  </div>

                  <h2 className="stitch-camp-title">{camp.nombre}</h2>

                  {(camp.objetivo || camp.descripcion) && (
                    <p className="card-text" style={{ fontSize: '0.88rem' }}>
                      {camp.objetivo || camp.descripcion}
                    </p>
                  )}

                  {/* Indicadores reales de la campaña */}
                  <div className="audience-pills">
                    <span className="pill">
                      <ListTodo size={13} style={{ display: 'inline', marginRight: 5 }} />
                      Tareas: {completedTasks} / {detail.tasks.length}
                    </span>
                    <span className="pill">
                      <Target size={13} style={{ display: 'inline', marginRight: 5 }} />
                      Metas KPI: {detail.goals.length}
                    </span>
                    <span className={pendingAlerts > 0 ? 'pill pill-dato' : 'pill'}>
                      {pendingAlerts > 0 ? (
                        <AlertTriangle size={13} style={{ display: 'inline', marginRight: 5 }} />
                      ) : (
                        <CheckCircle2 size={13} style={{ display: 'inline', marginRight: 5 }} />
                      )}
                      Alertas pendientes: {pendingAlerts}
                    </span>
                    <span className="pill">
                      <FileText size={13} style={{ display: 'inline', marginRight: 5 }} />
                      Informes: {campReports.length}
                    </span>
                  </div>

                  {/* Entregables / informes vinculados a esta campaña */}
                  {campReports.length > 0 && (
                    <div className="stitch-tasks-panel">
                      <div className="card-step" style={{ marginBottom: 6 }}>
                        Informes entregables de campaña
                      </div>
                      <ul className="dash-context-list">
                        {campReports.slice(0, 3).map((rep) => (
                          <li key={rep.id} className="crud-list-row">
                            <div>
                              <strong>{rep.titulo || 'Informe de campaña'}</strong>
                              <span className="hero-note"> · {formatDate(rep.creado_en)}</span>
                            </div>
                            {canWrite && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                                disabled={deletingReportId === rep.id}
                                onClick={() => {
                                  setConfirmState({
                                    title: 'Eliminar informe',
                                    message: `¿Seguro que deseas eliminar el informe "${rep.titulo || 'Informe'}"?`,
                                    onConfirm: async () => {
                                      setConfirmLoading(true);
                                      setDeletingReportId(rep.id);
                                      try {
                                        await reportsApi.deleteReport(rep.id);
                                        setReports((prev) => prev.filter((r) => r.id !== rep.id));
                                        setConfirmState(null);
                                      } catch (err) {
                                        setError(err.message || 'No se pudo eliminar el informe.');
                                      } finally {
                                        setDeletingReportId(null);
                                        setConfirmLoading(false);
                                      }
                                    },
                                  });
                                }}
                              >
                                {deletingReportId === rep.id ? '...' : 'Eliminar'}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="geo-card-footer">
                    <span className="hero-note">
                      ID: {camp.id.slice(0, 8)}
                    </span>
                    <Link
                      to="/campanas"
                      className="btn btn-primary btn-pill"
                      style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                    >
                      Abrir en Campañas →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        loading={confirmLoading}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
      />
    </AppLayout>
  );
}
