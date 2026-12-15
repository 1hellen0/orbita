const db = require('../config/db');

async function listCampaigns(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
            publico_objetivo, estado, fecha_lanzamiento_aproximada, fecha_lanzamiento_real,
            presupuesto, moneda, creada_en, actualizada_en
     FROM campanas
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function getCampaignById(organizacionId, id) {
  const result = await db.query(
    `SELECT id, organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
            publico_objetivo, estado, fecha_lanzamiento_aproximada, fecha_lanzamiento_real,
            presupuesto, moneda, creada_en, actualizada_en
     FROM campanas
     WHERE organizacion_id = $1 AND id = $2
     LIMIT 1`,
    [organizacionId, id]
  );
  return result.rows[0] || null;
}

async function listCampaignChannels(organizacionId, campanaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, canal, creado_en
     FROM canales_campana
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY creado_en ASC`,
    [organizacionId, campanaId]
  );
  return result.rows;
}

async function addCampaignChannel({ organizacionId, campanaId, canal }) {
  const result = await db.query(
    `INSERT INTO canales_campana (organizacion_id, campana_id, canal)
     VALUES ($1, $2, $3)
     ON CONFLICT (campana_id, canal) DO NOTHING
     RETURNING id, organizacion_id, campana_id, canal, creado_en`,
    [organizacionId, campanaId, canal.trim()]
  );
  return result.rows[0] || null;
}

async function createCampaign({
  organizacionId,
  marcaId = null,
  creadaPor,
  nombre,
  descripcion = null,
  objetivo = null,
  publicoObjetivo = null,
  estado = 'borrador',
  fechaLanzamientoAproximada = null,
  fechaLanzamientoReal = null,
  presupuesto = null,
  moneda = null,
}) {
  const result = await db.query(
    `INSERT INTO campanas (
       organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
       publico_objetivo, estado, fecha_lanzamiento_aproximada, fecha_lanzamiento_real,
       presupuesto, moneda
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING id, organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
               publico_objetivo, estado, fecha_lanzamiento_aproximada, fecha_lanzamiento_real,
               presupuesto, moneda, creada_en, actualizada_en`,
    [
      organizacionId,
      marcaId,
      creadaPor,
      nombre.trim(),
      descripcion,
      objetivo,
      publicoObjetivo,
      estado,
      fechaLanzamientoAproximada,
      fechaLanzamientoReal,
      presupuesto,
      moneda,
    ]
  );
  return result.rows[0];
}

async function updateCampaign({ organizacionId, id, fields }) {
  const result = await db.query(
    `UPDATE campanas
     SET nombre = COALESCE($3, nombre),
         descripcion = COALESCE($4, descripcion),
         objetivo = COALESCE($5, objetivo),
         publico_objetivo = COALESCE($6, publico_objetivo),
         estado = COALESCE($7, estado),
         marca_id = COALESCE($8, marca_id),
         fecha_lanzamiento_aproximada = COALESCE($9, fecha_lanzamiento_aproximada),
         fecha_lanzamiento_real = COALESCE($10, fecha_lanzamiento_real),
         presupuesto = COALESCE($11, presupuesto),
         moneda = COALESCE($12, moneda),
         actualizada_en = now()
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id, organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
               publico_objetivo, estado, fecha_lanzamiento_aproximada, fecha_lanzamiento_real,
               presupuesto, moneda, creada_en, actualizada_en`,
    [
      organizacionId,
      id,
      fields.nombre !== undefined ? fields.nombre.trim() : null,
      fields.descripcion !== undefined ? fields.descripcion : null,
      fields.objetivo !== undefined ? fields.objetivo : null,
      fields.audiencia !== undefined
        ? fields.audiencia
        : fields.publico_objetivo !== undefined
          ? fields.publico_objetivo
          : null,
      fields.estado !== undefined ? fields.estado : null,
      fields.marca_id !== undefined ? fields.marca_id : null,
      fields.fecha_inicio !== undefined
        ? fields.fecha_inicio || null
        : fields.fecha_lanzamiento_aproximada !== undefined
          ? fields.fecha_lanzamiento_aproximada
          : null,
      fields.fecha_fin !== undefined
        ? fields.fecha_fin || null
        : fields.fecha_lanzamiento_real !== undefined
          ? fields.fecha_lanzamiento_real
          : null,
      fields.presupuesto_usd !== undefined
        ? fields.presupuesto_usd
        : fields.presupuesto !== undefined
          ? fields.presupuesto
          : null,
      fields.moneda !== undefined ? fields.moneda : null,
    ]
  );
  return result.rows[0] || null;
}

async function listTasks(organizacionId, campanaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, asignada_a, titulo, descripcion,
            completada, fecha_limite, completada_en, creada_en
     FROM tareas_campana
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY creada_en ASC`,
    [organizacionId, campanaId]
  );
  return result.rows;
}

async function createTask({
  organizacionId,
  campanaId,
  asignadaA = null,
  titulo,
  descripcion = null,
  fechaLimite = null,
}) {
  const result = await db.query(
    `INSERT INTO tareas_campana (organizacion_id, campana_id, asignada_a, titulo, descripcion, fecha_limite)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, organizacion_id, campana_id, asignada_a, titulo, descripcion,
               completada, fecha_limite, completada_en, creada_en`,
    [organizacionId, campanaId, asignadaA, titulo.trim(), descripcion, fechaLimite]
  );
  return result.rows[0];
}

async function updateTask({ organizacionId, campanaId, taskId, fields }) {
  const result = await db.query(
    `UPDATE tareas_campana
     SET titulo = COALESCE($4, titulo),
         descripcion = COALESCE($5, descripcion),
         asignada_a = COALESCE($6, asignada_a),
         completada = COALESCE($7, completada),
         fecha_limite = COALESCE($8, fecha_limite),
         completada_en = CASE
           WHEN $7 = true THEN COALESCE(completada_en, now())
           WHEN $7 = false THEN NULL
           ELSE completada_en
         END
     WHERE organizacion_id = $1 AND campana_id = $2 AND id = $3
     RETURNING id, organizacion_id, campana_id, asignada_a, titulo, descripcion,
               completada, fecha_limite, completada_en, creada_en`,
    [
      organizacionId,
      campanaId,
      taskId,
      fields.titulo !== undefined ? fields.titulo.trim() : null,
      fields.descripcion !== undefined ? fields.descripcion : null,
      fields.asignada_a !== undefined ? fields.asignada_a : null,
      fields.completada !== undefined ? fields.completada : null,
      fields.fecha_limite !== undefined ? fields.fecha_limite : null,
    ]
  );
  return result.rows[0] || null;
}

async function listGoals(organizacionId, campanaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, nombre_metrica, valor_objetivo,
            umbral_desviacion_pct, unidad, periodo_inicio, periodo_fin, creada_en
     FROM metas_campana
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY creada_en DESC`,
    [organizacionId, campanaId]
  );
  return result.rows;
}

async function createGoal({
  organizacionId,
  campanaId,
  nombreMetrica,
  valorObjetivo,
  umbralDesviacionPct = null,
  unidad = null,
  periodoInicio = null,
  periodoFin = null,
}) {
  const result = await db.query(
    `INSERT INTO metas_campana (
       organizacion_id, campana_id, nombre_metrica, valor_objetivo,
       umbral_desviacion_pct, unidad, periodo_inicio, periodo_fin
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, organizacion_id, campana_id, nombre_metrica, valor_objetivo,
               umbral_desviacion_pct, unidad, periodo_inicio, periodo_fin, creada_en`,
    [
      organizacionId,
      campanaId,
      nombreMetrica.trim(),
      valorObjetivo,
      umbralDesviacionPct,
      unidad,
      periodoInicio,
      periodoFin,
    ]
  );
  return result.rows[0];
}

async function findGoalByMetricName(organizacionId, campanaId, nombreMetrica) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, nombre_metrica, valor_objetivo,
            umbral_desviacion_pct, unidad, periodo_inicio, periodo_fin, creada_en
     FROM metas_campana
     WHERE organizacion_id = $1 AND campana_id = $2 AND LOWER(nombre_metrica) = LOWER($3)
     ORDER BY creada_en DESC
     LIMIT 1`,
    [organizacionId, campanaId, nombreMetrica.trim()]
  );
  return result.rows[0] || null;
}

async function listMetrics(organizacionId, campanaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, canal, nombre_metrica, valor,
            unidad, periodo_inicio, periodo_fin, fuente, observada_en
     FROM metricas_campana
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY observada_en DESC`,
    [organizacionId, campanaId]
  );
  return result.rows;
}

async function createMetric({
  organizacionId,
  campanaId,
  canal = null,
  nombreMetrica,
  valor,
  unidad = null,
  periodoInicio = null,
  periodoFin = null,
  fuente = null,
}) {
  const result = await db.query(
    `INSERT INTO metricas_campana (
       organizacion_id, campana_id, canal, nombre_metrica, valor,
       unidad, periodo_inicio, periodo_fin, fuente
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, organizacion_id, campana_id, canal, nombre_metrica, valor,
               unidad, periodo_inicio, periodo_fin, fuente, observada_en`,
    [
      organizacionId,
      campanaId,
      canal,
      nombreMetrica.trim(),
      valor,
      unidad,
      periodoInicio,
      periodoFin,
      fuente,
    ]
  );
  return result.rows[0];
}

async function createAlertIdempotent({
  organizacionId,
  campanaId,
  asignadaA = null,
  tipo,
  mensaje,
  programadaPara,
}) {
  const result = await db.query(
    `INSERT INTO alertas (organizacion_id, campana_id, asignada_a, tipo, mensaje, programada_para)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (campana_id, tipo, programada_para) DO NOTHING
     RETURNING id, organizacion_id, campana_id, asignada_a, tipo, mensaje,
               estado, programada_para, vista_en, creada_en`,
    [organizacionId, campanaId, asignadaA, tipo, mensaje, programadaPara]
  );
  return result.rows[0] || null;
}

async function listAlertsByCampaign(organizacionId, campanaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, campana_id, asignada_a, tipo, mensaje,
            estado, programada_para, vista_en, creada_en
     FROM alertas
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY creada_en DESC`,
    [organizacionId, campanaId]
  );
  return result.rows;
}

async function updateAlertStatus({ organizacionId, alertId, estado }) {
  const result = await db.query(
    `UPDATE alertas
     SET estado = $3,
         vista_en = CASE WHEN $3 IN ('vista', 'resuelta') THEN COALESCE(vista_en, now()) ELSE vista_en END
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id, organizacion_id, campana_id, asignada_a, tipo, mensaje,
               estado, programada_para, vista_en, creada_en`,
    [organizacionId, alertId, estado]
  );
  return result.rows[0] || null;
}

async function getTeamWorkloadData(organizacionId) {
  const [membersRes, campaignsRes, tasksRes] = await Promise.all([
    db.query(
      `SELECT m.usuario_id, u.nombre, u.correo, m.rol
       FROM miembros_organizacion m
       JOIN usuarios u ON u.id = m.usuario_id
       WHERE m.organizacion_id = $1 AND m.activo = true AND u.activo = true
       ORDER BY u.nombre ASC`,
      [organizacionId]
    ),
    db.query(
      `SELECT id, nombre, estado, creada_por
       FROM campanas
       WHERE organizacion_id = $1
       ORDER BY creada_en DESC`,
      [organizacionId]
    ),
    db.query(
      `SELECT id, campana_id, asignada_a, titulo, completada
       FROM tareas_campana
       WHERE organizacion_id = $1`,
      [organizacionId]
    ),
  ]);

  return {
    members: membersRes.rows || [],
    campaigns: campaignsRes.rows || [],
    tasks: tasksRes.rows || [],
  };
}

async function commitPilotTransaction({
  organizacionId,
  creadaPor,
  campaignInput,
  goalsInput = [],
  tasksInput = [],
  geoQueriesInput = [],
  canalesInput = [],
  piezaVisualInput = null,
  resumenPilotoInput = null,
}) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const campRes = await client.query(
      `INSERT INTO campanas (
         organizacion_id, creada_por, nombre, descripcion, objetivo, publico_objetivo, estado, presupuesto, moneda
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'planificacion', $7, $8)
       RETURNING id, organizacion_id, marca_id, creada_por, nombre, descripcion, objetivo,
                 publico_objetivo, estado, presupuesto, moneda, creada_en, actualizada_en`,
      [
        organizacionId,
        creadaPor,
        String(campaignInput.nombre || '').trim().slice(0, 180),
        campaignInput.descripcion || null,
        campaignInput.objetivo || null,
        campaignInput.publico_objetivo || null,
        campaignInput.presupuesto !== undefined && campaignInput.presupuesto !== '' && campaignInput.presupuesto !== null
          ? Number(campaignInput.presupuesto)
          : null,
        campaignInput.moneda || 'USD',
      ]
    );
    const campaign = campRes.rows[0];

    const goals = [];
    for (const g of goalsInput) {
      const gRes = await client.query(
        `INSERT INTO metas_campana (organizacion_id, campana_id, nombre_metrica, valor_objetivo, unidad)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, organizacion_id, campana_id, nombre_metrica, valor_objetivo, unidad, creada_en`,
        [
          organizacionId,
          campaign.id,
          String(g.nombre_kpi || g.nombre_metrica || 'KPI').slice(0, 100),
          Number(g.valor_objetivo) || 0,
          g.unidad ? String(g.unidad).slice(0, 40) : null,
        ]
      );
      goals.push(gRes.rows[0]);
    }

    const tasks = [];
    for (const t of tasksInput) {
      const days = Number(t.dias_desde_inicio);
      const fechaLimite = Number.isFinite(days) && days > 0
        ? new Date(Date.now() + days * 86400000).toISOString()
        : null;
      const tRes = await client.query(
        `INSERT INTO tareas_campana (organizacion_id, campana_id, titulo, descripcion, fecha_limite)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, organizacion_id, campana_id, titulo, descripcion, completada, fecha_limite, creada_en`,
        [
          organizacionId,
          campaign.id,
          String(t.titulo || 'Tarea de campaña').slice(0, 180),
          t.descripcion || null,
          fechaLimite,
        ]
      );
      tasks.push(tRes.rows[0]);
    }

    const geo_queries = [];
    for (const q of geoQueriesInput) {
      const texto = String(q.prompt_texto || q.texto || '').trim();
      if (!texto) continue;
      const etiquetas = q.plataforma_objetivo
        ? JSON.stringify([q.plataforma_objetivo])
        : null;
      const qRes = await client.query(
        `INSERT INTO consultas_geo (organizacion_id, creada_por, texto, etiquetas, frecuencia)
         VALUES ($1, $2, $3, $4::jsonb, 'bajo_demanda')
         RETURNING id, organizacion_id, creada_por, texto, etiquetas, frecuencia, activa, creada_en`,
        [organizacionId, creadaPor, texto, etiquetas]
      );
      geo_queries.push(qRes.rows[0]);
    }

    const rawChannels = Array.isArray(canalesInput)
      ? canalesInput
      : String(canalesInput || '').split(',');
    const canales = [...new Set(
      rawChannels.map((c) => String(c || '').trim().slice(0, 80)).filter(Boolean)
    )];
    const channels = [];
    for (const canal of canales) {
      const cRes = await client.query(
        `INSERT INTO canales_campana (organizacion_id, campana_id, canal)
         VALUES ($1, $2, $3)
         ON CONFLICT (campana_id, canal) DO NOTHING
         RETURNING id, organizacion_id, campana_id, canal, creado_en`,
        [organizacionId, campaign.id, canal]
      );
      if (cRes.rows[0]) channels.push(cRes.rows[0]);
    }

    let analysis = null;
    if (piezaVisualInput || resumenPilotoInput) {
      const aRes = await client.query(
        `INSERT INTO analisis_campana (
           organizacion_id, campana_id, tipo, resumen, recomendaciones, creado_por
         )
         VALUES ($1, $2, 'piloto_visual', $3, $4::jsonb, $5)
         RETURNING id, organizacion_id, campana_id, tipo, resumen, recomendaciones, creado_por, creado_en`,
        [
          organizacionId,
          campaign.id,
          resumenPilotoInput?.propuesta_valor
            ? String(resumenPilotoInput.propuesta_valor).slice(0, 5000)
            : null,
          JSON.stringify({
            resumen_piloto: resumenPilotoInput || null,
            pieza_visual: piezaVisualInput || null,
            canales,
          }),
          creadaPor,
        ]
      );
      analysis = aRes.rows[0];
    }

    await client.query('COMMIT');
    return { campaign, goals, tasks, geo_queries, channels, analysis };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listCampaignAnalyses(organizacionId, campanaId) {
  const res = await db.query(
    `SELECT id, organizacion_id, campana_id, tipo, resumen, recomendaciones, creado_por, creado_en
     FROM analisis_campana
     WHERE organizacion_id = $1 AND campana_id = $2
     ORDER BY creado_en DESC`,
    [organizacionId, campanaId]
  );
  return res.rows;
}

async function getTeamActivityData({ organizacionId, campanaId = null, limit = 40 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 40, 1), 100);
  const campFilter = campanaId ? 'AND c.id = $2' : '';
  const params = campanaId ? [organizacionId, campanaId, safeLimit] : [organizacionId, safeLimit];
  const limitParam = campanaId ? '$3' : '$2';

  const [campanasRes, tareasRes, iaRes, analisisRes, auditoriaRes] = await Promise.all([
    db.query(
      `SELECT c.id AS campana_id, c.nombre AS campana_nombre, c.estado, c.creada_en AS fecha,
              u.nombre AS usuario_nombre, m.rol AS usuario_rol
       FROM campanas c
       LEFT JOIN usuarios u ON u.id = c.creada_por
       LEFT JOIN miembros_organizacion m ON m.organizacion_id = c.organizacion_id AND m.usuario_id = c.creada_por
       WHERE c.organizacion_id = $1 ${campFilter}
       ORDER BY c.creada_en DESC
       LIMIT ${limitParam}`,
      params
    ),
    db.query(
      `SELECT t.id AS tarea_id, t.campana_id, c.nombre AS campana_nombre, t.titulo,
              t.completada, t.creada_en, t.completada_en,
              u.nombre AS usuario_nombre, m.rol AS usuario_rol
       FROM tareas_campana t
       JOIN campanas c ON c.id = t.campana_id AND c.organizacion_id = t.organizacion_id
       LEFT JOIN usuarios u ON u.id = t.asignada_a
       LEFT JOIN miembros_organizacion m ON m.organizacion_id = t.organizacion_id AND m.usuario_id = t.asignada_a
       WHERE t.organizacion_id = $1 ${campanaId ? 'AND t.campana_id = $2' : ''}
       ORDER BY COALESCE(t.completada_en, t.creada_en) DESC
       LIMIT ${limitParam}`,
      params
    ),
    db.query(
      `SELECT e.id AS ejecucion_id, e.agente, e.estado, e.creada_en AS fecha,
              COALESCE(e.parametros_json->>'campanaId', e.parametros_json->>'campana_id') AS campana_id,
              c.nombre AS campana_nombre,
              u.nombre AS usuario_nombre, m.rol AS usuario_rol
       FROM ejecuciones_ia e
       LEFT JOIN campanas c ON c.organizacion_id = e.organizacion_id
         AND c.id::text = COALESCE(e.parametros_json->>'campanaId', e.parametros_json->>'campana_id')
       LEFT JOIN usuarios u ON u.id = e.usuario_id
       LEFT JOIN miembros_organizacion m ON m.organizacion_id = e.organizacion_id AND m.usuario_id = e.usuario_id
       WHERE e.organizacion_id = $1
         ${campanaId ? "AND COALESCE(e.parametros_json->>'campanaId', e.parametros_json->>'campana_id') = $2::text" : ''}
       ORDER BY e.creada_en DESC
       LIMIT ${limitParam}`,
      params
    ),
    db.query(
      `SELECT a.id AS analisis_id, a.campana_id, c.nombre AS campana_nombre, a.tipo, a.creado_en AS fecha,
              u.nombre AS usuario_nombre, m.rol AS usuario_rol
       FROM analisis_campana a
       JOIN campanas c ON c.id = a.campana_id AND c.organizacion_id = a.organizacion_id
       LEFT JOIN usuarios u ON u.id = a.creado_por
       LEFT JOIN miembros_organizacion m ON m.organizacion_id = a.organizacion_id AND m.usuario_id = a.creado_por
       WHERE a.organizacion_id = $1 ${campanaId ? 'AND a.campana_id = $2' : ''}
       ORDER BY a.creado_en DESC
       LIMIT ${limitParam}`,
      params
    ),
    db.query(
      `SELECT ev.id AS evento_id, ev.accion, ev.entidad, ev.entidad_id, ev.resultado, ev.creado_en AS fecha,
              c.id AS campana_id, c.nombre AS campana_nombre,
              u.nombre AS usuario_nombre, m.rol AS usuario_rol
       FROM eventos_auditoria ev
       LEFT JOIN campanas c ON c.organizacion_id = ev.organizacion_id AND c.id = ev.entidad_id
       LEFT JOIN usuarios u ON u.id = ev.usuario_id
       LEFT JOIN miembros_organizacion m ON m.organizacion_id = ev.organizacion_id AND m.usuario_id = ev.usuario_id
       WHERE ev.organizacion_id = $1
         AND ev.entidad IN ('campana', 'campanas', 'tarea', 'tareas_campana', 'analisis', 'analisis_campana')
         ${campanaId ? 'AND ev.entidad_id = $2' : ''}
       ORDER BY ev.creado_en DESC
       LIMIT ${limitParam}`,
      params
    ),
  ]);

  return {
    campanas: campanasRes.rows || [],
    tareas: tareasRes.rows || [],
    ejecuciones: iaRes.rows || [],
    analisis: analisisRes.rows || [],
    auditoria: auditoriaRes.rows || [],
    limit: safeLimit,
  };
}

