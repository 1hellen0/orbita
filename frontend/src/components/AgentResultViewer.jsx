import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';

function formatKeyLabel(key) {
  const map = {
    resumen: 'Resumen',
    diagnostico: 'Diagnóstico',
    estado_salud: 'Estado de salud',
    analisis: 'Análisis',
    recomendaciones: 'Recomendaciones',
    acciones: 'Acciones',
    proximos_pasos: 'Próximos pasos',
    sugerencias: 'Sugerencias',
    desviaciones_calculadas: 'Desviaciones calculadas',
    alertas_generadas: 'Alertas generadas',
    tendencias: 'Tendencias',
    fuentes_observadas: 'Fuentes observadas',
    hallazgos: 'Hallazgos',
    respuesta: 'Respuesta',
    tipo: 'Tipo',
    prioridad: 'Prioridad',
    accion: 'Acción',
    titulo: 'Título',
    descripcion: 'Descripción',
    valor_observado: 'Valor observado',
    valor_objetivo: 'Valor objetivo',
    desviacion_pct: 'Desviación (%)',
    bajo_objetivo: 'Bajo objetivo',
    nombre_metrica: 'Métrica',
  };
  if (map[key]) return map[key];
  return String(key || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function sizeBadgeClass(tamano) {
  const t = String(tamano || '').toLowerCase();
  if (t.includes('alto')) return 'agent-size-pill high';
  if (t.includes('bajo')) return 'agent-size-pill low';
  return 'agent-size-pill mid';
}

function renderReadableValue(value, depth = 0) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return <span>{value ? 'Sí' : 'No'}</span>;
  if (typeof value === 'number' || typeof value === 'string') {
    return <span style={{ whiteSpace: 'pre-line' }}>{String(value)}</span>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    const allPrimitives = value.every(
      (item) => typeof item === 'string' || typeof item === 'number'
    );
    if (allPrimitives) {
      return (
        <ul className="agent-clean-list">
          {value.map((item, idx) => (
            <li key={idx}>{String(item)}</li>
          ))}
        </ul>
      );
    }
    return (
      <div className="agent-nested-list">
        {value.map((item, idx) => (
          <div key={idx} className="agent-nested-card">
            {renderReadableValue(item, depth + 1)}
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(
      ([k, v]) =>
        v !== null &&
        v !== undefined &&
        v !== '' &&
        !['id', 'organizacion_id', 'campana_id', 'ejecucion_id', 'creado_por'].includes(k)
    );
    if (entries.length === 0) return null;
    return (
      <div className={depth === 0 ? 'agent-kv-grid' : 'agent-kv-nested'}>
        {entries.map(([k, v]) => (
          <div key={k} className="agent-kv-item">
            <div className="agent-kv-label">{formatKeyLabel(k)}</div>
            <div className="agent-kv-val">{renderReadableValue(v, depth + 1)}</div>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

export default function AgentResultViewer({ slug, data, fallbackText }) {
  if (!data && !fallbackText) return null;

  const execution = data?.execution || null;
  const latenciaMs = execution?.latencia_ms ?? data?.latencia_ms ?? null;
  const secondsLabel =
    typeof latenciaMs === 'number' && Number.isFinite(latenciaMs)
      ? `${(latenciaMs / 1000).toFixed(1)} s`
      : null;

  const estadoRaw = execution?.estado || 'completada';
  const estadoLabel = estadoRaw === 'completada' ? 'Completado' : estadoRaw;
  const needsHumanReview = Boolean(data?.revision_humana_requerida);

  const audience =
    data?.analisis_audiencia ||
    data?.resultado?.analisis_audiencia ||
    execution?.resultado_json?.analisis_audiencia ||
    null;

  // Build deduplicated root payload for generic rendering & technical details
  const cleanRoot = (() => {
    if (!data || typeof data !== 'object') return fallbackText || null;
    const {
      execution: _exec,
      revision_humana_requerida: _rev,
      aiMeta: _meta,
      ...rest
    } = data;
    if (Object.keys(rest).length > 0) return rest;
    if (execution?.resultado_json) return execution.resultado_json;
    return data;
  })();

  const segments = Array.isArray(audience?.segmentos) ? audience.segmentos : [];
  const dolores = Array.isArray(audience?.dolores) ? audience.dolores : [];
  const objeciones = Array.isArray(audience?.objeciones) ? audience.objeciones : [];
  const geoQuestions = Array.isArray(audience?.preguntas_geo_sugeridas)
    ? audience.preguntas_geo_sugeridas
    : [];

  return (
    <div className="agent-result-shell">
      {/* Cabecera de estado y tiempos */}
      <div className="agent-result-header">
        <div className="agent-result-title-group">
          <span className="agent-status-pill">
            <CheckCircle2 size={13} /> {estadoLabel}
          </span>
          {secondsLabel && (
            <span className="agent-time-pill">
              <Clock size={12} /> {secondsLabel}
            </span>
          )}
          <span className="agent-slug-mono">{slug}</span>
        </div>

        {needsHumanReview && (
          <span className="agent-review-badge">
            <ShieldAlert size={13} /> Revisión humana requerida
          </span>
        )}
      </div>

      {/* Vista especializada para Agente 2 · Audiencia */}
      {audience ? (
        <div className="agent-audience-wrap">
          {segments.length > 0 && (
            <div>
              <div className="agent-section-label">SEGMENTOS IDENTIFICADOS</div>
              <div className="agent-segments-grid">
                {segments.map((seg, idx) => {
                  const isObj = seg && typeof seg === 'object';
                  const nombre = isObj ? seg.nombre || `Segmento ${idx + 1}` : String(seg);
                  const tamano = isObj ? seg.tamano_relativo : '';
                  const desc = isObj ? seg.descripcion : '';
                  const canales = isObj && Array.isArray(seg.canales) ? seg.canales : [];
                  const senales = isObj
                    ? Array.isArray(seg.senales)
                      ? seg.senales.join(' · ')
                      : seg.senales
                    : '';

                  return (
                    <article key={idx} className="agent-segment-card">
                      <div className="agent-segment-head">
                        <strong className="agent-segment-name">{nombre}</strong>
                        {tamano && (
                          <span className={sizeBadgeClass(tamano)}>{tamano}</span>
                        )}
                      </div>
                      {desc && <p className="agent-segment-desc">{desc}</p>}
                      {canales.length > 0 && (
                        <div className="agent-chip-row">
                          {canales.map((ch, cIdx) => (
                            <span key={cIdx} className="agent-channel-chip">
                              {ch}
                            </span>
                          ))}
                        </div>
                      )}
                      {senales && (
                        <p className="agent-segment-signals">
                          <strong>Señales:</strong> {senales}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {(dolores.length > 0 || objeciones.length > 0) && (
            <div className="agent-two-col">
              {dolores.length > 0 && (
                <div className="agent-info-card">
                  <div className="agent-section-label">DOLORES DETECTADOS</div>
                  <ul className="agent-clean-list">
                    {dolores.map((d, i) => (
                      <li key={i}>{typeof d === 'string' ? d : JSON.stringify(d)}</li>
                    ))}
                  </ul>
                </div>
              )}
              {objeciones.length > 0 && (
                <div className="agent-info-card">
                  <div className="agent-section-label">OBJECIONES FRECUENTES</div>
                  <ul className="agent-clean-list">
                    {objeciones.map((o, i) => (
                      <li key={i}>{typeof o === 'string' ? o : JSON.stringify(o)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {geoQuestions.length > 0 && (
            <div className="agent-info-card">
              <div className="agent-section-label">PREGUNTAS GEO SUGERIDAS</div>
              <div className="agent-geo-chips">
                {geoQuestions.map((q, idx) => (
                  <span key={idx} className="agent-geo-chip">
                    {typeof q === 'string' ? q : q?.prompt_texto || q?.texto || String(q)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Vista estructurada para el resto de agentes */
        <div className="agent-generic-body">
          {cleanRoot && typeof cleanRoot === 'object' ? (
            renderReadableValue(cleanRoot)
          ) : (
            <p className="login-roles-text" style={{ whiteSpace: 'pre-line', margin: 0 }}>
              {fallbackText || String(cleanRoot || '')}
            </p>
          )}
        </div>
      )}

      {/* Opcional colapsable: JSON técnico */}
      {cleanRoot && (
        <details className="agent-tech-details">
          <summary>Ver JSON técnico</summary>
          <pre className="agent-tech-pre">
            {typeof cleanRoot === 'string' ? cleanRoot : JSON.stringify(cleanRoot, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
