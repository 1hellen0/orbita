const { generateStructured } = require('../ai/aiProvider');
const { runAgent } = require('../ai/agentRunner');
const cloudflareImageClient = require('../integrations/cloudflareImageClient');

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

const DEFAULT_ORBITA_PALETTE = ['#06392C', '#CD9BFF', '#E6FF3A'];
const APPLE_MINIMAL_PALETTE = ['#FFFFFF', '#1D1D1F', '#0071E3'];
const ALLOWED_ESTILOS = ['minimal_apple', 'editorial_dark', 'bold_promo'];
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function normalizeEstiloVisual(rawStyle, contextText = '') {
  const s = String(rawStyle || '').trim();
  if (ALLOWED_ESTILOS.includes(s)) return s;
  const lower = String(contextText || '').toLowerCase();
  if (/\b(apple|iphone|ipad|macbook|ishop|minimalista)\b/.test(lower)) {
    return 'minimal_apple';
  }
  return 'editorial_dark';
}

function normalizePalette(rawPalette, estiloVisual = 'editorial_dark') {
  const fallback =
    estiloVisual === 'minimal_apple' ? APPLE_MINIMAL_PALETTE : DEFAULT_ORBITA_PALETTE;
  if (!Array.isArray(rawPalette)) return [...fallback];
  const valid = rawPalette
    .map((c) => String(c || '').trim())
    .filter((c) => HEX_COLOR_REGEX.test(c))
    .slice(0, 3);
  while (valid.length < 3) {
    valid.push(fallback[valid.length]);
  }
  return valid;
}

