process.env.NODE_ENV = 'test';

const campaignService = require('../src/services/campaignService');

jest.mock('../src/models/campaignModel');
const campaignModel = require('../src/models/campaignModel');

describe('campaignService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('crea una campaña con canales asociados y marca opcional', async () => {
    const orgId = '10000000-0000-4000-8000-000000000001';
    const userId = '20000000-0000-4000-8000-000000000002';
    const campId = '60000000-0000-4000-8000-000000000001';

    campaignModel.createCampaign.mockResolvedValueOnce({
      id: campId,
      organizacion_id: orgId,
      nombre: 'Campaña Q1',
      estado: 'activa',
    });
    campaignModel.addCampaignChannel
      .mockResolvedValueOnce({ id: 'ch1', canal: 'seo' })
      .mockResolvedValueOnce({ id: 'ch2', canal: 'redes_sociales' });

    const res = await campaignService.createCampaign({
      organizacionId: orgId,
      creadaPor: userId,
      nombre: 'Campaña Q1',
      estado: 'activa',
      canales: ['seo', 'redes_sociales'],
    });

    expect(campaignModel.createCampaign).toHaveBeenCalledTimes(1);
    expect(campaignModel.addCampaignChannel).toHaveBeenCalledTimes(2);
    expect(res.canales).toHaveLength(2);
  });

  test('calcula desviación KPI determinista y dispara alerta automática al superar el umbral', async () => {
    const orgId = '10000000-0000-4000-8000-000000000001';
    const campId = '60000000-0000-4000-8000-000000000001';

    campaignModel.createMetric.mockResolvedValueOnce({
      id: 'met-1',
      organizacion_id: orgId,
      campana_id: campId,
      nombre_metrica: 'clics',
      valor: '1000.0000',
    });
    campaignModel.findGoalByMetricName.mockResolvedValueOnce({
      id: 'goal-1',
      nombre_metrica: 'clics',
      valor_objetivo: '1500.0000',
      umbral_desviacion_pct: '15.00',
    });
    campaignModel.createAlertIdempotent.mockResolvedValueOnce({
      id: 'al-1',
      tipo: 'desviacion_kpi:clics',
      estado: 'pendiente',
    });

    const result = await campaignService.recordMetric({
      organizacionId: orgId,
      campanaId: campId,
      usuarioId: '20000000-0000-4000-8000-000000000002',
      payload: { nombre_metrica: 'clics', valor: 1000 },
    });

    expect(result.desviacion).toEqual({
      valor_observado: 1000,
      valor_objetivo: 1500,
      desviacion_pct: 33.33,
      bajo_objetivo: true,
    });
    expect(campaignModel.createAlertIdempotent).toHaveBeenCalledTimes(1);
    expect(result.alerta).toMatchObject({ id: 'al-1', estado: 'pendiente' });
  });

  test('no dispara alerta si la desviación está dentro del umbral permitido', async () => {
    const orgId = '10000000-0000-4000-8000-000000000001';
    const campId = '60000000-0000-4000-8000-000000000001';

    campaignModel.createMetric.mockResolvedValueOnce({
      id: 'met-2',
      nombre_metrica: 'clics',
      valor: '1400.0000',
    });
    campaignModel.findGoalByMetricName.mockResolvedValueOnce({
      id: 'goal-1',
      nombre_metrica: 'clics',
      valor_objetivo: '1500.0000',
      umbral_desviacion_pct: '15.00',
    });

    const result = await campaignService.recordMetric({
      organizacionId: orgId,
      campanaId: campId,
      payload: { nombre_metrica: 'clics', valor: 1400 },
    });

    expect(result.desviacion.desviacion_pct).toBe(6.67);
    expect(campaignModel.createAlertIdempotent).not.toHaveBeenCalled();
    expect(result.alerta).toBeNull();
  });
});
