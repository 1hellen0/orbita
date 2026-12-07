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
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, conversationsApi, agentsApi, reportsApi } from '../services/api';

const SUGGESTED_PROMPTS = [
  '¿Qué aprendizajes dejaron nuestras campañas anteriores?',
  '¿Qué métricas están por debajo de la meta y qué contingencia conviene revisar?',
  '¿Qué señales recientes de demanda y competencia destacan en nuestro sector?',
  'Resume los hallazgos disponibles con sus fuentes para compartir con el equipo.',
];

export default function ChatPage() {
  const { user } = useAuth();
  const isAuditor = user?.rol === 'auditor';
  const canUseAgents = user?.rol === 'administrador' || user?.rol === 'analista';
  const canChat = !isAuditor;
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [mode, setMode] = useState('chat'); // 'chat' (Agente 7) | 'market' (Agente 1 + Tavily)
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [savingReportId, setSavingReportId] = useState(null);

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
          setActiveConvId(convList[0].id);
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar el chat de marketing.');
      } finally {
        if (active) setLoadingInit(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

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
        // Agente 1 (Market Research + Tavily)
        const userBubble = {
          id: `local-u-${Date.now()}`,
          rol: 'usuario',
          contenido: text,
        };
        setMessages((prev) => [...prev, userBubble]);
        setInput('');

        const res = await agentsApi.runAgent('market-research', {
          consulta: text,
          tema: text,
          ...(selectedCampaignId ? { campana_id: selectedCampaignId } : {}),
        });

        const resultado = res?.resultado || res;
        const summary =
          resultado?.resumen ||
          resultado?.conclusiones ||
          (typeof resultado === 'string' ? resultado : JSON.stringify(resultado, null, 2));
        const fuentes = resultado?.fuentes || resultado?.urls || [];

        const assistantBubble = {
          id: `local-a-${Date.now()}`,
          rol: 'asistente',
          contenido: summary,
          contexto_utilizado:
            Array.isArray(fuentes) && fuentes.length > 0
              ? fuentes
              : ['Investigación de mercado (Agente 1 + Tavily)'],
        };
        setMessages((prev) => [...prev, assistantBubble]);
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

  const handleSaveReport = async (msg) => {
    if (!canUseAgents || savingReportId) return;
    setSavingReportId(msg.id);
    setError('');
    setInfoNotice('');
    try {
      await reportsApi.create({
        titulo: `Informe desde chat · ${new Date().toLocaleDateString('es-CR')}`,
        resumen: msg.contenido,
        ...(selectedCampaignId ? { campana_id: selectedCampaignId } : {}),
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
                Chat de marketing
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
                    <button
                      key={conv.id}
                      type="button"
                      className={`chat-conv-item ${activeConvId === conv.id ? 'active' : ''}`}
                      onClick={() => setActiveConvId(conv.id)}
                    >
                      <MessageSquare size={14} />
                      <span>{conv.titulo || 'Conversación'}</span>
                    </button>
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

                  const ctxList = Array.isArray(msg.contexto_utilizado)
                    ? msg.contexto_utilizado
                    : msg.contexto_utilizado
                      ? [String(msg.contexto_utilizado)]
                      : [];

                  return (
                    <div key={msg.id || idx} className="chat-bubble-assistant">
                      <div className="chat-assistant-context">
                        <div className="card-step">Hallazgos / Contexto utilizado</div>
                        {ctxList.length > 0 ? (
                          <div className="audience-pills">
                            {ctxList.map((c, i) => (
                              <span key={i} className="pill">
                                {typeof c === 'string' ? c : JSON.stringify(c)}
                              </span>
                            ))}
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
                          {msg.contenido}
                        </p>
                        {canUseAgents && (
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
                      className={`chat-mode-btn ${mode === 'chat' ? 'active' : ''}`}
                      onClick={() => setMode('chat')}
                    >
                      Chat histórico (Agente 7)
                    </button>
                    <button
                      type="button"
                      className={`chat-mode-btn ${mode === 'market' ? 'active' : ''}`}
                      onClick={() => setMode('market')}
                    >
                      Investigar mercado (Agente 1 + Tavily)
                    </button>
                  </div>
                )}

                <form className="chat-input-row" onSubmit={handleSend}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={
                      mode === 'market'
                        ? 'Ej. Tendencias de turismo sostenible en Costa Rica 2026...'
                        : 'Pregunta sobre tus campañas, metas o hallazgos...'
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
    </AppLayout>
  );
}
