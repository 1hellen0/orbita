import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Send,
  Radar,
  History,
  BookmarkPlus,
  Sparkles,
  Lock,
  MessageSquare,
  ListPlus,
  Check,
  Trash2,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, conversationsApi, agentsApi, reportsApi } from '../services/api';

const SUGGESTED_PROMPTS = [
  '¿Qué aprendizajes dejaron nuestras campañas anteriores?',
  '¿Qué métricas están por debajo de la meta y qué contingencia conviene revisar?',
  '¿Qué señales recientes de demanda y competencia destacan en nuestro sector?',
  'Resume los hallazgos disponibles con sus fuentes para compartir con el equipo.',
];

function formatContextEntry(item) {
  if (item == null) return null;
  if (typeof item === 'string') {
    const trimmed = item.trim();
    return trimmed ? { label: trimmed } : null;
  }
  if (typeof item === 'object') {
    const label =
      item.titulo ||
      item.nombre ||
      item.resumen_observado ||
      item.resumen ||
      item.texto ||
      item.evidencia ||
      item.url_fuente ||
      item.url ||
      null;
    const url = item.url_fuente || item.url || null;
    if (label) {
      const suffix = item.estado ? ` (${item.estado})` : '';
      return { label: `${label}${suffix}`, url };
    }
    const pairs = Object.entries(item)
      .filter(([, v]) => v != null && typeof v !== 'object')
      .map(([k, v]) => `${k}: ${v}`);
    return pairs.length > 0 ? { label: pairs.join(' · '), url } : null;
  }
  return { label: String(item) };
}

function cleanMarkdownText(text) {
  return String(text || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .trim();
}

// Texto seguro para mostrar: nunca "[object Object]".
function toDisplayText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return cleanMarkdownText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(toDisplayText).filter(Boolean).join('\n');
  if (typeof value === 'object') {
    for (const key of ['texto', 'text', 'resumen', 'descripcion', 'titulo']) {
      if (value[key] !== undefined) {
        const t = toDisplayText(value[key]);
        if (t) return t;
      }
    }
    try {
      return JSON.stringify(value);
    } catch (_e) {
      return '';
    }
  }
  return '';
}

function normalizeContextItems(rawContext) {
  if (!rawContext) return [];
  let ctx = rawContext;
  if (typeof ctx === 'string') {
    const trimmed = ctx.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        ctx = JSON.parse(trimmed);
      } catch (_e) {
        return [{ label: trimmed }];
      }
    } else {
      return [{ label: trimmed }];
    }
  }

  if (Array.isArray(ctx)) {
    return ctx.map(formatContextEntry).filter(Boolean);
  }

  if (typeof ctx === 'object') {
    const items = [];
    if (Array.isArray(ctx.campanas_consultadas)) {
      ctx.campanas_consultadas.forEach((c) => {
        const formatted = formatContextEntry(c);
        if (formatted) items.push({ ...formatted, label: `Campaña: ${formatted.label}` });
      });
    }
    if (Array.isArray(ctx.hallazgos_consultados)) {
      ctx.hallazgos_consultados.forEach((h) => {
        const formatted = formatContextEntry(h);
        if (formatted) items.push(formatted);
      });
    }
    if (Array.isArray(ctx.fuentes_observadas)) {
      ctx.fuentes_observadas.forEach((f) => {
        const formatted = formatContextEntry(f);
        if (formatted) items.push(formatted);
      });
    }
    if (items.length > 0) return items;

    const single = formatContextEntry(ctx);
    return single ? [single] : [];
  }

  return [];
}

