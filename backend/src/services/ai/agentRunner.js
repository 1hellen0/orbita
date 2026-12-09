const agentModel = require('../../models/agentModel');
const { getActiveProviderConfig } = require('./aiProvider');

function sanitizeParams(params) {
  if (!params || typeof params !== 'object') return null;
  const copy = { ...params };
  delete copy.password;
  delete copy.token;
  delete copy.apiKey;
  return copy;
}

async function runAgent({ organizacionId, usuarioId = null, agente, params = {}, executor }) {
  const { provider, model } = getActiveProviderConfig();
  const start = Date.now();

  try {
    const result = await executor();
    const latenciaMs = result?.aiMeta?.latenciaMs ?? Date.now() - start;

    const execution = await agentModel.createAiExecution({
      organizacionId,
      usuarioId,
      agente,
      proveedor: result?.aiMeta?.provider || provider,
      modelo: result?.aiMeta?.model || model,
      parametrosJson: sanitizeParams(params),
      estado: 'completada',
      errorSaneado: null,
      tokensEntrada: result?.aiMeta?.tokensEntrada ?? null,
      tokensSalida: result?.aiMeta?.tokensSalida ?? null,
      latenciaMs,
    });

    if (typeof result?.afterExecution === 'function') {
      const persisted = await result.afterExecution(execution);
      return { execution, ...persisted };
    }

    const { aiMeta: _m, afterExecution: _a, ...publicData } = result || {};
    return { execution, ...publicData };
  } catch (err) {
    const latenciaMs = Date.now() - start;
    const estado = err.isTimeout ? 'timeout' : 'error';
    const errorSaneado = String(err.message || 'Error al ejecutar agente de IA').slice(0, 500);

    await agentModel.createAiExecution({
      organizacionId,
      usuarioId,
      agente,
      proveedor: provider,
      modelo: model,
      parametrosJson: sanitizeParams(params),
      estado,
      errorSaneado,
      latenciaMs,
    });

    throw err;
  }
}

module.exports = { runAgent };
