const { env } = require('../../config/env');
const { callGemini, DEFAULT_MODEL: GEMINI_DEFAULT_MODEL } = require('./geminiAdapter');
const { callDeepSeek, DEFAULT_MODEL: DEEPSEEK_DEFAULT_MODEL } = require('./deepseekAdapter');

function getActiveProviderConfig() {
  const provider = (process.env.AI_PROVIDER || env.aiProvider || 'gemini').toLowerCase();
  if (provider === 'deepseek') {
    const model = process.env.DEEPSEEK_MODEL || env.deepseekModel || DEEPSEEK_DEFAULT_MODEL;
    return { provider, model };
  }
  const model = process.env.GEMINI_MODEL || env.geminiModel || GEMINI_DEFAULT_MODEL;
  return { provider, model };
}

async function generateText({ prompt, systemInstruction = '', timeoutMs }) {
  const { provider } = getActiveProviderConfig();
  if (provider === 'gemini') {
    return callGemini({ prompt, systemInstruction, structured: false, timeoutMs });
  }
  if (provider === 'deepseek') {
    return callDeepSeek({ prompt, systemInstruction, structured: false, timeoutMs });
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
  if (provider === 'deepseek') {
    return callDeepSeek({ prompt, systemInstruction, structured: true, timeoutMs });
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