export default function ChatPage() {
  const { user } = useAuth();
  const isAuditor = user?.rol === 'auditor';
  const canUseAgents = user?.rol === 'administrador' || user?.rol === 'analista';
  // Guardar informes: solo administrador y analista (la API responde 403 a otros roles).
  const canSaveReport = user?.rol === 'administrador' || user?.rol === 'analista';
  const canChat = !isAuditor;
  const orgName = user?.organizacion_nombre || 'Mi organización';
  const orgScope = user?.organizacion_id || 'default';
  const activeConvStorageKey = `orbita_chat_active_conv_${orgScope}`;
  const draftInputStorageKey = `orbita_chat_draft_${orgScope}`;

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(() => {
    try {
      return localStorage.getItem(`orbita_chat_active_conv_${user?.organizacion_id || 'default'}`) || null;
    } catch (_e) {
      return null;
    }
  });
  const [messages, setMessages] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [mode, setMode] = useState(() => (canUseAgents ? 'market' : 'chat')); // 'market' (Agente 1 + Tavily) | 'chat' (Agente 7)
  const [input, setInput] = useState(() => {
    try {
      return localStorage.getItem(`orbita_chat_draft_${user?.organizacion_id || 'default'}`) || '';
    } catch (_e) {
      return '';
    }
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [savingReportId, setSavingReportId] = useState(null);

  // IA-to-Workflow: Convert AI response to campaign task
  const [taskDraftMsgId, setTaskDraftMsgId] = useState(null);
  const [taskDraftCampId, setTaskDraftCampId] = useState('');
  const [taskDraftTitle, setTaskDraftTitle] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [savedTaskMsgIds, setSavedTaskMsgIds] = useState({});
  const [convToDelete, setConvToDelete] = useState(null);
  const [deletingConv, setDeletingConv] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoadingInit(true);
      setError('');
      try {
        const [campRes, convRes] = await Promise.allSettled([
          campaignsApi.list(),
          conversationsApi.list(),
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

        setCampaigns(campList);
        if (campList.length > 0) {
          setSelectedCampaignId(campList[0].id);
        }
        setConversations(convList);
        if (convList.length > 0) {
          let preferredId = null;
          try {
            const savedId = localStorage.getItem(activeConvStorageKey);
            if (savedId && convList.some((c) => c.id === savedId)) {
              preferredId = savedId;
            }
          } catch (_e) {
            preferredId = null;
          }
          setActiveConvId(preferredId || convList[0].id);
        } else {
          setActiveConvId(null);
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar el Asistente Órbita.');
      } finally {
        if (active) setLoadingInit(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [activeConvStorageKey]);

  useEffect(() => {
    try {
      if (activeConvId) {
        localStorage.setItem(activeConvStorageKey, activeConvId);
      }
    } catch (_e) {
      // ignore storage errors
    }
  }, [activeConvId, activeConvStorageKey]);

  useEffect(() => {
    try {
      if (input) {
        localStorage.setItem(draftInputStorageKey, input);
      } else {
        localStorage.removeItem(draftInputStorageKey);
      }
    } catch (_e) {
      // ignore storage errors
    }
  }, [input, draftInputStorageKey]);

  useEffect(() => {
    let active = true;
    async function loadMessages() {
      if (!activeConvId) {
        setMessages([]);
        return;
      }
      setLoadingMsgs(true);
      try {
        const res = await conversationsApi.listMessages(activeConvId);
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.mensajes || res?.items || [];
        setMessages(list);
      } catch (err) {
        if (active) setError(err.message || 'No se pudieron cargar los mensajes.');
      } finally {
        if (active) setLoadingMsgs(false);
      }
    }

    loadMessages();
    return () => {
      active = false;
    };
  }, [activeConvId]);

  const handleNewConversation = async () => {
    if (!canChat) return;
    setError('');
    setInfoNotice('');
    try {
      const payload = {
        titulo: `Conversación ${new Date().toLocaleDateString('es-CR')}`,
        ...(selectedCampaignId ? { campana_id: selectedCampaignId } : {}),
      };
      const res = await conversationsApi.create(payload);
      const created = res?.conversacion || res;
      if (created?.id) {
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
        setMessages([]);
      }
    } catch (err) {
      setError(err.message || 'No se pudo crear la conversación.');
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || !canChat || sending) return;

    setError('');
    setInfoNotice('');
    setSending(true);

    try {
      if (mode === 'market' && canUseAgents) {
        // Buscar en internet: Tavily + síntesis de IA. Pregunta y respuesta quedan en la conversación
        // (mensajes_chat) y el resultado en ejecuciones_ia.resultado_json.
        setInput('');
        let convId = activeConvId;
        let conversacionNueva = null;
        if (!convId) {
          const createdRes = await conversationsApi.create({ titulo: text.slice(0, 60) });
          conversacionNueva = createdRes?.conversacion || createdRes;
          convId = conversacionNueva?.id || null;
        }
        if (!convId) {
          throw new Error('No se pudo inicializar la conversación.');
        }

        await agentsApi.runAgent('market-trends', {
          pregunta: text,
          conversacion_id: convId,
        });

        if (conversacionNueva?.id) {
          setConversations((prev) => [conversacionNueva, ...prev]);
        }
        setActiveConvId(convId);
        const refreshed = await conversationsApi.listMessages(convId);
        const list = Array.isArray(refreshed) ? refreshed : refreshed?.mensajes || refreshed?.items || [];
        setMessages(list);
      } else {
        // Chat histórico (Agente 7)
        let convId = activeConvId;
        if (!convId) {
          const createdRes = await conversationsApi.create({
            titulo: text.slice(0, 60),
            ...(selectedCampaignId ? { campana_id: selectedCampaignId } : {}),
          });
          const created = createdRes?.conversacion || createdRes;
          convId = created?.id;
          if (created?.id) {
            setConversations((prev) => [created, ...prev]);
            setActiveConvId(created.id);
          }
        }

        if (!convId) {
          throw new Error('No se pudo inicializar la conversación.');
        }

        setInput('');
        const res = await conversationsApi.sendMessage(convId, { contenido: text });
        // Reload messages from backend to guarantee exact persisted state
        if (res?.mensaje_usuario || res?.mensaje_asistente) {
          const added = [res.mensaje_usuario, res.mensaje_asistente].filter(Boolean);
          setMessages((prev) => [...prev, ...added]);
        } else {
          const refreshed = await conversationsApi.listMessages(convId);
          const list = Array.isArray(refreshed) ? refreshed : refreshed?.mensajes || refreshed?.items || [];
          setMessages(list);
        }
      }
    } catch (err) {
      setError(
        err.message ||
          'El servidor devolvió un error controlado al procesar la consulta (verifica claves de IA/Tavily).'
      );
    } finally {
      setSending(false);
    }
  };

  const handleOpenTaskDraft = (msg, idx) => {
    const msgKey = msg.id || `msg-${idx}`;
    const firstLine = String(msg.contenido || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
      .find(Boolean) || 'Acción sugerida por Órbita IA';
    setTaskDraftMsgId(msgKey);
    setTaskDraftCampId(selectedCampaignId || campaigns[0]?.id || '');
    setTaskDraftTitle(firstLine.slice(0, 170));
  };

  const handleSaveTaskFromChat = async (e, msgKey) => {
    e.preventDefault();
    if (!canUseAgents || !taskDraftCampId || !taskDraftTitle.trim() || savingTask) return;
    setSavingTask(true);
    setError('');
    try {
      await campaignsApi.createTask(taskDraftCampId, {
        titulo: taskDraftTitle.trim().slice(0, 180),
      });
      setSavedTaskMsgIds((prev) => ({ ...prev, [msgKey]: true }));
      setTaskDraftMsgId(null);
    } catch (err) {
      setError(err.message || 'No se pudo guardar la tarea en la campaña.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleSaveReport = async (msg) => {
    if (!canSaveReport || savingReportId) return;
    if (!activeConvId) {
      setError('Abre una conversación antes de guardar un informe.');
      return;
    }
    setSavingReportId(msg.id);
    setError('');
    setInfoNotice('');
    try {
      // El esquema exige tipo 'analisis_chat' con conversacion_id y sin campana_id.
      await reportsApi.create({
        tipo: 'analisis_chat',
        titulo: `Informe desde chat · ${new Date().toLocaleDateString('es-CR')}`,
        resumen: msg.contenido,
        conversacion_id: activeConvId,
      });
      setInfoNotice('Conclusión guardada correctamente en Informes (/historial).');
    } catch (err) {
      setError(err.message || 'No se pudo guardar el informe.');
    } finally {
      setSavingReportId(null);
    }
  };

  return (
    <AppLayout>
      <div className="container dash-container">
        <div className="chat-grid">
          {/* Columna izquierda (4 cols) */}
          <aside className="chat-sidebar">
            <div className="card" style={{ background: '#EFE9DC' }}>
              <div className="eyebrow">{orgName}</div>
              <h1 className="section-heading" style={{ fontSize: '1.7rem', marginBottom: 8 }}>
                Asistente Órbita
              </h1>
              <p className="card-text" style={{ marginBottom: 16 }}>
                Consulta tus campañas pasadas o investiga señales de mercado con fuentes trazables.
              </p>

              <div className="form-field" style={{ marginBottom: 16 }}>
                <label htmlFor="chat-campaign-select" className="form-label">
                  Campaña de referencia
                </label>
                <select
                  id="chat-campaign-select"
                  className="form-input"
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                >
                  <option value="">Todas / General</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="chat-conv-head">
                <span className="form-label">Conversaciones</span>
                {canChat && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                    onClick={handleNewConversation}
                  >
                    <Plus size={14} /> Nueva conversación
                  </button>
                )}
              </div>

              {loadingInit ? (
                <p className="hero-note">Cargando conversaciones...</p>
              ) : conversations.length === 0 ? (
                <p className="card-text" style={{ fontSize: '0.84rem' }}>
                  Sin conversaciones previas. Escribe tu primera pregunta para iniciar.
                </p>
              ) : (
                <div className="chat-conv-list">
                  {conversations.map((conv) => (
                    <div key={conv.id} className="chat-conv-row">
                      <button
                        type="button"
                        className={`chat-conv-item ${activeConvId === conv.id ? 'active' : ''}`}
                        onClick={() => setActiveConvId(conv.id)}
                      >
                        <MessageSquare size={14} style={{ flexShrink: 0 }} />
                        <span className="chat-conv-title">{conv.titulo || 'Conversación'}</span>
                      </button>
                      {canChat && (
                        <button
                          type="button"
                          className="chat-conv-delete-btn"
                          title={`Eliminar "${conv.titulo || 'Conversación'}"`}
                          aria-label={`Eliminar conversación ${conv.titulo || 'Conversación'}`}
                          onClick={() => setConvToDelete(conv)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-step">Si faltan criterios...</div>
              <p className="card-text" style={{ marginBottom: 14 }}>
                Órbita te indicará explícitamente qué datos faltan en tu historial en lugar de
                inventar cifras.
              </p>
              <div className="chat-quick-links">
                <Link to="/geo" className="btn btn-lilac btn-pill" style={{ width: '100%' }}>
                  <Radar size={15} /> Seguimiento automático / GEO
                </Link>
                <Link to="/historial" className="btn btn-secondary btn-pill" style={{ width: '100%' }}>
                  <History size={15} /> Historial de búsquedas
                </Link>
              </div>
            </div>
          </aside>

          {/* Columna derecha (8 cols) */}
          <section className="chat-main card">
            {isAuditor && (
              <div className="form-alert form-alert-warn" role="status">
                <Lock size={16} />
                <span>
                  Tu rol <strong>auditor</strong> tiene acceso de solo lectura en el chat (no puede
                  enviar mensajes ni ejecutar agentes).
                </span>
              </div>
            )}

            {error && (
              <div className="form-alert form-alert-error" role="alert">
                {error}
              </div>
            )}

            {infoNotice && (
              <div className="form-alert form-alert-success" role="status">
                {infoNotice}
              </div>
            )}

            {/* Chips de preguntas sugeridas */}
            {canChat && (
              <div className="chat-chips" aria-label="Preguntas sugeridas">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="chat-chip"
                    onClick={() => setInput(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Hilo real de mensajes */}
            <div className="chat-thread" aria-live="polite">
              {loadingMsgs ? (
                <p className="hero-note">Cargando mensajes...</p>
              ) : messages.length === 0 ? (
                <div className="history-empty-box">
                  <h2 className="card-title">Conversación lista</h2>
                  <p className="card-text">
                    Selecciona una pregunta sugerida o escribe tu consulta abajo para consultar tus
                    campañas reales o investigar el mercado.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isUser = msg.rol === 'usuario';
                  if (isUser) {
                    return (
                      <div key={msg.id || idx} className="chat-bubble-user">
                        <div className="chat-bubble-meta">Tú</div>
                        <p>{msg.contenido}</p>
                      </div>
                    );
                  }

                  const ctxList = normalizeContextItems(msg.contexto_utilizado);
                  const fuentesWeb = ctxList.filter((c) => c.url);
                  const origenLabel = fuentesWeb.length > 0 ? 'Búsqueda en internet' : 'Datos de ÓRBITA';
                  const textoRespuesta = toDisplayText(msg.contenido) || 'Sin respuesta registrada.';

                  return (
                    <div key={msg.id || idx} className="chat-bubble-assistant">
                      <div className="chat-assistant-context">
                        <div className="card-step">Hallazgos / Contexto utilizado</div>
                        <span className="pill" style={{ marginBottom: 8 }}>
                          {origenLabel}
                        </span>
                        {ctxList.length > 0 ? (
                          <div className="audience-pills">
                            {ctxList.map((c, i) =>
                              c.url ? (
                                <a
                                  key={i}
                                  href={c.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="pill"
                                  style={{ textDecoration: 'underline' }}
                                >
                                  {c.label}
                                </a>
                              ) : (
                                <span key={i} className="pill">
                                  {c.label}
                                </span>
                              )
                            )}
                          </div>
                        ) : (
                          <p className="card-text" style={{ fontSize: '0.84rem' }}>
                            Contexto declarado por el backend de Órbita.
                          </p>
                        )}
                      </div>

                      <div className="chat-assistant-conclusion">
                        <div className="login-roles-header">
                          <Sparkles size={15} color="#E6FF3A" />
                          <span className="login-roles-label">CONCLUSIONES DE ÓRBITA (IA)</span>
                        </div>
                        <p className="login-roles-text" style={{ whiteSpace: 'pre-line' }}>
                          {textoRespuesta}
                        </p>
                        {fuentesWeb.length > 0 && (
                          <div className="chat-sources-list">
                            <span className="card-step">Fuentes</span>
                            <ul style={{ paddingLeft: 18, marginTop: 6 }}>
                              {fuentesWeb.map((c, i) => (
                                <li key={i} style={{ marginBottom: 4 }}>
                                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="stitch-link-light">
                                    {c.label}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {canUseAgents && (
                          <div className="ia-workflow-actions">
                            {canSaveReport && (
                              <button
                                type="button"
                                className="btn btn-volt btn-pill"
                                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                disabled={savingReportId === msg.id}
                                onClick={() => handleSaveReport(msg)}
                              >
                                <BookmarkPlus size={14} />
                                {savingReportId === msg.id ? 'Guardando...' : 'Guardar en informes'}
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn btn-lilac btn-pill"
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                              onClick={() => handleOpenTaskDraft(msg, idx)}
                            >
                              <ListPlus size={14} />
                              Convertir en tarea
                            </button>
                          </div>
                        )}

                        {savedTaskMsgIds[msg.id || `msg-${idx}`] && (
                          <div className="ia-task-saved-banner" role="status">
                            <span>
                              <Check size={14} style={{ display: 'inline', marginRight: 4 }} />
                              Tarea guardada en la campaña.
                            </span>
                            <Link to="/campanas" className="stitch-link-light">
                              Ver en Campañas →
                            </Link>
                          </div>
                        )}

                        {canUseAgents && taskDraftMsgId === (msg.id || `msg-${idx}`) && (
                          <form
                            className="ia-task-inline-form"
                            onSubmit={(e) => handleSaveTaskFromChat(e, msg.id || `msg-${idx}`)}
                          >
                            <div className="login-roles-label">CONVERTIR EN TAREA DE CAMPAÑA</div>
                            {campaigns.length === 0 ? (
                              <p className="stitch-text-light">
                                Crea primero una campaña en{' '}
                                <Link to="/campanas" className="stitch-link-light">
                                  Campañas
                                </Link>{' '}
                                para asignar tareas.
                              </p>
                            ) : (
                              <>
                                <select
                                  aria-label="Campaña destino"
                                  className="form-input"
                                  required
                                  value={taskDraftCampId}
                                  onChange={(e) => setTaskDraftCampId(e.target.value)}
                                >
                                  {campaigns.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.nombre}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  required
                                  minLength={2}
                                  maxLength={180}
                                  className="form-input"
                                  placeholder="Título de la tarea..."
                                  value={taskDraftTitle}
                                  onChange={(e) => setTaskDraftTitle(e.target.value)}
                                />
                                <div className="ia-workflow-actions">
                                  <button
                                    type="submit"
                                    className="btn btn-volt btn-pill"
                                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                                    disabled={savingTask}
                                  >
                                    {savingTask ? 'Guardando...' : 'Guardar tarea en campaña'}
                                  </button>
                                  <button
                                    type="button"
                                    className="login-demo-btn"
                                    onClick={() => setTaskDraftMsgId(null)}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </>
                            )}
                          </form>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selector de modo + barra de entrada */}
            {canChat && (
              <div className="chat-composer">
                {canUseAgents && (
                  <div className="chat-mode-switch" role="group" aria-label="Modo de consulta">
                    <button
                      type="button"
                      className={`chat-mode-btn ${mode === 'market' ? 'active' : ''}`}
                      onClick={() => setMode('market')}
                    >
                      Buscar en internet
                    </button>
                    <button
                      type="button"
                      className={`chat-mode-btn ${mode === 'chat' ? 'active' : ''}`}
                      onClick={() => setMode('chat')}
                    >
                      Mis campañas y datos
                    </button>
                  </div>
                )}
                {canUseAgents && (
                  <p className="card-text" style={{ fontSize: '0.84rem', margin: '6px 0 0' }}>
                    {mode === 'market'
                      ? 'Busca en la web en tiempo real marcas, campañas y tendencias.'
                      : 'Consulta solo tus campañas, metas y tareas en ÓRBITA.'}
                  </p>
                )}

                <form className="chat-input-row" onSubmit={handleSend}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={
                      mode === 'market'
                        ? 'Ej: ¿Qué campaña de iPhone tiene iShop en su web?'
                        : 'Ej: ¿Cómo van las metas de mi campaña activa?'
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={sending}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-pill"
                    disabled={sending || !input.trim()}
                  >
                    <Send size={15} />
                    {sending ? 'Consultando...' : 'Preguntar'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(convToDelete)}
        title="Eliminar conversación"
        message={`¿Seguro que deseas eliminar "${convToDelete?.titulo || 'Conversación'}"? Se borrarán también sus mensajes guardados.`}
        confirmLabel="Sí, eliminar"
        loading={deletingConv}
        onCancel={() => {
          if (!deletingConv) setConvToDelete(null);
        }}
        onConfirm={async () => {
          if (!convToDelete || deletingConv) return;
          setDeletingConv(true);
          setError('');
          try {
            await conversationsApi.delete(convToDelete.id);
            const remaining = conversations.filter((c) => c.id !== convToDelete.id);
            setConversations(remaining);
            if (activeConvId === convToDelete.id) {
              const nextId = remaining[0]?.id || null;
              setActiveConvId(nextId);
              if (!nextId) {
                setMessages([]);
                try {
                  localStorage.removeItem(activeConvStorageKey);
                } catch (_e) {
                  // Ignore storage errors
                }
              }
            }
            setConvToDelete(null);
          } catch (err) {
            setError(err.message || 'No se pudo eliminar la conversación.');
            setConvToDelete(null);
          } finally {
            setDeletingConv(false);
          }
        }}
      />
    </AppLayout>
  );
}