async function deleteCampaignTransaction({ organizacionId, actorUserId, id }) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM informes WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM analisis_campana WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM alertas WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM metricas_campana WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM metas_campana WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM tareas_campana WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`DELETE FROM canales_campana WHERE organizacion_id = $1 AND campana_id = $2`, [
      organizacionId,
      id,
    ]);
    const delRes = await client.query(
      `DELETE FROM campanas WHERE organizacion_id = $1 AND id = $2 RETURNING id, nombre`,
      [organizacionId, id]
    );
    if (!delRes.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query(
      `INSERT INTO eventos_auditoria (organizacion_id, usuario_id, accion, entidad, entidad_id, resultado)
       VALUES ($1, $2, 'campana_eliminada', 'campanas', $3, 'ok')`,
      [organizacionId, actorUserId, id]
    );
    await client.query('COMMIT');
    return delRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function deleteTask({ organizacionId, campanaId, taskId }) {
  const res = await db.query(
    `DELETE FROM tareas_campana
     WHERE organizacion_id = $1 AND campana_id = $2 AND id = $3
     RETURNING id`,
    [organizacionId, campanaId, taskId]
  );
  return res.rows[0] || null;
}

async function updateGoal({ organizacionId, campanaId, goalId, fields }) {
  const res = await db.query(
    `UPDATE metas_campana
     SET nombre_metrica = COALESCE($4, nombre_metrica),
         valor_objetivo = COALESCE($5, valor_objetivo),
         umbral_desviacion_pct = COALESCE($6, umbral_desviacion_pct),
         unidad = COALESCE($7, unidad)
     WHERE organizacion_id = $1 AND campana_id = $2 AND id = $3
     RETURNING id, organizacion_id, campana_id, nombre_metrica, valor_objetivo,
               umbral_desviacion_pct, unidad, periodo_inicio, periodo_fin, creada_en`,
    [
      organizacionId,
      campanaId,
      goalId,
      fields.nombre_metrica !== undefined ? fields.nombre_metrica.trim() : null,
      fields.valor_objetivo !== undefined ? fields.valor_objetivo : null,
      fields.umbral_desviacion_pct !== undefined ? fields.umbral_desviacion_pct : null,
      fields.unidad !== undefined ? fields.unidad : null,
    ]
  );
  const goal = res.rows[0] || null;
  if (!goal) return null;

  if (
    fields.valor_actual !== undefined &&
    fields.valor_actual !== null &&
    fields.valor_actual !== '' &&
    Number.isFinite(Number(fields.valor_actual))
  ) {
    await createMetric({
      organizacionId,
      campanaId,
      nombreMetrica: goal.nombre_metrica,
      valor: Number(fields.valor_actual),
    });
    return { ...goal, valor_actual: Number(fields.valor_actual) };
  }

  return goal;
}

async function deleteGoal({ organizacionId, campanaId, goalId }) {
  const res = await db.query(
    `DELETE FROM metas_campana
     WHERE organizacion_id = $1 AND campana_id = $2 AND id = $3
     RETURNING id`,
    [organizacionId, campanaId, goalId]
  );
  return res.rows[0] || null;
}

async function deleteMetric({ organizacionId, campanaId, metricId }) {
  const res = await db.query(
    `DELETE FROM metricas_campana
     WHERE organizacion_id = $1 AND campana_id = $2 AND id = $3
     RETURNING id`,
    [organizacionId, campanaId, metricId]
  );
  return res.rows[0] || null;
}

module.exports = {
  listCampaigns,
  getCampaignById,
  listCampaignChannels,
  addCampaignChannel,
  createCampaign,
  updateCampaign,
  deleteCampaignTransaction,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  listGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  findGoalByMetricName,
  listMetrics,
  createMetric,
  deleteMetric,
  createAlertIdempotent,
  listAlertsByCampaign,
  updateAlertStatus,
  listCampaignAnalyses,
  getTeamWorkloadData,
  getTeamActivityData,
  commitPilotTransaction,
};
