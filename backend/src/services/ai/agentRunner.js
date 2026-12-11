const agentModel = require('../../models/agentModel');
const { getActiveProviderConfig } = require('./aiProvider');

function sanitizeParams(params) {
  if (!params || typeof params !== 'object') return null;
  const copy = { ...params };
  delete copy.password;
  delete copy.token;
  delete copy.apiKey;
  if (typeof copy.producto_imagen_url === 'string' && copy.producto_imagen_url.length > 0) {
    copy.producto_imagen_url = '[imagen_adjunta]';
  }
  return copy;
}

// Salida estructurada serializable: sin metadatos del proveedor (aiMeta) ni funciones.
function serializeOutput(output) {
  if (!output || typeof output !== 'object') return null;
  const { aiMeta: _m, afterExecution: _a, ...publicData } = output;
  try {
    return JSON.parse(JSON.stringify(publicData));
  } catch (_err) {
    return null;
  }
}

async function runAgent({ organizacionId, usuarioId = null, agente, params = {}, executor }) {
  const { provider, model } = getActiveProviderConfig();
  const start = Date.now();

  try {
    const result = await executor();
    const latenciaMs = result?.aiMeta?.latenciaMs ?? Date.now() - start;
    const executorOutput = serializeOutput(result);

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
      resultadoJson: executorOutput,
    });

    if (typeof result?.afterExecution === 'function') {
      const persisted = await result.afterExecution(execution);
      const persistedOutput = serializeOutput(persisted);
      if (persistedOutput) {
        const merged = { ...(executorOutput || {}), ...persistedOutput };
        await agentModel.updateAiExecutionResult(execution.id, merged);
        execution.resultado_json = merged;
      }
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
