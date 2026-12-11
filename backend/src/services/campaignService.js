const campaignModel = require('../models/campaignModel');

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function listCampaigns(organizacionId) {
  return campaignModel.listCampaigns(organizacionId);
}

async function getCampaignById(organizacionId, id) {
  const campaign = await campaignModel.getCampaignById(organizacionId, id);
  if (!campaign) {
    throw createError(404, 'Campaña no encontrada en esta organización.');
  }
  const canales = await campaignModel.listCampaignChannels(organizacionId, id);
  return { ...campaign, canales };
}

async function createCampaign({ organizacionId, creadaPor, canales = [], ...payload }) {
  const campaign = await campaignModel.createCampaign({
    organizacionId,
    marcaId: payload.marca_id || null,
    creadaPor,
    nombre: payload.nombre,
    descripcion: payload.descripcion || null,
    objetivo: payload.objetivo || null,
    publicoObjetivo: payload.publico_objetivo || null,
    estado: payload.estado || 'borrador',
    fechaLanzamientoAproximada: payload.fecha_lanzamiento_aproximada || null,
    fechaLanzamientoReal: payload.fecha_lanzamiento_real || null,
    presupuesto: payload.presupuesto ?? null,
    moneda: payload.moneda || null,
  });

  const savedChannels = [];
  if (Array.isArray(canales)) {
    for (const canal of canales) {
      if (typeof canal === 'string' && canal.trim()) {
        const ch = await campaignModel.addCampaignChannel({
          organizacionId,
          campanaId: campaign.id,
          canal,
        });
        if (ch) savedChannels.push(ch);
      }
    }
  }

  return { ...campaign, canales: savedChannels };
}

async function updateCampaign({ organizacionId, id, fields }) {
  const updated = await campaignModel.updateCampaign({ organizacionId, id, fields });
  if (!updated) {
    throw createError(404, 'Campaña no encontrada en esta organización.');
  }
  return updated;
}

async function listTasks(organizacionId, campanaId) {
  return campaignModel.listTasks(organizacionId, campanaId);
}

async function createTask({ organizacionId, campanaId, payload }) {
  return campaignModel.createTask({
    organizacionId,
    campanaId,
    asignadaA: payload.asignada_a || null,
    titulo: payload.titulo,
    descripcion: payload.descripcion || null,
    fechaLimite: payload.fecha_limite || null,
  });
}

async function updateTask({ organizacionId, campanaId, taskId, fields }) {
  const updated = await campaignModel.updateTask({ organizacionId, campanaId, taskId, fields });
  if (!updated) {
    throw createError(404, 'Tarea no encontrada en esta campaña.');
  }
  return updated;
}

async function listGoals(organizacionId, campanaId) {
  return campaignModel.listGoals(organizacionId, campanaId);
}

async function createGoal({ organizacionId, campanaId, payload }) {
  return campaignModel.createGoal({
    organizacionId,
    campanaId,
    nombreMetrica: payload.nombre_metrica,
    valorObjetivo: Number(payload.valor_objetivo),
    umbralDesviacionPct:
      payload.umbral_desviacion_pct !== undefined && payload.umbral_desviacion_pct !== null
        ? Number(payload.umbral_desviacion_pct)
        : null,
    unidad: payload.unidad || null,
    periodoInicio: payload.periodo_inicio || null,
    periodoFin: payload.periodo_fin || null,
  });
}

function calculateKpiDeviation(valorObservado, valorObjetivo) {
  const obs = Number(valorObservado);
  const obj = Number(valorObjetivo);
  if (!Number.isFinite(obs) || !Number.isFinite(obj) || obj <= 0) {
    return null;
  }
  const diffPct = Number((((obj - obs) / obj) * 100).toFixed(2));
  return {
    valor_observado: obs,
    valor_objetivo: obj,
    desviacion_pct: diffPct,
    bajo_objetivo: obs < obj,
  };
}

async function listMetrics(organizacionId, campanaId) {
  return campaignModel.listMetrics(organizacionId, campanaId);
}

