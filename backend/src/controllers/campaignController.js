const campaignService = require('../services/campaignService');

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

async function listCampaigns(req, res, next) {
  try {
    const items = await campaignService.listCampaigns(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function getCampaignById(req, res, next) {
  try {
    const campaign = await campaignService.getCampaignById(orgId(req), req.params.id);
    return res.status(200).json(campaign);
  } catch (err) {
    return next(err);
  }
}

async function createCampaign(req, res, next) {
  try {
    const campaign = await campaignService.createCampaign({
      organizacionId: orgId(req),
      creadaPor: req.user.sub,
      ...req.body,
    });
    return res.status(201).json(campaign);
  } catch (err) {
    return next(err);
  }
}

async function updateCampaign(req, res, next) {
  try {
    const campaign = await campaignService.updateCampaign({
      organizacionId: orgId(req),
      id: req.params.id,
      fields: req.body,
    });
    return res.status(200).json(campaign);
  } catch (err) {
    return next(err);
  }
}

async function listTasks(req, res, next) {
  try {
    const items = await campaignService.listTasks(orgId(req), req.params.id);
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createTask(req, res, next) {
  try {
    const task = await campaignService.createTask({
      organizacionId: orgId(req),
      campanaId: req.params.id,
      payload: req.body,
    });
    return res.status(201).json(task);
  } catch (err) {
    return next(err);
  }
}

async function updateTask(req, res, next) {
  try {
    const task = await campaignService.updateTask({
      organizacionId: orgId(req),
      campanaId: req.params.id,
      taskId: req.params.taskId,
      fields: req.body,
    });
    return res.status(200).json(task);
  } catch (err) {
    return next(err);
  }
}

async function listGoals(req, res, next) {
  try {
    const items = await campaignService.listGoals(orgId(req), req.params.id);
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createGoal(req, res, next) {
  try {
    const goal = await campaignService.createGoal({
      organizacionId: orgId(req),
      campanaId: req.params.id,
      payload: req.body,
    });
    return res.status(201).json(goal);
  } catch (err) {
    return next(err);
  }
}

async function listMetrics(req, res, next) {
  try {
    const items = await campaignService.listMetrics(orgId(req), req.params.id);
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function recordMetric(req, res, next) {
  try {
    const result = await campaignService.recordMetric({
      organizacionId: orgId(req),
      campanaId: req.params.id,
      usuarioId: req.user.sub,
      payload: req.body,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function listAlerts(req, res, next) {
  try {
    const items = await campaignService.listAlerts(orgId(req), req.params.id);
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function updateAlertStatus(req, res, next) {
  try {
    const alert = await campaignService.updateAlertStatus({
      organizacionId: orgId(req),
      alertId: req.params.alertId,
      estado: req.body.estado,
    });
    return res.status(200).json(alert);
  } catch (err) {
    return next(err);
  }
}

async function getTeamWorkload(req, res, next) {
  try {
    const workload = await campaignService.getTeamWorkload(orgId(req));
    return res.status(200).json(workload);
  } catch (err) {
    return next(err);
  }
}

async function getTeamActivity(req, res, next) {
  try {
    const campanaId =
      typeof req.query?.campanaId === 'string' && req.query.campanaId.trim()
        ? req.query.campanaId.trim()
        : null;
    const result = await campaignService.getTeamActivity({
      organizacionId: orgId(req),
      campanaId,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function commitPilot(req, res, next) {
  try {
    const result = await campaignService.commitPilot({
      organizacionId: orgId(req),
      creadaPor: req.user.sub,
      ...req.body,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function listAnalyses(req, res, next) {
  try {
    const items = await campaignService.listAnalyses(orgId(req), req.params.id);
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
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
  listAlerts,
  updateAlertStatus,
  listAnalyses,
  getTeamWorkload,
  getTeamActivity,
  commitPilot,
};
