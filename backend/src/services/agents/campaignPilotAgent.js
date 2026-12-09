const { generateStructured } = require('../ai/aiProvider');
const { runAgent } = require('../ai/agentRunner');

function safeParsePilotJson(rawText, dataObj) {
  if (dataObj && typeof dataObj === 'object') {
    return dataObj;
  }
  const cleaned = String(rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  if (!cleaned) return {};
  try {
    return JSON.parse(cleaned);
  } catch (_err) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch (_e2) {
        return {};
      }
    }
    return {};
  }
}

async function runCampaignPilot({
  organizacionId,
  usuarioId,
  nombre,
  objetivo,
  audiencia,
  presupuesto = null,
  canales = [],
  duracion_dias = 30,
  marca_o_producto = '',
}) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'campaign_pilot',
    params: { nombre, objetivo, audiencia, duracion_dias },
    executor: async () => {
      const systemInstruction =
        'Eres el Arquitecto de Pilotos de Campaña de Órbita. Responde ÚNICAMENTE con un objeto JSON válido (sin markdown) con las claves exactas: ' +
        'resumen_piloto: { titulo, propuesta_valor, tono, canales_recomendados (array) }, ' +
        'pieza_visual: { formato, titular_principal, subtitular, cta, paleta_colores (array de hex), copy_redes, visual_brief }, ' +
        'metas_proyectadas: array de 3 a 4 objetos { nombre_kpi, valor_objetivo (número), unidad }, ' +
        'cronograma_tareas: array de 4 a 5 objetos { titulo, descripcion, prioridad, dias_desde_inicio (número) }, ' +
        'consultas_geo_iniciales: array de 3 objetos { prompt_texto, plataforma_objetivo }.';

      const prompt = JSON.stringify({
        nombre,
        objetivo,
        audiencia,
        presupuesto,
        canales,
        duracion_dias,
        marca_o_producto,
      });

      const aiRes = await generateStructured({ prompt, systemInstruction });
      const parsed = safeParsePilotJson(aiRes.text, aiRes.data);

      const resumen_piloto = {
        titulo: parsed.resumen_piloto?.titulo || nombre,
        propuesta_valor: parsed.resumen_piloto?.propuesta_valor || objetivo,
        tono: parsed.resumen_piloto?.tono || 'Editorial, claro y basado en evidencia',
        canales_recomendados: Array.isArray(parsed.resumen_piloto?.canales_recomendados)
          ? parsed.resumen_piloto.canales_recomendados
          : Array.isArray(canales) && canales.length > 0
            ? canales
            : ['LinkedIn', 'Instagram', 'Blog / GEO'],
      };

      const pieza_visual = {
        formato: parsed.pieza_visual?.formato || 'Carrusel / Pieza Editorial 4:5',
        titular_principal: parsed.pieza_visual?.titular_principal || nombre,
        subtitular: parsed.pieza_visual?.subtitular || objetivo,
        cta: parsed.pieza_visual?.cta || 'Explorar propuesta',
        paleta_colores:
          Array.isArray(parsed.pieza_visual?.paleta_colores) &&
          parsed.pieza_visual.paleta_colores.length > 0
            ? parsed.pieza_visual.paleta_colores
            : ['#06392C', '#CD9BFF', '#E6FF3A', '#F5F0E6'],
        copy_redes:
          parsed.pieza_visual?.copy_redes ||
          `${nombre}: ${objetivo}. Descubre cómo lo logramos con evidencia.`,
        visual_brief:
          parsed.pieza_visual?.visual_brief ||
          'Composición editorial limpia sobre papel cálido con acento verde esmeralda y llamado a la acción en voltio.',
      };

      const metas_proyectadas = Array.isArray(parsed.metas_proyectadas)
        ? parsed.metas_proyectadas.slice(0, 4).map((m) => ({
            nombre_kpi: m.nombre_kpi || 'Clics calificados',
            valor_objetivo: Number(m.valor_objetivo) || 100,
            unidad: m.unidad || 'unidades',
          }))
        : [
            { nombre_kpi: 'Alcance orgánico', valor_objetivo: 5000, unidad: 'impresiones' },
            { nombre_kpi: 'Clics a landing', valor_objetivo: 250, unidad: 'clics' },
            { nombre_kpi: 'Registros calificados', valor_objetivo: 30, unidad: 'leads' },
          ];

      const cronograma_tareas = Array.isArray(parsed.cronograma_tareas)
        ? parsed.cronograma_tareas.slice(0, 5).map((t, i) => ({
            titulo: t.titulo || `Hito ${i + 1} de campaña`,
            descripcion: t.descripcion || '',
            prioridad: t.prioridad || 'media',
            dias_desde_inicio: Number(t.dias_desde_inicio) || i * 3 + 1,
          }))
        : [
            {
              titulo: 'Definir brief y activos creativos',
              descripcion: 'Alinear pieza principal y copys con el equipo.',
              prioridad: 'alta',
              dias_desde_inicio: 1,
            },
            {
              titulo: 'Publicar contenido guía verificable',
              descripcion: 'Habilitar página de evidencia para citas GEO.',
              prioridad: 'alta',
              dias_desde_inicio: 4,
            },
            {
              titulo: 'Activar pauta y seguimiento KPI',
              descripcion: 'Monitorear métricas iniciales en Órbita.',
              prioridad: 'media',
              dias_desde_inicio: 7,
            },
            {
              titulo: 'Evaluar lecturas GEO y ajustar',
              descripcion: 'Revisar menciones y fuentes citadas.',
              prioridad: 'media',
              dias_desde_inicio: 14,
            },
          ];

      const consultas_geo_iniciales = Array.isArray(parsed.consultas_geo_iniciales)
        ? parsed.consultas_geo_iniciales.slice(0, 3).map((q) => ({
            prompt_texto: q.prompt_texto || `Recomendaciones sobre ${marca_o_producto || nombre}`,
            plataforma_objetivo: q.plataforma_objetivo || 'ChatGPT / Gemini / Perplexity',
          }))
        : [
            {
              prompt_texto: `¿Qué opciones destacan en ${marca_o_producto || nombre}?`,
              plataforma_objetivo: 'Motores generativos',
            },
            {
              prompt_texto: `Comparativa confiable para ${audiencia}`,
              plataforma_objetivo: 'Motores generativos',
            },
            {
              prompt_texto: `Guía verificada sobre ${objetivo}`,
              plataforma_objetivo: 'Motores generativos',
            },
          ];

      return {
        aiMeta: aiRes,
        resultado: {
          resumen_piloto,
          pieza_visual,
          metas_proyectadas,
          cronograma_tareas,
          consultas_geo_iniciales,
          revision_humana_requerida: true,
        },
      };
    },
  });
}

module.exports = { runCampaignPilot, safeParsePilotJson };
