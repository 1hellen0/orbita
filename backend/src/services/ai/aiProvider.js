const { env } = require('../../config/env');
const { callGemini, DEFAULT_MODEL } = require('./geminiAdapter');

function getActiveProviderConfig() {
  const provider = (process.env.AI_PROVIDER || env.aiProvider || 'gemini').toLowerCase();
  const model = process.env.GEMINI_MODEL || env.geminiModel || DEFAULT_MODEL;
  return { provider, model };
}

async function generateText({ prompt, systemInstruction = '', timeoutMs }) {
  const { provider } = getActiveProviderConfig();
  if (provider === 'gemini') {
    return callGemini({ prompt, systemInstruction, structured: false, timeoutMs });
  }
  const err = new Error(`Proveedor de IA no soportado: ${provider}`);
  err.statusCode = 503;
  throw err;
}

async function generateStructured({ prompt, systemInstruction = '', timeoutMs }) {
  const { provider } = getActiveProviderConfig();
  if (provider === 'gemini') {
    return callGemini({ prompt, systemInstruction, structured: true, timeoutMs });
  }
  const err = new Error(`Proveedor de IA no soportado: ${provider}`);
  err.statusCode = 503;
  throw err;
}

module.exports = {
  getActiveProviderConfig,
  generateText,
  generateStructured,
};