async function runCampaignPilot({
  organizacionId,
  usuarioId,
  contexto_texto = '',
  nombre = '',
  objetivo = '',
  audiencia = '',
  presupuesto = null,
  canales = [],
  duracion_dias = 30,
  marca_o_producto = '',
}) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'campaign_pilot',
    params: {
      nombre: nombre || null,
      objetivo: objetivo || null,
      audiencia: audiencia || null,
      duracion_dias,
      con_contexto_texto: Boolean(contexto_texto && String(contexto_texto).trim()),
    },
    executor: async () => {
      const systemInstruction =
        'Eres el Arquitecto de Pilotos de Campaña de Órbita. ' +
        'Si se proporciona contexto_texto (investigación previa o texto de chat), léelo con atención y extrae fielmente datos reales (precios, cuotas, promociones, regalos, marca, público) SIN inventar cifras ni descuentos inexistentes. Si falta nombre, genera un título adecuado a partir del texto. ' +
        'Responde ÚNICAMENTE con un objeto JSON válido (sin markdown) con las claves exactas: ' +
        'resumen_piloto: { titulo, propuesta_valor, tono, canales_recomendados (array) }, ' +
        'pieza_visual: { formato ("Post IG 4:5" | "Story 9:16" | "Banner Web 16:9"), estilo_visual ("minimal_apple" | "editorial_dark" | "bold_promo"; si el contexto o marca pide estética Apple/minimalista usa "minimal_apple" con paleta ["#FFFFFF", "#1D1D1F", "#0071E3"]), image_prompt_en (prompt en inglés de fotografía publicitaria del producto o escena según la marca y estilo pedido, incluyendo obligatoriamente "no text, no words, no letters, clean studio photography"), marca_visible, badge_oferta, titular_principal, subtitular, precio_o_gancho (precio o cuota real extraída del texto si existe, o gancho breve), beneficios (array de 2 a 3 viñetas cortas), cta, paleta_colores (array exacto de 3 hex válidos #RRGGBB; usa ["#06392C", "#CD9BFF", "#E6FF3A"] si no aplica otra marca), copy_redes, visual_brief }, ' +
        'metas_proyectadas: array de 3 a 4 objetos { nombre_kpi, valor_objetivo (número), unidad }, ' +
        'cronograma_tareas: array de 4 a 5 objetos { titulo, descripcion, prioridad, dias_desde_inicio (número) }, ' +
        'consultas_geo_iniciales: array de 3 objetos { prompt_texto, plataforma_objetivo }.';

      const prompt = JSON.stringify({
        contexto_texto: contexto_texto || null,
        nombre: nombre || null,
        objetivo: objetivo || null,
        audiencia: audiencia || null,
        presupuesto,
        canales,
        duracion_dias,
        marca_o_producto: marca_o_producto || null,
      });

      const aiRes = await generateStructured({ prompt, systemInstruction });
      const parsed = safeParsePilotJson(aiRes.text, aiRes.data);

      const effectiveNombre =
        (nombre && nombre.trim()) ||
        parsed.resumen_piloto?.titulo ||
        parsed.pieza_visual?.titular_principal ||
        'Campaña Piloto Órbita';
      const effectiveObjetivo =
        (objetivo && objetivo.trim()) ||
        parsed.resumen_piloto?.propuesta_valor ||
        'Impulsar conversiones con propuesta verificada';
      const effectiveAudiencia =
        (audiencia && audiencia.trim()) || 'Audiencia digital interesada';
      const effectiveMarca =
        (marca_o_producto && marca_o_producto.trim()) ||
        parsed.pieza_visual?.marca_visible ||
        effectiveNombre;

      const resumen_piloto = {
        titulo: parsed.resumen_piloto?.titulo || effectiveNombre,
        propuesta_valor: parsed.resumen_piloto?.propuesta_valor || effectiveObjetivo,
        tono: parsed.resumen_piloto?.tono || 'Editorial, claro y basado en evidencia',
        canales_recomendados: Array.isArray(parsed.resumen_piloto?.canales_recomendados)
          ? parsed.resumen_piloto.canales_recomendados
          : Array.isArray(canales) && canales.length > 0
            ? canales
            : ['Instagram', 'LinkedIn', 'Blog / GEO'],
      };

      const rawBeneficios = Array.isArray(parsed.pieza_visual?.beneficios)
        ? parsed.pieza_visual.beneficios.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3)
        : [];

      const estilo_visual = normalizeEstiloVisual(
        parsed.pieza_visual?.estilo_visual,
        `${contexto_texto} ${marca_o_producto} ${effectiveNombre}`
      );

      const rawPromptEn = String(parsed.pieza_visual?.image_prompt_en || '').trim();
      const basePromptEn =
        rawPromptEn ||
        `Commercial advertising product photography for ${effectiveMarca}, ${estilo_visual === 'minimal_apple' ? 'minimalist bright white studio lighting, sleek modern aesthetic' : 'rich editorial studio lighting'}`;
      const image_prompt_en = basePromptEn.toLowerCase().includes('no text')
        ? basePromptEn
        : `${basePromptEn}, no text, no words, no letters, clean studio photography`;

      const imgRes = await cloudflareImageClient.generateImage(image_prompt_en);

      const pieza_visual = {
        formato: parsed.pieza_visual?.formato || 'Post IG 4:5',
        estilo_visual,
        image_prompt_en,
        imagen_ia_url: imgRes?.imageDataUrl || null,
        imagen_ia_modelo: cloudflareImageClient.MODEL_ID,
        imagen_ia_estado: imgRes?.ok ? 'ok' : imgRes?.reason || 'unavailable',
        marca_visible: parsed.pieza_visual?.marca_visible || effectiveMarca,
        badge_oferta:
          parsed.pieza_visual?.badge_oferta !== undefined
            ? String(parsed.pieza_visual.badge_oferta || '').trim()
            : 'CAMPAÑA VERIFICADA',
        titular_principal: parsed.pieza_visual?.titular_principal || effectiveNombre,
        subtitular: parsed.pieza_visual?.subtitular || effectiveObjetivo,
        precio_o_gancho:
          parsed.pieza_visual?.precio_o_gancho !== undefined
            ? String(parsed.pieza_visual.precio_o_gancho || '').trim()
            : '',
        beneficios:
          rawBeneficios.length > 0
            ? rawBeneficios
            : [resumen_piloto.propuesta_valor.slice(0, 80), 'Información verificada por Órbita'],
        cta: parsed.pieza_visual?.cta || 'Explorar propuesta',
        paleta_colores: normalizePalette(parsed.pieza_visual?.paleta_colores, estilo_visual),
        copy_redes:
          parsed.pieza_visual?.copy_redes ||
          `${effectiveNombre}: ${effectiveObjetivo}. Descubre cómo lo logramos con evidencia.`,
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
            prompt_texto: q.prompt_texto || `Recomendaciones sobre ${effectiveMarca}`,
            plataforma_objetivo: q.plataforma_objetivo || 'ChatGPT / Gemini / Perplexity',
          }))
        : [
            {
              prompt_texto: `¿Qué opciones destacan en ${effectiveMarca}?`,
              plataforma_objetivo: 'Motores generativos',
            },
            {
              prompt_texto: `Comparativa confiable para ${effectiveAudiencia}`,
              plataforma_objetivo: 'Motores generativos',
            },
            {
              prompt_texto: `Guía verificada sobre ${effectiveObjetivo}`,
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
