import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Target,
  Activity,
  ListTodo,
  Radar,
  MessageSquare,
  SlidersHorizontal,
  Shield,
  X,
  Download,
  Bookmark,
  Globe,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import PilotAdGraphic from '../components/PilotAdGraphic';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, agentsApi } from '../services/api';

const STATES = ['borrador', 'planificacion', 'activa', 'pausada', 'completada'];

const DEFAULT_PILOT_FORM = {
  contexto_texto: '',
  estilo_diseno: '',
  nombre: '',
  objetivo: '',
  audiencia: '',
  marca_o_producto: '',
  canales: 'Instagram, LinkedIn, Blog / GEO',
  presupuesto: '',
  duracion_dias: 30,
};

const STYLE_INSPIRATION_CHIPS = [
  { label: 'Minimalista', value: 'Minimalista blanco limpio tipo Apple / revista editorial' },
  { label: 'Editorial Lujo', value: 'Editorial de lujo en negro, crema y acentos dorados' },
  { label: 'Neón / Retro', value: 'Retro neón años 80 con tonos magenta, cian y alto contraste' },
  { label: 'Vibrante / Tropical', value: 'Tropical colorido, luz solar natural y tonos vibrantes' },
  { label: '3D Futurista', value: 'Render 3D futurista con vidrio translúcido e iluminación estudio' },
];

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_e) {
    return fallback;
  }
}

// Borrador del Piloto Visual: clave fija. El valor lleva el id del usuario para que
// una cuenta nunca vea el borrador de otra en el mismo navegador.
const PILOT_BUILDER_STORAGE_KEY = 'orbita_pilot_builder_state_v1';

function readPilotBuilderState(usuarioId) {
  if (!usuarioId) return null;
  const saved = readStoredJson(PILOT_BUILDER_STORAGE_KEY, null);
  if (!saved || typeof saved !== 'object' || saved.usuario_id !== usuarioId) return null;
  return saved;
}

function writePilotBuilderState(state) {
  try {
    localStorage.setItem(PILOT_BUILDER_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (_e) {
    return false;
  }
}

function clearPilotBuilderState() {
  try {
    localStorage.removeItem(PILOT_BUILDER_STORAGE_KEY);
  } catch (_e) {
    // ignore
  }
}

function isUpcoming(estado) {
  return estado === 'borrador' || estado === 'planificacion';
}

function isFinished(estado) {
  return estado === 'completada' || estado === 'cancelada';
}

function extractAiRecommendations(out) {
  if (!out) return [];
  const rawList =
    out.acciones ||
    out.recomendaciones ||
    out.proximos_pasos ||
    out.sugerencias ||
    out.plan_contingencia ||
    null;

  if (Array.isArray(rawList) && rawList.length > 0) {
    return rawList
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          return (item.titulo || item.accion || item.descripcion || item.paso || '').trim();
        }
        return '';
      })
      .filter(Boolean);
  }

  const text = out.resumen || (typeof out === 'string' ? out : '');
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length >= 6)
    .slice(0, 5);
}