async function recordMetric({ organizacionId, campanaId, usuarioId = null, payload }) {
  const metrica = await campaignModel.createMetric({
    organizacionId,
    campanaId,
    canal: payload.canal || null,
    nombreMetrica: payload.nombre_metrica,
    valor: Number(payload.valor),
    unidad: payload.unidad || null,
    periodoInicio: payload.periodo_inicio || null,
    periodoFin: payload.periodo_fin || null,
    fuente: payload.fuente || null,
  });

  const meta = await campaignModel.findGoalByMetricName(
    organizacionId,
    campanaId,
    payload.nombre_metrica
  );

  let desviacion = null;
  let alerta = null;

  if (meta) {
    desviacion = calculateKpiDeviation(metrica.valor, meta.valor_objetivo);
    const umbral =
      meta.umbral_desviacion_pct !== null && meta.umbral_desviacion_pct !== undefined
        ? Number(meta.umbral_desviacion_pct)
        : null;

    if (
      desviacion &&
      desviacion.bajo_objetivo &&
      umbral !== null &&
      desviacion.desviacion_pct > umbral
    ) {
      const todayIso = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
      alerta = await campaignModel.createAlertIdempotent({
        organizacionId,
        campanaId,
        asignadaA: usuarioId,
        tipo: `desviacion_kpi:${meta.nombre_metrica}`,
        mensaje: `La métrica '${meta.nombre_metrica}' registró ${desviacion.valor_observado} frente al objetivo ${desviacion.valor_objetivo} (desviación de ${desviacion.desviacion_pct}%, umbral ${umbral}%).`,
        programadaPara: todayIso,
      });
    }
  }

  return { metrica, desviacion, alerta };
}

async function listAlerts(organizacionId, campanaId) {
  return campaignModel.listAlertsByCampaign(organizacionId, campanaId);
}

async function updateAlertStatus({ organizacionId, alertId, estado }) {
  const updated = await campaignModel.updateAlertStatus({ organizacionId, alertId, estado });
  if (!updated) {
    throw createError(404, 'Alerta no encontrada en esta organización.');
  }
  return updated;
}

async function getTeamWorkload(organizacionId) {
  const { members, campaigns, tasks } = await campaignModel.getTeamWorkloadData(organizacionId);
  const campaignById = new Map(campaigns.map((c) => [c.id, c]));

  const miembros = members.map((member) => {
    const memberTasks = tasks.filter((t) => t.asignada_a === member.usuario_id);
    const completadas = memberTasks.filter((t) => Boolean(t.completada)).length;
    const pendientes = memberTasks.length - completadas;

    const campMap = new Map();
    campaigns
      .filter((c) => c.creada_por === member.usuario_id)
      .forEach((c) => campMap.set(c.id, { id: c.id, nombre: c.nombre, estado: c.estado }));
    memberTasks.forEach((t) => {
      const c = campaignById.get(t.campana_id);
      if (c && !campMap.has(c.id)) {
        campMap.set(c.id, { id: c.id, nombre: c.nombre, estado: c.estado });
      }
    });

    return {
      usuario_id: member.usuario_id,
      nombre: member.nombre,
      correo: member.correo,
      rol: member.rol,
      campanas: Array.from(campMap.values()),
      tareas: {
        pendientes,
        en_progreso: 0,
        completadas,
        total: memberTasks.length,
      },
    };
  });

  return {
    organizacion_id: organizacionId,
    total_miembros: miembros.length,
    miembros,
  };
}

async function commitPilot({
  organizacionId,
  creadaPor,
  nombre,
  objetivo = null,
  publico_objetivo = null,
  descripcion = null,
  presupuesto = null,
  moneda = 'USD',
  metas_proyectadas = [],
  cronograma_tareas = [],
  consultas_geo_iniciales = [],
  canales = [],
  pieza_visual = null,
  resumen_piloto = null,
}) {
  return campaignModel.commitPilotTransaction({
    organizacionId,
    creadaPor,
    campaignInput: {
      nombre,
      descripcion,
      objetivo,
      publico_objetivo,
      presupuesto,
      moneda,
    },
    goalsInput: metas_proyectadas,
    tasksInput: cronograma_tareas,
    geoQueriesInput: consultas_geo_iniciales,
    canalesInput: Array.isArray(canales) ? canales : [],
    piezaVisualInput: pieza_visual,
    resumenPilotoInput: resumen_piloto,
  });
}

async function listAnalyses(organizacionId, campanaId) {
  return campaignModel.listCampaignAnalyses(organizacionId, campanaId);
}

module.exports = {
  listCampaigns,
  getCampaignById,
  createCampaign,
  updateCampaign,
  listTasks,
  createTask,
  updateTask,
  listGoals,
  createGoal,
  listMetrics,
  recordMetric,
  calculateKpiDeviation,
  listAlerts,
  updateAlertStatus,
  listAnalyses,
  getTeamWorkload,
  commitPilot,
};
