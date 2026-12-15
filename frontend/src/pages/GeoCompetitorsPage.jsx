import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Plus,
  Radar,
  Sparkles,
  Lock,
  ExternalLink,
  Play,
  Layers,
  X,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { brandsApi, competitorsApi, geoApi, agentsApi, campaignsApi } from '../services/api';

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

function EchoMapSvg({ echoMap, activeBrandName, selectedNodeId, onSelectNode }) {
  const nodes = echoMap?.nodes || [];
  const edges = echoMap?.edges || [];

  const positioned = useMemo(() => {
    const cx = 320;
    const cy = 200;
    const ringRadius = {
      consulta: 74,
      respuesta: 120,
      mencion: 156,
      marca: 156,
      competidor: 156,
      fuente: 184,
    };

    const groups = {};
    nodes.forEach((n) => {
      const t = n.tipo || n.type || 'consulta';
      if (!groups[t]) groups[t] = [];
      groups[t].push(n);
    });

    const coords = {};
    Object.entries(groups).forEach(([tipo, list]) => {
      const r = ringRadius[tipo] || 135;
      list.forEach((node, idx) => {
        const angle = (idx / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2;
        coords[node.id] = {
          ...node,
          x: Math.round(cx + r * Math.cos(angle)),
          y: Math.round(cy + r * Math.sin(angle)),
        };
      });
    });

    return coords;
  }, [nodes]);

  if (nodes.length === 0) {
    return (
      <div className="echo-empty-dark">
        <p>
          Aún no hay nodos ni relaciones en el Mapa de Ecos. Crea una consulta GEO y ejecuta el
          Observador GEO (Agente 4) para construir la constelación narrativa con evidencia.
        </p>
      </div>
    );
  }

  const getNodeColor = (tipo) => {
    if (tipo === 'consulta' || tipo === 'marca') return '#F5F0E6';
    if (tipo === 'respuesta' || tipo === 'mencion' || tipo === 'competidor') return '#CD9BFF';
    return '#151519';
  };

  return (
    <div className="echo-svg-dark-wrap">
      <svg
        viewBox="0 0 640 400"
        className="echo-svg"
        role="img"
        aria-label="Mapa de Ecos orbital interactivo"
      >
        <circle cx="320" cy="200" r="74" fill="none" stroke="rgba(245,240,230,0.2)" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="120" fill="none" stroke="rgba(245,240,230,0.18)" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="156" fill="none" stroke="rgba(245,240,230,0.16)" strokeDasharray="4 4" />
        <circle cx="320" cy="200" r="184" fill="none" stroke="rgba(245,240,230,0.12)" strokeDasharray="2 4" />

        {/* Nodo central de la marca activa */}
        <circle cx="320" cy="200" r="24" fill="#06392C" stroke="#E6FF3A" strokeWidth="2.5" />
        <text
          x="320"
          y="204"
          textAnchor="middle"
          fontSize="9"
          fontFamily="Red Hat Mono, monospace"
          fill="#E6FF3A"
          fontWeight="600"
        >
          {(activeBrandName || 'ÓRBITA').slice(0, 10)}
        </text>

        {edges.map((edge, idx) => {
          const from = positioned[edge.source || edge.from];
          const to = positioned[edge.target || edge.to];
          if (!from || !to) return null;
          return (
            <line
              key={edge.id || idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#CD9BFF"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          );
        })}

        {Object.values(positioned).map((node) => {
          const tipo = node.tipo || node.type || 'consulta';
          const isSelected = selectedNodeId === node.id;
          const fill = getNodeColor(tipo);
          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node)}
              style={{ cursor: 'pointer' }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={isSelected ? 13 : 9.5}
                fill={fill}
                stroke={isSelected ? '#E6FF3A' : '#F5F0E6'}
                strokeWidth={isSelected ? 3 : 1.4}
              />
              <text
                x={node.x}
                y={node.y + 21}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="Red Hat Mono, monospace"
                fill="#F5F0E6"
              >
                {(node.label || node.etiqueta || tipo).slice(0, 14)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function GeoCompetitorsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canWrite = user?.rol === 'administrador' || user?.rol === 'analista';
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const queryInputRef = useRef(null);
  const echoSectionRef = useRef(null);
  const analysisSectionRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [brands, setBrands] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [queries, setQueries] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [echoMap, setEchoMap] = useState({ nodes: [], edges: [], summary: {} });

  const [showQueryDrawer, setShowQueryDrawer] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [echoFilter, setEchoFilter] = useState('todos'); // 'todos' | 'solido' | 'sin_eco'
  const [campaigns, setCampaigns] = useState([]);
  const [selectedLinkCampaignId, setSelectedLinkCampaignId] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState('');
  const [linkError, setLinkError] = useState('');

  // Forms
  const [newBrand, setNewBrand] = useState('');
  const [newCompetitor, setNewCompetitor] = useState('');
  const [newQueryText, setNewQueryText] = useState('');
  const [newQueryFreq, setNewQueryFreq] = useState('semanal');
  const [newQueryCampaignId, setNewQueryCampaignId] = useState('');
  const [intelPrompt, setIntelPrompt] = useState('');
  const [intelResult, setIntelResult] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [queryAgentLoading, setQueryAgentLoading] = useState(null); // { queryId, agent: 'observer' | 'mentions' } | null
  const [editingQueryId, setEditingQueryId] = useState(null);
  const [editQueryText, setEditQueryText] = useState('');
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, cRes, qRes, eRes, mapRes, campRes] = await Promise.allSettled([
        brandsApi.list(),
        competitorsApi.list(),
        geoApi.listQueries(),
        geoApi.listExecutions(),
        geoApi.getEchoMap(),
        campaignsApi.list(),
      ]);

      setBrands(
        bRes.status === 'fulfilled'
          ? Array.isArray(bRes.value)
            ? bRes.value
            : bRes.value?.marcas || bRes.value?.items || []
          : []
      );
      setCompetitors(
        cRes.status === 'fulfilled'
          ? Array.isArray(cRes.value)
            ? cRes.value
            : cRes.value?.competidores || cRes.value?.items || []
          : []
      );
      setQueries(
        qRes.status === 'fulfilled'
          ? Array.isArray(qRes.value)
            ? qRes.value
            : qRes.value?.consultas || qRes.value?.items || []
          : []
      );
      setExecutions(
        eRes.status === 'fulfilled'
          ? Array.isArray(eRes.value)
            ? eRes.value
            : eRes.value?.ejecuciones || eRes.value?.items || []
          : []
      );
      if (mapRes.status === 'fulfilled' && mapRes.value) {
        setEchoMap(mapRes.value);
      }
      const campList =
        campRes.status === 'fulfilled'
          ? Array.isArray(campRes.value)
            ? campRes.value
            : campRes.value?.items || campRes.value?.campanas || []
          : [];
      setCampaigns(campList);
      if (campList.length > 0) {
        setSelectedLinkCampaignId((prev) => prev || campList[0].id);
      }
    } catch (err) {
      setError(err.message || 'No se pudo cargar el Observatorio GEO.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Build observed answers combining queries and executions
  const observedItems = useMemo(() => {
    const brandNames = brands.map((b) => (b.nombre || '').toLowerCase()).filter(Boolean);

    // Flatten all responses from executions (supporting both ex.respuestas and root-level items)
    const allResponses = [];
    executions.forEach((ex) => {
      if (Array.isArray(ex.respuestas)) {
        ex.respuestas.forEach((r) => allResponses.push({ ...r, _exec: ex }));
      }
      if (ex.consulta_id && ex.respuesta_cruda) {
        allResponses.push({ ...ex, _exec: ex });
      }
    });
    allResponses.sort((a, b) => new Date(b.creada_en || 0) - new Date(a.creada_en || 0));

    return queries.map((q) => {
      const matchedResp = allResponses.find((r) => r.consulta_id === q.id) || null;
      const relatedExec =
        matchedResp?._exec ||
        executions.find((ex) => {
          const p = ex.parametros_json || {};
          return p.consultaId === q.id || p.consulta_id === q.id || ex.consulta_id === q.id;
        }) ||
        null;

      const responseText =
        matchedResp?.respuesta_cruda || relatedExec?.respuesta_texto || relatedExec?.respuesta || '';
      const lowerResp = responseText.toLowerCase();
      const mentions = Array.isArray(matchedResp?.menciones) ? matchedResp.menciones : [];
      const hasBrandMention =
        mentions.some((m) => Boolean(m.es_marca_propia)) ||
        Boolean(relatedExec?.mencion_marca) ||
        (brandNames.length > 0 && brandNames.some((bn) => lowerResp.includes(bn)));

      const rawSources = Array.isArray(matchedResp?.fuentes)
        ? matchedResp.fuentes
        : Array.isArray(relatedExec?.fuentes)
          ? relatedExec.fuentes
          : [];
      const sources = rawSources.filter((s) => s && !s.sin_fuente && (s.url_fuente || s.url || typeof s === 'string'));
      const etiquetas = Array.isArray(q.etiquetas) ? q.etiquetas.filter(Boolean) : [];

      return {
        id: q.id,
        consulta: q.texto || q.texto_consulta || q.prompt || 'Consulta GEO',
        frecuencia: q.frecuencia || 'bajo_demanda',
        activa: q.activa,
        etiquetas,
        ejecucion: relatedExec || null,
        responseId: matchedResp?.id || relatedExec?.respuesta_id || null,
        responseText,
        mentions,
        hasBrandMention,
        sources,
        fecha: matchedResp?.creada_en || relatedExec?.creada_en || q.creada_en,
      };
    });
  }, [queries, executions, brands]);

  const totalObserved = queries.length;
  const citedCount = observedItems.filter((item) => item.hasBrandMention).length;
  const gapItems = observedItems.filter((item) => !item.hasBrandMention);
  const firstGap = gapItems[0] || null;
  const activeBrandName = brands[0]?.nombre || orgName;

  const filteredEchoCards = useMemo(() => {
    if (echoFilter === 'solido') return observedItems.filter((i) => i.hasBrandMention);
    if (echoFilter === 'sin_eco') return observedItems.filter((i) => !i.hasBrandMention);
    return observedItems;
  }, [observedItems, echoFilter]);

  const conclusionData = useMemo(() => {
    const extractFromHallazgos = (hallazgos, introText = '') => {
      const bullets = hallazgos
        .map((h) => h?.interpretacion_ia || h?.resumen_observado || h?.titulo || '')
        .map((s) => String(s).trim())
        .filter(Boolean);
      const sources = hallazgos
        .filter((h) => h && (h.url_fuente || h.url))
        .map((h) => ({
          titulo: h.titulo || h.canal || 'Fuente observada',
          canal: h.canal || '',
          url_fuente: h.url_fuente || h.url,
        }));
      const textParts = [];
      if (introText) textParts.push(introText);
      if (bullets.length > 0) {
        textParts.push(bullets.map((b) => `• ${b}`).join('\n'));
      }
      const text = textParts.join('\n\n').trim();
      return text ? { text, bullets, sources } : null;
    };

    if (intelResult) {
      if (typeof intelResult === 'string') {
        return { text: intelResult, bullets: [], sources: [] };
      }
      const hallazgos = Array.isArray(intelResult.hallazgos) ? intelResult.hallazgos : [];
      const intro =
        intelResult.resumen ||
        intelResult.interpretacion ||
        (intelResult.busqueda?.consulta
          ? `Síntesis competitiva para "${intelResult.busqueda.consulta}":`
          : '');
      const built = extractFromHallazgos(hallazgos, intro);
      if (built) return built;
      if (intro) return { text: intro, bullets: [], sources: [] };
    }

    const withResp = observedItems.find((i) => i.responseText);
    if (withResp) {
      const mentionsSummary =
        withResp.mentions.length > 0
          ? ` · Menciones detectadas: ${withResp.mentions.length}`
          : '';
      const sourcesSummary =
        withResp.sources.length > 0
          ? ` · Fuentes citadas: ${withResp.sources.length}`
          : ' · Sin fuentes citadas aún';
      const snippet =
        withResp.responseText.length > 360
          ? `${withResp.responseText.slice(0, 360)}…`
          : withResp.responseText;
      const mappedSources = withResp.sources
        .map((src) => {
          const url = typeof src === 'string' ? src : src.url_fuente || src.url;
          if (!url) return null;
          return {
            titulo: typeof src === 'string' ? src : src.titulo || src.dominio || url,
            canal: typeof src === 'string' ? '' : src.dominio || '',
            url_fuente: url,
          };
        })
        .filter(Boolean);
      return {
        text: `Consulta "${withResp.consulta}"${mentionsSummary}${sourcesSummary}\n\n${snippet}`,
        bullets: [snippet],
        sources: mappedSources,
      };
    }

    const execWithHallazgos = executions.find(
      (ex) => Array.isArray(ex.resultado_json?.hallazgos) && ex.resultado_json.hallazgos.length > 0
    );
    if (execWithHallazgos) {
      const built = extractFromHallazgos(
        execWithHallazgos.resultado_json.hallazgos,
        execWithHallazgos.resultado_json?.resumen || ''
      );
      if (built) return built;
    }

    const execFallback = executions.find(
      (ex) => ex.resumen || ex.interpretacion || ex.resultado_json?.resumen
    );
    const fallbackText =
      execFallback?.resumen ||
      execFallback?.interpretacion ||
      execFallback?.resultado_json?.resumen ||
      null;
    return fallbackText ? { text: fallbackText, bullets: [], sources: [] } : null;
  }, [intelResult, observedItems, executions]);

  const latestAiConclusion = conclusionData?.text || null;

  const handleFocusNewQuery = () => {
    setShowQueryDrawer(true);
    analysisSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      queryInputRef.current?.focus();
    }, 120);
  };

  const handleSaveGeoToCampaign = async (rawText) => {
    if (!canWrite || !selectedLinkCampaignId || !rawText) return;
    setLinking(true);
    setLinkError('');
    setLinkSuccess('');
    try {
      const clean = String(rawText).replace(/\s+/g, ' ').trim();
      const titulo = `[GEO] ${clean}`.slice(0, 180);
      await campaignsApi.createTask(selectedLinkCampaignId, { titulo });
      const camp = campaigns.find((c) => c.id === selectedLinkCampaignId);
      setLinkSuccess(
        `Hallazgo guardado como tarea en "${camp?.nombre || 'la campaña'}".`
      );
    } catch (err) {
      setLinkError(err.message || 'No se pudo guardar el hallazgo en la campaña.');
    } finally {
      setLinking(false);
    }
  };

  const handleToggleQueryActive = async (item) => {
    if (!canWrite) return;
    setBusyAction(`toggle-q-${item.id}`);
    setError('');
    try {
      await geoApi.updateQuery(item.id, { activa: !item.activa });
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el estado de la consulta.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveQueryEdit = async (queryId) => {
    if (!canWrite || editQueryText.trim().length < 5) return;
    setBusyAction(`edit-q-${queryId}`);
    setError('');
    try {
      await geoApi.updateQuery(queryId, { texto: editQueryText.trim() });
      setEditingQueryId(null);
      setEditQueryText('');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo editar la consulta GEO.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteQuery = (queryId) => {
    if (!canWrite) return;
    setConfirmState({
      title: 'Eliminar consulta GEO',
      message: '¿Seguro que deseas eliminar esta consulta GEO?',
      onConfirm: async () => {
        setConfirmLoading(true);
        setBusyAction(`del-q-${queryId}`);
        setError('');
        try {
          await geoApi.deleteQuery(queryId);
          await loadAll();
          setConfirmState(null);
        } catch (err) {
          setError(err.message || 'No se pudo eliminar la consulta GEO.');
        } finally {
          setBusyAction('');
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleSendGeoToPilot = (rawText) => {
    const clean = String(rawText || '').trim();
    const targetUrl = selectedLinkCampaignId
      ? `/campanas?campanaId=${encodeURIComponent(selectedLinkCampaignId)}`
      : '/campanas';
    navigate(targetUrl, {
      state: {
        campanaId: selectedLinkCampaignId || null,
        geoContext: clean,
      },
    });
  };

  const handleScrollToEchoMap = () => {
    echoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddBrand = async (e) => {
    e.preventDefault();
    if (!canWrite || !newBrand.trim()) return;
    setBusyAction('brand');
    setError('');
    setNotice('');
    try {
      await brandsApi.create({ nombre: newBrand.trim() });
      setNewBrand('');
      setNotice('Marca agregada correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo agregar la marca.');
    } finally {
      setBusyAction('');
    }
  };

  const handleAddCompetitor = async (e) => {
    e.preventDefault();
    if (!canWrite || !newCompetitor.trim()) return;
    setBusyAction('competitor');
    setError('');
    setNotice('');
    try {
      await competitorsApi.create({ nombre: newCompetitor.trim() });
      setNewCompetitor('');
      setNotice('Competidor agregado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo agregar el competidor.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteBrand = (brand) => {
    if (!canWrite) return;
    setConfirmState({
      title: 'Eliminar marca propia',
      message: `¿Seguro que deseas eliminar la marca "${brand.nombre}"?`,
      onConfirm: async () => {
        setConfirmLoading(true);
        setBusyAction(`del-brand-${brand.id}`);
        setError('');
        setNotice('');
        try {
          await geoApi.deleteBrand(brand.id);
          setNotice(`Marca "${brand.nombre}" eliminada.`);
          await loadAll();
          setConfirmState(null);
        } catch (err) {
          setError(err.message || 'No se pudo eliminar la marca.');
        } finally {
          setBusyAction('');
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleDeleteCompetitor = (comp) => {
    if (!canWrite) return;
    setConfirmState({
      title: 'Eliminar competidor',
      message: `¿Seguro que deseas eliminar el competidor "${comp.nombre}"?`,
      onConfirm: async () => {
        setConfirmLoading(true);
        setBusyAction(`del-comp-${comp.id}`);
        setError('');
        setNotice('');
        try {
          await geoApi.deleteCompetitor(comp.id);
          setNotice(`Competidor "${comp.nombre}" eliminado.`);
          await loadAll();
          setConfirmState(null);
        } catch (err) {
          setError(err.message || 'No se pudo eliminar el competidor.');
        } finally {
          setBusyAction('');
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleCreateQuery = async (e) => {
    e.preventDefault();
    if (!canWrite || !newQueryText.trim()) return;
    setBusyAction('query');
    setError('');
    setNotice('');
    try {
      const linkedCampaign = campaigns.find((c) => c.id === newQueryCampaignId) || null;
      await geoApi.createQuery({
        texto: newQueryText.trim(),
        frecuencia: newQueryFreq,
        ...(linkedCampaign ? { etiquetas: [linkedCampaign.nombre] } : {}),
      });
      if (linkedCampaign) {
        setSelectedLinkCampaignId(linkedCampaign.id);
      }
      setNewQueryText('');
      setNewQueryCampaignId('');
      setShowQueryDrawer(false);
      setNotice('Consulta GEO registrada correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo crear la consulta GEO.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSuggestQueryFromCampaign = () => {
    const camp = campaigns.find((c) => c.id === newQueryCampaignId) || campaigns[0] || null;
    if (!camp) return;
    if (!newQueryCampaignId) setNewQueryCampaignId(camp.id);
    const brandPart = activeBrandName ? ` frente a ${activeBrandName}` : '';
    const goalPart = camp.objetivo ? ` (${camp.objetivo.slice(0, 70)})` : '';
    setNewQueryText(`¿Qué recomiendan sobre ${camp.nombre}${brandPart}${goalPart}?`);
  };

  const handleRunCompetitiveIntel = async (e) => {
    e.preventDefault();
    if (!canWrite || !intelPrompt.trim()) return;
    setBusyAction('intel');
    setError('');
    setNotice('');
    try {
      const res = await agentsApi.runAgent('competitive-intel', {
        consulta: intelPrompt.trim(),
      });
      const out = res?.resultado || res;
      setIntelResult(out || null);
      setNotice('Análisis de Inteligencia Competitiva (Agente 3) completado.');
    } catch (err) {
      setError(
        err.message || 'No se pudo ejecutar Inteligencia Competitiva (verifica claves de IA/Tavily).'
      );
    } finally {
      setBusyAction('');
    }
  };

  const handleRunGeoObserver = async (consultaId) => {
    if (!canWrite) return;
    setQueryAgentLoading({ queryId: consultaId, agent: 'observer' });
    setError('');
    setNotice('');
    try {
      await agentsApi.runAgent('geo-observer', { consulta_id: consultaId });
      setNotice('Observador GEO (Agente 4) ejecutado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Error al ejecutar Observador GEO (Agente 4).');
    } finally {
      setQueryAgentLoading(null);
    }
  };

  const handleRunMentionsEvidence = async (queryId, respuestaId) => {
    if (!canWrite || !respuestaId) return;
    setQueryAgentLoading({ queryId, agent: 'mentions' });
    setError('');
    setNotice('');
    try {
      await agentsApi.runAgent('mentions-evidence', { respuesta_id: respuestaId });
      setNotice('Menciones y Evidencia (Agente 5) ejecutado correctamente.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Error al ejecutar Menciones y Evidencia (Agente 5).');
    } finally {
      setQueryAgentLoading(null);
    }
  };

  return (
    <AppLayout>
      <div className="container dash-container">
        {/* Cabecera editorial */}
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName} · VISIBILIDAD CON EVIDENCIA</div>
            <h1 className="dash-title">Observatorio GEO</h1>
            <p className="dash-subtitle">
              Separamos de forma estricta las citas públicas observadas en respuestas reales de las
              sugerencias generadas por la IA de Órbita.
            </p>
          </div>
          <div className="dash-header-actions">
            {!canWrite && (
              <span className="readonly-badge">
                <Lock size={14} /> Solo lectura ({user?.rol})
              </span>
            )}
            {canWrite ? (
              <button
                type="button"
                className="btn btn-primary btn-pill"
                onClick={handleFocusNewQuery}
              >
                <Plus size={16} /> Consultar nueva pregunta
              </button>
            ) : (
              <Link to="/chat" className="btn btn-primary btn-pill">
                Consultar en el chat <ArrowRight size={16} />
              </Link>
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

        {/* Drawer rápido para crear consulta GEO */}
        {canWrite && showQueryDrawer && (
          <form className="card camp-create-drawer" onSubmit={handleCreateQuery}>
            <div className="history-detail-head" style={{ paddingBottom: 12, marginBottom: 14 }}>
              <div className="card-step" style={{ marginBottom: 0 }}>
                REGISTRAR NUEVA CONSULTA GEO
              </div>
              <button
                type="button"
                className="qr-modal-close"
                aria-label="Cerrar formulario GEO"
                onClick={() => setShowQueryDrawer(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="camp-create-row">
              <input
                ref={queryInputRef}
                type="text"
                required
                className="form-input"
                placeholder="Ej. Mejores opciones de hospedaje sostenible en Costa Rica"
                value={newQueryText}
                onChange={(e) => setNewQueryText(e.target.value)}
              />
              <select
                aria-label="Campaña asociada"
                className="form-input"
                style={{ maxWidth: 220 }}
                value={newQueryCampaignId}
                onChange={(e) => setNewQueryCampaignId(e.target.value)}
              >
                <option value="">Campaña asociada (opcional)</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <select
                className="form-input"
                style={{ maxWidth: 160 }}
                value={newQueryFreq}
                onChange={(e) => setNewQueryFreq(e.target.value)}
              >
                <option value="bajo_demanda">Bajo demanda</option>
                <option value="diaria">Diaria</option>
                <option value="semanal">Semanal</option>
                <option value="mensual">Mensual</option>
              </select>
              {campaigns.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-pill"
                  onClick={handleSuggestQueryFromCampaign}
                >
                  Sugerir pregunta según campaña
                </button>
              )}
              <button
                type="submit"
                className="btn btn-primary btn-pill"
                disabled={busyAction === 'query'}
              >
                {busyAction === 'query' ? 'Guardando...' : 'Guardar consulta'}
              </button>
            </div>
          </form>
        )}

        {/* Resumen GEO en 3 bloques (4+4+4 desktop, 2 cols en móvil para las 2 primeras) */}
        <section className="geo-summary-grid" aria-label="Resumen del Observatorio GEO">
          <article className="geo-kpi-card geo-kpi-emerald">
            <div className="card-step" style={{ color: '#E6FF3A' }}>
              CONSULTAS OBSERVADAS
            </div>
            <div className="dash-kpi-number">{loading ? '—' : totalObserved}</div>
            <p className="geo-kpi-caption">
              Preguntas registradas para seguimiento de tu organización.
            </p>
          </article>

          <article className="geo-kpi-card geo-kpi-lilac">
            <div className="card-step" style={{ color: '#151519' }}>
              PRESENCIA EN CITAS PÚBLICAS
            </div>
            <div className="dash-kpi-number">
              {loading ? '—' : `${citedCount} de ${totalObserved}`}
            </div>
            <p className="geo-kpi-caption">
              Consultas donde tu marca aparece mencionada o citada.
            </p>
          </article>

          <article className="geo-kpi-card geo-kpi-paper geo-kpi-gap">
            <div className="card-step">BRECHA PRINCIPAL DETECTADA</div>
            {loading ? (
              <p className="card-text">Calculando brechas...</p>
            ) : totalObserved === 0 ? (
              <p className="card-text">
                Aún no hay consultas GEO registradas para evaluar brechas de visibilidad.
              </p>
            ) : firstGap ? (
              <>
                <strong className="geo-gap-title">“{firstGap.consulta}”</strong>
                <p className="card-text" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  Sin mención directa detectada en la lectura más reciente.
                </p>
              </>
            ) : (
              <p className="card-text">
                Todas las consultas observadas registran presencia de marca hasta el momento.
              </p>
            )}
          </article>
        </section>

        {/* Sección principal en 2 columnas (7 cols izq + 5 cols der) */}
        <section ref={analysisSectionRef} className="geo-main-split">
          {/* Izquierda: Respuestas observadas en fuentes públicas */}
          <div className="geo-observed-col">
            <div className="eyebrow">EVIDENCIA OBSERVADA</div>
            <h2 className="section-heading" style={{ fontSize: '1.65rem', marginBottom: 16 }}>
              Respuestas observadas en fuentes públicas
            </h2>

            {loading ? (
              <p className="hero-note">Cargando lecturas GEO...</p>
            ) : observedItems.length === 0 ? (
              <div className="card dash-empty">
                <h3 className="card-title">Aún no hay consultas GEO observadas</h3>
                <p className="card-text" style={{ marginBottom: 16 }}>
                  Registra tu primera pregunta GEO para observar respuestas y fuentes citadas.
                </p>
                {canWrite && (
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    onClick={handleFocusNewQuery}
                  >
                    <Plus size={15} /> Registrar primera consulta
                  </button>
                )}
              </div>
            ) : (
              <div className="geo-observed-list">
                {observedItems.map((item) => (
                  <article key={item.id} className="geo-editorial-card">
                    <div className="dash-camp-top">
                      <span
                        className={
                          item.hasBrandMention
                            ? 'status-pill status-pill-lilac'
                            : 'status-pill status-pill-volt'
                        }
                      >
                        {item.hasBrandMention ? 'Citado' : 'Sin mención directa'}
                      </span>
                      <span className="dash-camp-date">
                        Última lectura: {formatDate(item.fecha)}
                      </span>
                    </div>

                    <h3 className="geo-question-title">“{item.consulta}”</h3>

                    {item.etiquetas.length > 0 && (
                      <div className="audience-pills" style={{ marginBottom: 8 }}>
                        {item.etiquetas.map((tag, idx) => (
                          <span key={idx} className="pill pill-dato">
                            Campaña: {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.responseText ? (
                      <details className="geo-response-details">
                        <summary className="card-text" style={{ fontSize: '0.88rem', cursor: 'pointer' }}>
                          {item.responseText.slice(0, 220)}
                          {item.responseText.length > 220 ? '… (ver respuesta completa)' : ''}
                        </summary>
                        {item.responseText.length > 220 && (
                          <p className="card-text" style={{ fontSize: '0.86rem', marginTop: 8, whiteSpace: 'pre-line' }}>
                            {item.responseText}
                          </p>
                        )}
                      </details>
                    ) : (
                      <p className="hero-note">
                        Sin lectura ejecutada aún. Pulsa “Agente 4” para observar la respuesta.
                      </p>
                    )}

                    {item.mentions.length > 0 && (
                      <div className="audience-pills" style={{ marginTop: 8 }}>
                        {item.mentions.map((m, idx) => (
                          <span key={m.id || idx} className="pill">
                            {m.es_marca_propia ? m.marca_nombre || 'Marca propia' : m.competidor_nombre || 'Competidor'} ·{' '}
                            {m.prominencia || 'secundaria'} ({m.tono || 'neutral'})
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="geo-sources-row">
                      {item.sources.length > 0 ? (
                        item.sources.map((src, idx) => {
                          const href = typeof src === 'string' ? src : src.url_fuente || src.url;
                          const label = typeof src === 'string' ? src : src.dominio || src.titulo || href;
                          return (
                            <a
                              key={src.id || idx}
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              className="pill"
                            >
                              <ExternalLink size={12} style={{ marginRight: 4 }} />
                              {label}
                            </a>
                          );
                        })
                      ) : (
                        <span className="pill">Sin URLs citadas</span>
                      )}
                    </div>

                    <div className="geo-card-footer">
                      <div className="stitch-quick-links">
                        <Link to="/chat" className="inline-link">
                          Analizar en chat →
                        </Link>
                        <button
                          type="button"
                          className="login-forgot-link"
                          onClick={handleScrollToEchoMap}
                        >
                          Ver en Mapa de Ecos →
                        </button>
                      </div>

                      {canWrite && (
                        <div className="dash-section-links">
                          <button
                            type="button"
                            className="btn btn-primary btn-pill"
                            style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                            disabled={
                              queryAgentLoading?.queryId === item.id &&
                              queryAgentLoading?.agent === 'observer'
                            }
                            onClick={() => handleRunGeoObserver(item.id)}
                          >
                            <Play size={12} />
                            {queryAgentLoading?.queryId === item.id &&
                            queryAgentLoading?.agent === 'observer'
                              ? 'Analizando...'
                              : 'Agente 4'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-pill"
                            style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                            title={
                              item.responseId
                                ? 'Extraer menciones y fuentes con Agente 5'
                                : 'Ejecuta primero el Agente 4'
                            }
                            disabled={
                              !item.responseId ||
                              (queryAgentLoading?.queryId === item.id &&
                                queryAgentLoading?.agent === 'mentions')
                            }
                            onClick={() => handleRunMentionsEvidence(item.id, item.responseId)}
                          >
                            <Layers size={12} />
                            {queryAgentLoading?.queryId === item.id &&
                            queryAgentLoading?.agent === 'mentions'
                              ? 'Analizando...'
                              : 'Agente 5'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-pill"
                            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                            disabled={busyAction === `toggle-q-${item.id}`}
                            onClick={() => handleToggleQueryActive(item)}
                          >
                            {item.activa === false ? 'Activar' : 'Pausar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-pill"
                            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                            onClick={() => {
                              setEditingQueryId(item.id);
                              setEditQueryText(item.consulta || '');
                            }}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-pill"
                            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                            disabled={busyAction === `del-q-${item.id}`}
                            onClick={() => handleDeleteQuery(item.id)}
                          >
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                    {canWrite && editingQueryId === item.id && (
                      <div className="crud-inline-edit">
                        <input
                          type="text"
                          className="form-input"
                          value={editQueryText}
                          onChange={(e) => setEditQueryText(e.target.value)}
                          placeholder="Texto de la consulta (mín. 5 caracteres)"
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busyAction === `edit-q-${item.id}` || editQueryText.trim().length < 5}
                          onClick={() => handleSaveQueryEdit(item.id)}
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setEditingQueryId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Derecha: Aside destacado Conclusión de Órbita (IA) */}
          <aside className="geo-ai-aside" aria-label="Conclusión de Órbita IA">
            <div className="geo-ai-aside-head">
              <span className="geo-ai-mono-label">
                <Sparkles size={15} /> Conclusión de Órbita (IA)
              </span>
              <span className="geo-review-pill">Sujeta a revisión</span>
            </div>

            {conclusionData ? (
              <>
                {conclusionData.bullets.length > 0 ? (
                  <ul className="dash-context-list" style={{ marginBottom: 12 }}>
                    {conclusionData.bullets.map((b, idx) => (
                      <li key={idx} className="login-roles-text" style={{ marginBottom: 4 }}>
                        {b}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="login-roles-text" style={{ whiteSpace: 'pre-line' }}>
                    {conclusionData.text}
                  </p>
                )}

                {conclusionData.sources.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div className="card-step" style={{ marginBottom: 6, color: '#E6FF3A' }}>
                      Fuentes de hallazgos ({conclusionData.sources.length})
                    </div>
                    <ul className="dash-context-list">
                      {conclusionData.sources.map((src, idx) => (
                        <li key={idx}>
                          <strong>{src.titulo}</strong>
                          {src.canal ? ` (${src.canal})` : ''}{' '}
                          <a
                            href={src.url_fuente}
                            target="_blank"
                            rel="noreferrer"
                            className="stitch-link-light"
                            style={{ marginLeft: 4 }}
                          >
                            Abrir fuente →
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {canWrite ? (
                  <div className="geo-link-box">
                    {campaigns.length > 0 && (
                      <select
                        aria-label="Campaña destino para vincular hallazgo GEO"
                        className="form-input geo-link-select"
                        value={selectedLinkCampaignId}
                        onChange={(e) => {
                          setSelectedLinkCampaignId(e.target.value);
                          setLinkSuccess('');
                          setLinkError('');
                        }}
                      >
                        {campaigns.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre}
                          </option>
                        ))}
                      </select>
                    )}

                    <div className="geo-link-actions">
                      {campaigns.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-volt btn-pill"
                          disabled={linking || !selectedLinkCampaignId}
                          onClick={() => handleSaveGeoToCampaign(latestAiConclusion)}
                        >
                          {linking ? 'Guardando...' : 'Guardar hallazgo en campaña'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-pill"
                        onClick={() => handleSendGeoToPilot(latestAiConclusion)}
                      >
                        Llevar al Piloto Visual →
                      </button>
                    </div>

                    {linkError && (
                      <div className="form-alert form-alert-error" role="alert">
                        {linkError}
                      </div>
                    )}
                    {linkSuccess && (
                      <div className="form-alert form-alert-success" role="status">
                        <span>{linkSuccess} </span>
                        <Link
                          to={`/campanas?campanaId=${encodeURIComponent(selectedLinkCampaignId)}`}
                          className="inline-link"
                        >
                          Ver campaña →
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link to="/campanas" className="btn btn-volt btn-pill" style={{ width: '100%' }}>
                    Ver Campañas →
                  </Link>
                )}
              </>
            ) : (
              <>
                <p className="login-roles-text">
                  Aún no hay una conclusión generada por los agentes GEO o de competencia. Ejecuta el
                  Agente 4 (Observador GEO), Agente 5 (Menciones) o Agente 3 (Inteligencia
                  Competitiva) para obtener una síntesis trazable.
                </p>
                <button
                  type="button"
                  className="btn btn-volt btn-pill"
                  style={{ width: '100%' }}
                  onClick={handleFocusNewQuery}
                >
                  Ejecutar análisis GEO arriba ↑
                </button>
              </>
            )}
          </aside>
        </section>

        {/* Controles de Marcas, Competidores y Agente 3 */}
        <section className="dash-section" style={{ marginTop: 40 }}>
          <div className="eyebrow">MARCAS, COMPETIDORES E INTELIGENCIA</div>
          <h2 className="section-heading" style={{ fontSize: '1.55rem', marginBottom: 16 }}>
            Entorno competitivo observado
          </h2>

          <div className="grid-3">
            <div className="card" style={{ background: '#EFE9DC' }}>
              <div className="card-step">Marcas propias ({brands.length})</div>
              {brands.length === 0 ? (
                <p className="card-text">Sin marcas registradas.</p>
              ) : (
                <div className="audience-pills">
                  {brands.map((b) => (
                    <span key={b.id} className="pill pill-dato pill-removable">
                      <span>{b.nombre}</span>
                      {canWrite && (
                        <button
                          type="button"
                          className="pill-remove-btn"
                          aria-label={`Eliminar marca ${b.nombre}`}
                          disabled={busyAction === `del-brand-${b.id}`}
                          onClick={() => handleDeleteBrand(b)}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {canWrite && (
                <form className="geo-inline-form" onSubmit={handleAddBrand}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nueva marca..."
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyAction === 'brand'}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              )}
            </div>

            <div className="card" style={{ background: '#EFE9DC' }}>
              <div className="card-step">Competidores observados ({competitors.length})</div>
              {competitors.length === 0 ? (
                <p className="card-text">Sin competidores registrados.</p>
              ) : (
                <div className="audience-pills">
                  {competitors.map((c) => (
                    <span key={c.id} className="pill pill-removable">
                      <span>{c.nombre}</span>
                      {canWrite && (
                        <button
                          type="button"
                          className="pill-remove-btn"
                          aria-label={`Eliminar competidor ${c.nombre}`}
                          disabled={busyAction === `del-comp-${c.id}`}
                          onClick={() => handleDeleteCompetitor(c)}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {canWrite && (
                <form className="geo-inline-form" onSubmit={handleAddCompetitor}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nuevo competidor..."
                    value={newCompetitor}
                    onChange={(e) => setNewCompetitor(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyAction === 'competitor'}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              )}
            </div>

            <div className="card" style={{ background: '#EFE9DC' }}>
              <div className="card-step">Agente 3 · Inteligencia Competitiva</div>
              {canWrite ? (
                <form style={{ display: 'grid', gap: 10 }} onSubmit={handleRunCompetitiveIntel}>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="Consulta sobre competidores..."
                    value={intelPrompt}
                    onChange={(e) => setIntelPrompt(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-lilac btn-pill"
                    disabled={busyAction === 'intel'}
                  >
                    <Sparkles size={15} />
                    {busyAction === 'intel' ? 'Analizando...' : 'Ejecutar Agente 3'}
                  </button>
                </form>
              ) : (
                <p className="card-text">Disponible solo para roles administrador y analista.</p>
              )}
            </div>
          </div>
        </section>

        {/* Mapa de Ecos (Diseño Stitch) */}
        <section id="mapa-ecos" ref={echoSectionRef} className="dash-section">
          <div className="eyebrow">
            <Radar size={15} /> MAPA DE ECOS · CONSTELACIÓN NARRATIVA
          </div>
          <h2 className="section-heading" style={{ fontSize: '1.65rem', marginBottom: 14 }}>
            Mapa de Ecos
          </h2>

          {/* Barra de filtros pill */}
          <div className="camp-filter-tabs" role="tablist" aria-label="Filtrar ecos y narrativas">
            <button
              type="button"
              role="tab"
              aria-selected={echoFilter === 'todos'}
              className={`camp-tab-pill ${echoFilter === 'todos' ? 'active' : ''}`}
              onClick={() => setEchoFilter('todos')}
            >
              Todos los temas ({observedItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={echoFilter === 'solido'}
              className={`camp-tab-pill ${echoFilter === 'solido' ? 'active' : ''}`}
              onClick={() => setEchoFilter('solido')}
            >
              Eco sólido ({citedCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={echoFilter === 'sin_eco'}
              className={`camp-tab-pill ${echoFilter === 'sin_eco' ? 'active' : ''}`}
              onClick={() => setEchoFilter('sin_eco')}
            >
              Sin eco en tu web ({gapItems.length})
            </button>
          </div>

          {/* Bloque principal 2 columnas (8 / 4) */}
          <div className="echo-stitch-grid">
            {/* Izquierda: Constelación narrativa (#06392C) */}
            <div className="echo-constellation-card">
              <div className="echo-constellation-head">
                <div>
                  <div className="login-roles-label">CONSTELACIÓN NARRATIVA</div>
                  <h3 className="stitch-camp-title text-light">
                    Dónde resuena cada relato de marca
                  </h3>
                </div>
                <div className="echo-legend">
                  <span className="echo-legend-item">
                    <span className="confirm-volt-dot" aria-hidden="true" /> Eco propio
                  </span>
                  <span className="echo-legend-item">
                    <span className="echo-dot-lilac" aria-hidden="true" /> Terceros / IA
                  </span>
                </div>
              </div>

              {/* Desktop SVG */}
              <div className="echo-desktop-only">
                <EchoMapSvg
                  echoMap={echoMap}
                  activeBrandName={activeBrandName}
                  selectedNodeId={selectedNode?.id}
                  onSelectNode={(node) => setSelectedNode(node)}
                />
              </div>

              {/* Mobile compact 2-col grid */}
              <div className="echo-mobile-only">
                {(echoMap?.nodes || []).length === 0 ? (
                  <div className="echo-empty-dark">
                    <p>Aún no hay nodos registrados en el Mapa de Ecos.</p>
                  </div>
                ) : (
                  <div className="echo-mobile-grid">
                    {(echoMap?.nodes || []).map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        className={`echo-mobile-node ${selectedNode?.id === node.id ? 'active' : ''}`}
                        onClick={() => setSelectedNode(node)}
                      >
                        <span className="echo-mobile-type">{node.tipo || node.type}</span>
                        <strong>{node.label || node.etiqueta || node.id}</strong>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedNode && (
                <div className="echo-selected-dark">
                  <div className="login-roles-label">
                    NODO SELECCIONADO ({selectedNode.tipo || selectedNode.type})
                  </div>
                  <strong>{selectedNode.label || selectedNode.etiqueta || selectedNode.id}</strong>
                  {selectedNode.url && (
                    <p className="stitch-meta-light">Fuente: {selectedNode.url}</p>
                  )}
                </div>
              )}

              <div className="echo-constellation-footer">
                <span className="stitch-meta-light">
                  {echoMap?.nodes?.length || 0} nodos · {echoMap?.edges?.length || 0} conexiones
                  {echoMap?.summary?.total_menciones != null
                    ? ` · ${echoMap.summary.total_menciones} menciones`
                    : ''}
                </span>
                <button
                  type="button"
                  className="stitch-link-light"
                  style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  Volver a Observatorio GEO ↑
                </button>
              </div>
            </div>

            {/* Derecha: Prioridad editorial */}
            <aside className="echo-priority-card">
              <div className="dash-camp-top">
                <span className="card-step" style={{ marginBottom: 0 }}>
                  PRIORIDAD EDITORIAL
                </span>
                <span className="status-pill status-pill-volt">
                  {gapItems.length} hueco{gapItems.length === 1 ? '' : 's'}
                </span>
              </div>
              <h3 className="stitch-camp-title">Dónde falta tu voz</h3>

              {gapItems.length === 0 ? (
                <p className="card-text">
                  No hay brechas pendientes detectadas en las consultas actuales.
                </p>
              ) : (
                <ul className="dash-context-list">
                  {gapItems.slice(0, 4).map((g) => (
                    <li key={g.id}>
                      <strong>“{g.consulta}”</strong>
                      <span className="hero-note">Sin mención directa en última lectura</span>
                    </li>
                  ))}
                </ul>
              )}

              <Link to="/chat" className="btn btn-primary btn-pill" style={{ width: '100%' }}>
                Redactar borrador en chat →
              </Link>
            </aside>
          </div>

          {/* Grilla inferior de ecos filtrables */}
          {filteredEchoCards.length > 0 && (
            <div className="grid-2" style={{ marginTop: 22 }}>
              {filteredEchoCards.map((item) => (
                <article
                  key={item.id}
                  className={
                    item.hasBrandMention
                      ? 'geo-editorial-card'
                      : 'geo-editorial-card stitch-camp-ink-border'
                  }
                >
                  <div className="dash-camp-top">
                    <span
                      className={
                        item.hasBrandMention
                          ? 'status-pill status-pill-lilac'
                          : 'status-pill status-pill-volt'
                      }
                    >
                      {item.hasBrandMention ? 'Eco sólido' : 'Sin eco en tu web'}
                    </span>
                    <span className="dash-camp-date">{formatDate(item.fecha)}</span>
                  </div>
                  <h3 className="geo-question-title">“{item.consulta}”</h3>
                  <div className="stitch-quick-links">
                    {canWrite && campaigns.length > 0 ? (
                      <button
                        type="button"
                        className="inline-link"
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                        disabled={linking}
                        onClick={() => handleSaveGeoToCampaign(item.consulta)}
                      >
                        Guardar en campaña →
                      </button>
                    ) : null}
                    {canWrite ? (
                      <button
                        type="button"
                        className="inline-link"
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                        onClick={() => handleSendGeoToPilot(item.consulta)}
                      >
                        Llevar al Piloto Visual →
                      </button>
                    ) : (
                      <Link to="/campanas" className="inline-link">
                        Ver Campañas →
                      </Link>
                    )}
                    <Link to="/chat" className="inline-link">
                      Trabajar en Chat →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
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