export default function CampaignsPage() {
  const { user } = useAuth();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const canViewAudit = user?.rol === 'administrador' || user?.rol === 'auditor';
  const orgName = user?.organizacion_nombre || 'Mi organización';
  const pilotUserId = user?.id || null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [campaigns, setCampaigns] = useState([]);
  const [tasksByCamp, setTasksByCamp] = useState({});
  const [tab, setTab] = useState('todas'); // 'todas' | 'por_lanzar' | 'activas' | 'finalizadas'
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Selected campaign detail panel
  const [selectedId, setSelectedId] = useState(null);
  const [goals, setGoals] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [savedPilotAnalysis, setSavedPilotAnalysis] = useState(null);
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
  const [addedRecs, setAddedRecs] = useState({});

  // Visual Campaign Pilot Builder state. Se restaura de forma síncrona desde la clave fija
  // `orbita_pilot_builder_state_v1` (ligada al id del usuario), se guarda en cada cambio
  // y solo se borra con "Limpiar borrador".
  const [showPilotBuilder, setShowPilotBuilder] = useState(() =>
    Boolean(readPilotBuilderState(pilotUserId)?.showPilotBuilder)
  );
  const [pilotForm, setPilotForm] = useState(() => ({
    ...DEFAULT_PILOT_FORM,
    ...(readPilotBuilderState(pilotUserId)?.pilotForm || {}),
  }));
  const [pilotDraft, setPilotDraft] = useState(() => readPilotBuilderState(pilotUserId)?.pilotDraft || null);
  const [pilotLoading, setPilotLoading] = useState(false);
  const [pilotSaving, setPilotSaving] = useState(false);
  const [activeChannelPreview, setActiveChannelPreview] = useState(
    () => readPilotBuilderState(pilotUserId)?.activeChannelPreview || 'instagram'
  );
  const pilotSvgRef = useRef(null);
  // Tras "Limpiar borrador" no se vuelve a escribir el estado en el mismo ciclo de render.
  const skipPilotWriteRef = useRef(false);

  useEffect(() => {
    if (!pilotUserId) return;
    if (skipPilotWriteRef.current) {
      skipPilotWriteRef.current = false;
      return;
    }
    const state = {
      version: 1,
      usuario_id: pilotUserId,
      showPilotBuilder,
      pilotForm,
      pilotDraft,
      activeChannelPreview,
    };
    const saved = writePilotBuilderState(state);
    if (!saved && pilotDraft?.pieza_visual?.imagen_ia_url) {
      // Si la imagen base64 supera la cuota de localStorage, se guarda el resto sin la imagen.
      writePilotBuilderState({
        ...state,
        pilotDraft: {
          ...pilotDraft,
          pieza_visual: { ...pilotDraft.pieza_visual, imagen_ia_url: null },
        },
      });
    }
  }, [pilotUserId, showPilotBuilder, pilotForm, pilotDraft, activeChannelPreview]);

  const loadCampaigns = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await campaignsApi.list();
      const list = Array.isArray(res) ? res : res?.campanas || res?.items || [];
      setCampaigns(list);

      // Load real tasks for all campaigns so cards show real checkboxes and pending counts
      const taskMap = {};
      await Promise.all(
        list.map(async (c) => {
          try {
            const tRes = await campaignsApi.listTasks(c.id);
            taskMap[c.id] = Array.isArray(tRes) ? tRes : tRes?.tareas || tRes?.items || [];
          } catch (_e) {
            taskMap[c.id] = [];
          }
        })
      );
      setTasksByCamp(taskMap);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las campañas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const counts = useMemo(() => {
    return {
      todas: campaigns.length,
      por_lanzar: campaigns.filter((c) => isUpcoming(c.estado)).length,
      activas: campaigns.filter((c) => c.estado === 'activa').length,
      finalizadas: campaigns.filter((c) => isFinished(c.estado)).length,
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    if (tab === 'por_lanzar') return campaigns.filter((c) => isUpcoming(c.estado));
    if (tab === 'activas') return campaigns.filter((c) => c.estado === 'activa');
    if (tab === 'finalizadas') return campaigns.filter((c) => isFinished(c.estado));
    return campaigns;
  }, [campaigns, tab]);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedId) || null,
    [campaigns, selectedId]
  );

  const loadDetail = async (campId) => {
    if (!campId) return;
    setLoadingDetail(true);
    setAiResult(null);
    setSavedPilotAnalysis(null);
    try {
      const [tRes, gRes, mRes, aRes, anRes] = await Promise.allSettled([
        campaignsApi.listTasks(campId),
        campaignsApi.listGoals(campId),
        campaignsApi.listMetrics(campId),
        campaignsApi.listAlerts(campId),
        campaignsApi.listAnalysis(campId),
      ]);
      if (tRes.status === 'fulfilled') {
        const tList = Array.isArray(tRes.value)
          ? tRes.value
          : tRes.value?.tareas || tRes.value?.items || [];
        setTasksByCamp((prev) => ({ ...prev, [campId]: tList }));
      }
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
      if (anRes.status === 'fulfilled') {
        const anList = Array.isArray(anRes.value)
          ? anRes.value
          : anRes.value?.items || [];
        const pilotEntry = anList.find(
          (a) =>
            a.tipo === 'piloto_visual' &&
            a.recomendaciones &&
            (a.recomendaciones.pieza_visual || a.recomendaciones.resumen_piloto)
        );
        setSavedPilotAnalysis(pilotEntry || null);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    }
  }, [selectedId]);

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
      setShowCreateForm(false);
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

  const handleToggleTask = async (campId, task) => {
    if (!canWrite) return;
    setBusy(`task-${task.id}`);
    try {
      const nextDone = !task.completada;
      await campaignsApi.updateTask(campId, task.id, { completada: nextDone });
      setTasksByCamp((prev) => ({
        ...prev,
        [campId]: (prev[campId] || []).map((t) =>
          t.id === task.id ? { ...t, completada: nextDone } : t
        ),
      }));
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
    setAddedRecs({});
    try {
      const res = await agentsApi.runAgent(slug, {
        campana_id: selectedCampaign.id,
        ...extra,
      });
      const out = res?.resultado || res;
      const isActionableAgent = slug === 'campaign-monitor' || slug === 'strategy-advisor';
      setAiResult({
        slug,
        text: out?.resumen || (typeof out === 'string' ? out : JSON.stringify(out, null, 2)),
        recommendations: isActionableAgent ? extractAiRecommendations(out) : [],
      });
      if (slug === 'campaign-monitor') {
        await loadDetail(selectedCampaign.id);
      }
    } catch (err) {
      setError(
        err.message || `No se pudo ejecutar el agente ${slug} (verifica la clave de IA en backend).`
      );
    } finally {
      setBusy('');
    }
  };

  const handleAddRecommendationAsTask = async (recText, idx) => {
    if (!canWrite || !selectedCampaign || addedRecs[idx]) return;
    setBusy(`rec-${idx}`);
    setError('');
    try {
      await campaignsApi.createTask(selectedCampaign.id, {
        titulo: recText.slice(0, 180),
      });
      setAddedRecs((prev) => ({ ...prev, [idx]: true }));
      await loadDetail(selectedCampaign.id);
    } catch (err) {
      setError(err.message || 'No se pudo añadir la recomendación como tarea.');
    } finally {
      setBusy('');
    }
  };

  const handleGeneratePilot = async (e) => {
    e.preventDefault();
    if (!canWrite || pilotLoading) return;
    setPilotLoading(true);
    setError('');
    setNotice('');
    setPilotDraft(null);
    removeStoredKey(pilotDraftKey);
    try {
      const channelsArr = pilotForm.canales
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const payload = {
        canales: channelsArr,
        presupuesto: pilotForm.presupuesto ? Number(pilotForm.presupuesto) : null,
        duracion_dias: Number(pilotForm.duracion_dias) || 30,
      };
      const hasContexto = Boolean(pilotForm.contexto_texto.trim());
      if (hasContexto) {
        payload.contexto_texto = pilotForm.contexto_texto.trim();
      }
      if (pilotForm.estilo_diseno.trim()) {
        payload.estilo_diseno = pilotForm.estilo_diseno.trim();
      }
      if (!hasContexto) {
        if (pilotForm.nombre.trim()) payload.nombre = pilotForm.nombre.trim();
        if (pilotForm.objetivo.trim()) payload.objetivo = pilotForm.objetivo.trim();
        if (pilotForm.audiencia.trim()) payload.audiencia = pilotForm.audiencia.trim();
        if (pilotForm.marca_o_producto.trim()) {
          payload.marca_o_producto = pilotForm.marca_o_producto.trim();
        }
      }

      const res = await agentsApi.generateCampaignPilot(payload);
      const baseDraft = res?.resultado || res;
      const draft = {
        ...baseDraft,
        _modelo_texto: res?.model || res?.provider || 'deepseek-chat',
      };
      setPilotDraft(draft);
      const firstChannel = String(draft?.resumen_piloto?.canales_recomendados?.[0] || '').toLowerCase();
      if (firstChannel.includes('facebook')) {
        setActiveChannelPreview('facebook');
      } else if (firstChannel.includes('web') || firstChannel.includes('blog') || firstChannel.includes('landing')) {
        setActiveChannelPreview('web');
      } else {
        setActiveChannelPreview('instagram');
      }
    } catch (err) {
      setError(
        err.message ||
          'No se pudo generar el Piloto Visual con IA (verifica la clave de IA en backend).'
      );
    } finally {
      setPilotLoading(false);
    }
  };

  const handleDownloadPilotPng = () => {
    const svgEl = pilotSvgRef.current;
    if (!svgEl) return;
    const vb = svgEl.viewBox?.baseVal;
    const width = vb?.width || 720;
    const height = vb?.height || 900;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            const slug = (pilotDraft?.resumen_piloto?.titulo || 'piloto-orbita')
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 48);
            a.href = pngUrl;
            a.download = `${slug || 'piloto-orbita'}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(pngUrl);
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('No se pudo exportar la imagen PNG desde el navegador.');
    };
    img.src = url;
  };

  // Único punto que borra el borrador del piloto (botón "Limpiar borrador").
  const handleResetPilotDraft = () => {
    skipPilotWriteRef.current = true;
    setPilotForm({ ...DEFAULT_PILOT_FORM });
    setPilotDraft(null);
    setActiveChannelPreview('instagram');
    clearPilotBuilderState();
  };

  const handleCommitPilot = async () => {
    if (!canWrite || !pilotDraft || pilotSaving) return;
    setPilotSaving(true);
    setError('');
    setNotice('');
    try {
      const effectiveTitle =
        pilotDraft.resumen_piloto?.titulo || pilotForm.nombre.trim() || 'Piloto Visual Órbita';
      const effectiveObj =
        pilotForm.objetivo.trim() ||
        pilotDraft.resumen_piloto?.propuesta_valor ||
        'Campaña generada desde investigación IA';
      const effectiveAudience = pilotForm.audiencia.trim() || 'Audiencia digital interesada';
      const res = await campaignsApi.commitPilot({
        nombre: effectiveTitle,
        objetivo: effectiveObj,
        publico_objetivo: effectiveAudience,
        descripcion: pilotDraft.resumen_piloto?.propuesta_valor || effectiveObj,
        presupuesto: pilotForm.presupuesto ? Number(pilotForm.presupuesto) : null,
        metas_proyectadas: pilotDraft.metas_proyectadas || [],
        cronograma_tareas: pilotDraft.cronograma_tareas || [],
        consultas_geo_iniciales: pilotDraft.consultas_geo_iniciales || [],
        canales: pilotForm.canales
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        pieza_visual: pilotDraft.pieza_visual || null,
        resumen_piloto: pilotDraft.resumen_piloto || null,
      });
      setShowPilotBuilder(false);
      handleResetPilotDraft();
      setNotice(
        `Piloto "${res?.campaign?.nombre || 'Campaña'}" guardado en PostgreSQL con ${res?.goals?.length || 0} metas, ${res?.tasks?.length || 0} tareas y ${res?.geo_queries?.length || 0} consultas GEO.`
      );
      await loadCampaigns();
      if (res?.campaign?.id) {
        setSelectedId(res.campaign.id);
      }
    } catch (err) {
      setError(err.message || 'No se pudo guardar el piloto en la base de datos.');
    } finally {
      setPilotSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* 1. Cabecera */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName}</div>
            <h1 className="dash-title">Campañas</h1>
            <p className="dash-subtitle">
              Organiza tus lanzamientos, completa tareas pendientes y controla metas KPI, alertas e
              inteligencia artificial desde un solo lugar.
            </p>
          </div>
          <div className="dash-header-actions">
            {!canWrite && (
              <span className="readonly-badge">
                <Lock size={14} /> Solo lectura ({user?.rol})
              </span>
            )}
            {canViewAudit && (
              <Link to="/auditoria" className="btn btn-secondary btn-pill">
                <Shield size={15} /> Ver auditoría
              </Link>
            )}
            <Link to="/chat" className="btn btn-secondary btn-pill">
              <MessageSquare size={15} /> Planificar en chat
            </Link>
            {canWrite && (
              <>
                <button
                  type="button"
                  className="btn btn-lilac btn-pill"
                  onClick={() => setShowPilotBuilder((prev) => !prev)}
                >
                  <Sparkles size={16} /> Crear Piloto Visual con IA
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  onClick={() => setShowCreateForm((prev) => !prev)}
                >
                  <Plus size={16} /> Nueva campaña
                </button>
              </>
            )}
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

        {/* Constructor Visual de Piloto de Campaña con IA */}
        {canWrite && showPilotBuilder && (
          <section className="card pilot-builder-panel" aria-label="Constructor Visual de Piloto">
            <div className="history-detail-head" style={{ paddingBottom: 12, marginBottom: 16 }}>
              <div>
                <div className="eyebrow">
                  <Sparkles size={14} /> CONSTRUCTOR VISUAL DE PILOTO · AGENTE IA
                </div>
                <h2 className="section-heading" style={{ fontSize: '1.6rem', marginBottom: 0 }}>
                  Diseña tu piloto antes de guardarlo en PostgreSQL
                </h2>
              </div>
              <button
                type="button"
                className="qr-modal-close"
                aria-label="Cerrar constructor de piloto"
                onClick={() => setShowPilotBuilder(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form className="contact-form" onSubmit={handleGeneratePilot}>
              <div className="form-field pilot-context-field">
                <label htmlFor="pilot-contexto" className="form-label">
                  Pega aquí el texto o investigación previa de la IA (opcional)
                </label>
                <textarea
                  id="pilot-contexto"
                  rows={4}
                  className="form-input pilot-context-textarea"
                  placeholder="Ej. Pega aquí el análisis o las ofertas encontradas en /chat (precios, cuotas, promociones, beneficios) y pulsa Generar Piloto Visual directamente..."
                  value={pilotForm.contexto_texto}
                  onChange={(e) =>
                    setPilotForm((p) => ({ ...p, contexto_texto: e.target.value }))
                  }
                />
                <span className="hero-note">
                  Si pegas contexto aquí, los demás campos pasan a ser opcionales y la IA extraerá
                  automáticamente ofertas, precios, titular y beneficios reales.
                </span>
              </div>

              <div className="form-field">
                <label htmlFor="pilot-estilo-diseno" className="form-label">
                  Estilo visual y diseño deseado (opcional)
                </label>
                <input
                  id="pilot-estilo-diseno"
                  type="text"
                  maxLength={500}
                  className="form-input"
                  placeholder="Ej: Minimalista blanco tipo revista, Retro neón 80s, Lujo dorado y negro, Tropical colorido, 3D futurista..."
                  value={pilotForm.estilo_diseno || ''}
                  onChange={(e) =>
                    setPilotForm((p) => ({ ...p, estilo_diseno: e.target.value }))
                  }
                />
                <div className="audience-pills" style={{ marginTop: 6 }}>
                  {STYLE_INSPIRATION_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      className="pill"
                      style={{
                        cursor: 'pointer',
                        color: '#151519',
                        background:
                          pilotForm.estilo_diseno === chip.value
                            ? 'var(--amarillo-voltio)'
                            : 'var(--papel-calido)',
                        border: '1px solid var(--tinta-oscura)',
                      }}
                      onClick={() =>
                        setPilotForm((p) => ({ ...p, estilo_diseno: chip.value }))
                      }
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="pilot-nombre" className="form-label">
                    Nombre de la campaña {pilotForm.contexto_texto.trim() ? '' : '*'}
                  </label>
                  <input
                    id="pilot-nombre"
                    type="text"
                    required={!pilotForm.contexto_texto.trim()}
                    minLength={2}
                    className="form-input"
                    placeholder="Ej. Temporada Verde 2026"
                    value={pilotForm.nombre}
                    onChange={(e) => setPilotForm((p) => ({ ...p, nombre: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="pilot-marca" className="form-label">
                    Marca o producto
                  </label>
                  <input
                    id="pilot-marca"
                    type="text"
                    className="form-input"
                    placeholder="Ej. EcoLodge Arenal"
                    value={pilotForm.marca_o_producto}
                    onChange={(e) =>
                      setPilotForm((p) => ({ ...p, marca_o_producto: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="pilot-objetivo" className="form-label">
                    Objetivo principal {pilotForm.contexto_texto.trim() ? '' : '*'}
                  </label>
                  <input
                    id="pilot-objetivo"
                    type="text"
                    required={!pilotForm.contexto_texto.trim()}
                    minLength={3}
                    className="form-input"
                    placeholder="Ej. Incrementar reservas directas en 25%"
                    value={pilotForm.objetivo}
                    onChange={(e) => setPilotForm((p) => ({ ...p, objetivo: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="pilot-audiencia" className="form-label">
                    Audiencia objetivo {pilotForm.contexto_texto.trim() ? '' : '*'}
                  </label>
                  <input
                    id="pilot-audiencia"
                    type="text"
                    required={!pilotForm.contexto_texto.trim()}
                    minLength={2}
                    className="form-input"
                    placeholder="Ej. Viajeros conscientes en Costa Rica y EE. UU."
                    value={pilotForm.audiencia}
                    onChange={(e) => setPilotForm((p) => ({ ...p, audiencia: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="pilot-canales" className="form-label">
                    Canales (separados por coma)
                  </label>
                  <input
                    id="pilot-canales"
                    type="text"
                    className="form-input"
                    value={pilotForm.canales}
                    onChange={(e) => setPilotForm((p) => ({ ...p, canales: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="pilot-presupuesto" className="form-label">
                    Presupuesto estimado (USD)
                  </label>
                  <input
                    id="pilot-presupuesto"
                    type="number"
                    min="0"
                    className="form-input"
                    placeholder="Ej. 1200"
                    value={pilotForm.presupuesto}
                    onChange={(e) => setPilotForm((p) => ({ ...p, presupuesto: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  disabled={pilotLoading}
                >
                  <Sparkles size={15} />
                  {pilotLoading ? 'Generando piloto visual...' : 'Generar Piloto Visual'}
                </button>
                {(pilotDraft ||
                  pilotForm.contexto_texto ||
                  pilotForm.estilo_diseno ||
                  pilotForm.nombre ||
                  pilotForm.objetivo) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-pill"
                    style={{ fontSize: '0.82rem', padding: '8px 14px' }}
                    onClick={handleResetPilotDraft}
                  >
                    Limpiar borrador
                  </button>
                )}
              </div>
            </form>

            {pilotDraft && (
              <div className="pilot-preview-wrap">
                <div className="pilot-preview-grid">
                  {/* Mockup visual interactivo por canal (Instagram, Facebook, Página Web) + descarga PNG */}
                  <div className="pilot-mockup-card">
                    <div className="pilot-mockup-bar">
                      <span>VISTA PREVIA POR CANAL</span>
                      <button
                        type="button"
                        className="btn btn-volt btn-pill"
                        style={{ padding: '6px 14px', fontSize: '0.78rem' }}
                        onClick={handleDownloadPilotPng}
                      >
                        <Download size={14} /> Descargar imagen (.png)
                      </button>
                    </div>

                    <div className="pilot-channel-tabs" role="tablist" aria-label="Canales de vista previa">
                      {[
                        { key: 'instagram', label: 'Instagram' },
                        { key: 'facebook', label: 'Facebook' },
                        { key: 'web', label: 'Página Web' },
                      ].map((ch) => (
                        <button
                          key={ch.key}
                          type="button"
                          role="tab"
                          aria-selected={activeChannelPreview === ch.key}
                          className={`pilot-channel-tab ${activeChannelPreview === ch.key ? 'active' : ''}`}
                          onClick={() => setActiveChannelPreview(ch.key)}
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const pv = pilotDraft.pieza_visual || {};
                      const brandName = pv.marca_visible || 'Órbita';
                      const brandInitial = brandName.trim().charAt(0).toUpperCase() || 'O';
                      const brandSlug =
                        brandName
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '')
                          .slice(0, 24) || 'orbita';

                      if (activeChannelPreview === 'instagram') {
                        return (
                          <div className="channel-mock-frame channel-mock-ig">
                            <div className="channel-mock-head">
                              <div className="channel-mock-user">
                                <span className="channel-mock-avatar">{brandInitial}</span>
                                <div>
                                  <strong>{brandName}</strong>
                                  <span>Publicidad</span>
                                </div>
                              </div>
                              <span className="channel-mock-dots" aria-hidden="true">•••</span>
                            </div>

                            <div className="pilot-svg-frame" style={{ padding: 0, background: 'transparent' }}>
                              <PilotAdGraphic
                                ref={pilotSvgRef}
                                pieza={pv}
                                formatoOverride="Post IG 4:5"
                              />
                            </div>

                            <div className="channel-ig-cta-bar">
                              <span>{pv.cta || 'Explorar propuesta'}</span>
                              <span>›</span>
                            </div>

                            <div className="channel-ig-actions">
                              <span>♡ &nbsp; 💬 &nbsp; ✈️</span>
                              <Bookmark size={16} />
                            </div>

                            <div className="channel-mock-caption">
                              <strong>{brandName}</strong> {pv.copy_redes}
                            </div>
                          </div>
                        );
                      }

                      if (activeChannelPreview === 'facebook') {
                        return (
                          <div className="channel-mock-frame channel-mock-fb">
                            <div className="channel-mock-head">
                              <div className="channel-mock-user">
                                <span className="channel-mock-avatar fb">{brandInitial}</span>
                                <div>
                                  <strong>{brandName}</strong>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    Publicidad · <Globe size={11} />
                                  </span>
                                </div>
                              </div>
                              <span className="channel-mock-dots" aria-hidden="true">•••</span>
                            </div>

                            <p className="channel-fb-copy">{pv.copy_redes}</p>

                            <div className="pilot-svg-frame" style={{ padding: 0, background: 'transparent' }}>
                              <PilotAdGraphic
                                ref={pilotSvgRef}
                                pieza={pv}
                                formatoOverride="Banner Web 16:9"
                              />
                            </div>

                            <div className="channel-fb-linkbar">
                              <div>
                                <div className="channel-fb-domain">{brandSlug}.com</div>
                                <strong className="channel-fb-title">{pv.titular_principal}</strong>
                              </div>
                              <span className="channel-fb-cta">{pv.cta || 'Ver más'}</span>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="channel-mock-frame channel-mock-web">
                          <div className="channel-web-chrome">
                            <div className="channel-web-dots" aria-hidden="true">
                              <span />
                              <span />
                              <span />
                            </div>
                            <div className="channel-web-url">
                              https://www.{brandSlug}.com/campana
                            </div>
                          </div>

                          <div className="channel-web-nav">
                            <strong>{brandName}</strong>
                            <span>Inicio · Ofertas · Contacto</span>
                          </div>

                          <div className="pilot-svg-frame" style={{ padding: 0, background: 'transparent' }}>
                            <PilotAdGraphic
                              ref={pilotSvgRef}
                              pieza={pv}
                              formatoOverride="Banner Web 16:9"
                            />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="pilot-swatches">
                      {(pilotDraft.pieza_visual?.paleta_colores || []).map((hex, i) => (
                        <span key={i} className="pilot-swatch-item">
                          <span
                            className="pilot-swatch-dot"
                            style={{ backgroundColor: hex }}
                            aria-hidden="true"
                          />
                          {hex}
                        </span>
                      ))}
                    </div>

                    <div
                      className="mono-cell"
                      style={{
                        fontSize: '0.7rem',
                        color: 'rgba(245, 240, 230, 0.78)',
                        lineHeight: 1.4,
                      }}
                    >
                      IA Texto: {pilotDraft._modelo_texto || 'deepseek-chat'} · IA Imagen:{' '}
                      {pilotDraft.pieza_visual?.imagen_ia_modelo ||
                        '@cf/black-forest-labs/flux-1-schnell'}{' '}
                      ({pilotDraft.pieza_visual?.imagen_ia_estado || 'ok'})
                    </div>
                  </div>

                  {/* Derecha: KPIs proyectados + Timeline + Consultas GEO */}
                  <div className="pilot-details-col">
                    <div>
                      <div className="card-step">Metas KPI proyectadas</div>
                      <div className="pilot-kpi-grid">
                        {(pilotDraft.metas_proyectadas || []).map((g, i) => (
                          <div key={i} className="pilot-kpi-mini">
                            <span className="mono-cell">{g.nombre_kpi}</span>
                            <strong>
                              {g.valor_objetivo} {g.unidad}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="card-step">Cronograma visual de tareas</div>
                      <ol className="pilot-timeline">
                        {(pilotDraft.cronograma_tareas || []).map((t, i) => (
                          <li key={i} className="pilot-timeline-item">
                            <span className="status-pill status-pill-lilac">
                              Día {t.dias_desde_inicio}
                            </span>
                            <div>
                              <strong>{t.titulo}</strong>
                              {t.descripcion && <p className="hero-note">{t.descripcion}</p>}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div>
                      <div className="card-step">Consultas GEO iniciales</div>
                      <ul className="dash-context-list">
                        {(pilotDraft.consultas_geo_iniciales || []).map((q, i) => (
                          <li key={i}>
                            <strong>“{q.prompt_texto}”</strong>
                            <span className="hero-note">{q.plataforma_objetivo}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="pilot-commit-bar">
                  <span className="hero-note">
                    Revisión humana requerida · Se creará la campaña con sus metas, tareas y
                    consultas GEO en una sola transacción.
                  </span>
                  <button
                    type="button"
                    className="btn btn-volt btn-pill"
                    disabled={pilotSaving}
                    onClick={handleCommitPilot}
                  >
                    {pilotSaving
                      ? 'Guardando en Base de Datos...'
                      : 'Guardar Piloto en Base de Datos'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Formulario desplegable + Nueva campaña */}
        {canWrite && showCreateForm && (
          <form className="card camp-create-drawer" onSubmit={handleCreateCampaign}>
            <div className="history-detail-head" style={{ paddingBottom: 12, marginBottom: 14 }}>
              <div className="card-step" style={{ marginBottom: 0 }}>
                CREAR NUEVA CAMPAÑA
              </div>
              <button
                type="button"
                className="qr-modal-close"
                aria-label="Cerrar formulario"
                onClick={() => setShowCreateForm(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="camp-create-row">
              <input
                type="text"
                required
                minLength={2}
                className="form-input"
                placeholder="Nombre de la campaña (ej. Temporada Verde 2026)"
                value={newCampName}
                onChange={(e) => setNewCampName(e.target.value)}
              />
              <select
                className="form-input"
                style={{ maxWidth: 200 }}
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
                className="btn btn-primary btn-pill"
                disabled={busy === 'create-camp'}
              >
                {busy === 'create-camp' ? 'Creando...' : 'Guardar campaña'}
              </button>
            </div>
          </form>
        )}

        {/* 2. Barra de filtros en tabs pill */}
        <div className="camp-filter-tabs" role="tablist" aria-label="Filtrar campañas">
          {[
            { key: 'todas', label: `Todas (${counts.todas})` },
            { key: 'por_lanzar', label: `Por lanzar (${counts.por_lanzar})` },
            { key: 'activas', label: `Activas (${counts.activas})` },
            { key: 'finalizadas', label: `Finalizadas (${counts.finalizadas})` },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`camp-tab-pill ${tab === item.key ? 'active' : ''}`}
              onClick={() => setTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* 3. Grid de tarjetas en 2 columnas (Stitch) */}
        {loading ? (
          <p className="hero-note">Cargando campañas de {orgName}...</p>
        ) : filteredCampaigns.length === 0 ? (
          <div className="card dash-empty">
            <h2 className="card-title">No hay campañas en esta categoría</h2>
            <p className="card-text">
              Cambia el filtro o crea una nueva campaña para comenzar a registrar tareas y metas.
            </p>
          </div>
        ) : (
          <div className="camp-cards-grid">
            {filteredCampaigns.map((camp) => {
              const campTasks = tasksByCamp[camp.id] || [];
              const pendingTasks = campTasks.filter((t) => !t.completada).length;
              const isActive = camp.estado === 'activa';
              const upcoming = isUpcoming(camp.estado);
              const finished = isFinished(camp.estado);

              let cardClass = 'stitch-camp-card stitch-camp-paper';
              let badgeClass = 'status-pill status-pill-neutral';
              let badgeText = camp.estado;

              if (isActive) {
                cardClass = 'stitch-camp-card stitch-camp-emerald';
                badgeClass = 'status-pill status-pill-volt';
                badgeText = 'Activa';
              } else if (upcoming && pendingTasks > 0) {
                cardClass = 'stitch-camp-card stitch-camp-paper stitch-camp-ink-border';
                badgeClass = 'status-pill status-pill-volt';
                badgeText = `${pendingTasks} pendiente${pendingTasks === 1 ? '' : 's'}`;
              } else if (upcoming) {
                cardClass = 'stitch-camp-card stitch-camp-paper';
                badgeClass = 'status-pill status-pill-lilac';
                badgeText = 'Tareas completas';
              } else if (finished) {
                cardClass = 'stitch-camp-card stitch-camp-paper';
                badgeClass = 'status-pill status-pill-neutral';
                badgeText = 'Finalizada';
              }

              return (
                <article key={camp.id} className={cardClass}>
                  <div className="dash-camp-top">
                    <span className={badgeClass}>{badgeText}</span>
                    <span className={isActive ? 'stitch-meta-light' : 'dash-camp-date'}>
                      {camp.estado}
                    </span>
                  </div>

                  <h2 className={`stitch-camp-title ${isActive ? 'text-light' : ''}`}>
                    {camp.nombre}
                  </h2>

                  <div className={`stitch-tasks-panel ${isActive ? 'stitch-tasks-dark' : ''}`}>
                    <div
                      className="card-step"
                      style={{ color: isActive ? '#E6FF3A' : undefined, marginBottom: 8 }}
                    >
                      Tareas ({campTasks.length})
                    </div>
                    {campTasks.length === 0 ? (
                      <p className={isActive ? 'stitch-text-light' : 'card-text'}>
                        Sin tareas registradas todavía.
                      </p>
                    ) : (
                      <ul className="dash-task-list">
                        {campTasks.slice(0, 4).map((task) => (
                          <li key={task.id}>
                            <label className="dash-task-label">
                              <input
                                type="checkbox"
                                checked={Boolean(task.completada)}
                                disabled={!canWrite || busy === `task-${task.id}`}
                                onChange={() => handleToggleTask(camp.id, task)}
                              />
                              <span
                                className={
                                  task.completada
                                    ? 'task-done'
                                    : isActive
                                      ? 'stitch-text-light'
                                      : ''
                                }
                              >
                                {task.titulo}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="stitch-camp-actions">
                    <div className="stitch-quick-links">
                      <Link
                        to="/geo"
                        className={isActive ? 'stitch-link-light' : 'inline-link'}
                      >
                        <Radar size={13} style={{ display: 'inline', marginRight: 4 }} />
                        GEO
                      </Link>
                      <Link
                        to="/chat"
                        className={isActive ? 'stitch-link-light' : 'inline-link'}
                      >
                        <MessageSquare size={13} style={{ display: 'inline', marginRight: 4 }} />
                        Chat
                      </Link>
                    </div>

                    <button
                      type="button"
                      className={
                        isActive ? 'btn btn-volt btn-pill' : 'btn btn-primary btn-pill'
                      }
                      style={{ padding: '7px 14px', fontSize: '0.8rem' }}
                      onClick={() => setSelectedId(camp.id)}
                    >
                      <SlidersHorizontal size={14} />
                      Gestionar metas, métricas e IA
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Panel de detalle de la campaña seleccionada (Metas KPI, Métricas, Alertas, Agentes 2, 6, 8) */}
        {selectedCampaign && (
          <section className="card camp-detail-panel" aria-label="Detalle de campaña seleccionada">
            <div className="history-detail-head">
              <div>
                <div className="eyebrow">PANEL DE GESTIÓN · CAMPAÑA SELECCIONADA</div>
                <h2 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 0 }}>
                  {selectedCampaign.nombre}
                </h2>
              </div>
              <div className="dash-header-actions">
                {canWrite && (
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
                )}
                <button
                  type="button"
                  className="qr-modal-close"
                  aria-label="Cerrar panel de detalle"
                  onClick={() => setSelectedId(null)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {loadingDetail ? (
              <p className="hero-note" style={{ marginTop: 14 }}>
                Cargando metas, métricas, alertas y tareas...
              </p>
            ) : (
              <div className="camp-blocks">
                {savedPilotAnalysis && (
                  <div className="camp-block" style={{ background: 'var(--surface-low)' }}>
                    <div className="eyebrow">
                      <Sparkles size={14} /> Piloto Visual guardado en PostgreSQL
                    </div>
                    <p className="card-text" style={{ marginBottom: 10 }}>
                      <strong>
                        {savedPilotAnalysis.recomendaciones?.resumen_piloto?.titulo ||
                          selectedCampaign.nombre}
                      </strong>
                      {savedPilotAnalysis.resumen ? ` — ${savedPilotAnalysis.resumen}` : ''}
                    </p>
                    {savedPilotAnalysis.recomendaciones?.pieza_visual && (
                      <div style={{ maxWidth: 320, marginBottom: 12 }}>
                        <PilotAdGraphic
                          pieza={savedPilotAnalysis.recomendaciones.pieza_visual}
                        />
                      </div>
                    )}
                    {canWrite && (
                      <button
                        type="button"
                        className="btn btn-lilac btn-pill"
                        style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                        onClick={() => {
                          const rec = savedPilotAnalysis.recomendaciones || {};
                          setPilotDraft({
                            resumen_piloto: rec.resumen_piloto || {
                              titulo: selectedCampaign.nombre,
                              propuesta_valor: selectedCampaign.objetivo || savedPilotAnalysis.resumen || '',
                              canales_recomendados: rec.canales || [],
                            },
                            pieza_visual: rec.pieza_visual || null,
                            metas_proyectadas: goals.map((g) => ({
                              nombre_kpi: g.nombre_metrica,
                              valor_objetivo: Number(g.valor_objetivo) || 0,
                              unidad: g.unidad || 'unidades',
                            })),
                            cronograma_tareas: (tasksByCamp[selectedCampaign.id] || []).map((t) => ({
                              titulo: t.titulo,
                              descripcion: t.descripcion || '',
                              prioridad: 'media',
                              dias_desde_inicio: 1,
                            })),
                            consultas_geo_iniciales: [],
                          });
                          setShowPilotBuilder(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <Sparkles size={14} /> Abrir vista previa en Constructor Visual
                      </button>
                    )}
                  </div>
                )}

                {/* Tareas */}
                <div className="camp-block">
                  <div className="eyebrow">
                    <ListTodo size={14} /> Agregar tarea a {selectedCampaign.nombre}
                  </div>
                  {canWrite && (
                    <form className="geo-inline-form" onSubmit={handleAddTask}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Título de la nueva tarea..."
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={busy === 'add-task'}
                      >
                        <Plus size={15} /> Agregar
                      </button>
                    </form>
                  )}
                </div>

                {/* Metas KPI, Métricas y Alertas */}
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
                      <div className="card-step">Métricas observadas</div>
                      {metrics.length === 0 ? (
                        <p className="card-text">Sin métricas registradas.</p>
                      ) : (
                        <ul className="dash-context-list">
                          {metrics.map((m) => (
                            <li key={m.id}>
                              <strong>
                                {m.nombre_metrica}: {m.valor}
                              </strong>
                              <span className="hero-note">Fuente: {m.fuente || 'manual'}</span>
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

                {/* Asistentes IA */}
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
                          style={{ whiteSpace: 'pre-line', marginBottom: 12 }}
                        >
                          {aiResult.text}
                        </p>

                        {aiResult.recommendations && aiResult.recommendations.length > 0 && (
                          <div className="ia-rec-list">
                            <div className="login-roles-label">
                              ACCIONES SUGERIDAS · CONVERTIR EN TAREAS
                            </div>
                            {aiResult.recommendations.map((rec, idx) => {
                              const isAdded = Boolean(addedRecs[idx]);
                              return (
                                <div key={idx} className="ia-rec-item">
                                  <span className="stitch-text-light">{rec}</span>
                                  <button
                                    type="button"
                                    className={
                                      isAdded
                                        ? 'btn btn-lilac btn-pill'
                                        : 'btn btn-volt btn-pill'
                                    }
                                    style={{ padding: '5px 12px', fontSize: '0.76rem', flexShrink: 0 }}
                                    disabled={isAdded || busy === `rec-${idx}`}
                                    onClick={() => handleAddRecommendationAsTask(rec, idx)}
                                  >
                                    {isAdded
                                      ? '✓ Añadida'
                                      : busy === `rec-${idx}`
                                        ? 'Añadiendo...'
                                        : 'Añadir a tareas'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </AppLayout>
  );
}
