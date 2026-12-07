const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isTest = nodeEnv === 'test';

const env = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv,
  isTest,
  databaseUrl:
    process.env.DATABASE_URL ||
    (isTest ? 'postgresql://test:test@localhost:5432/orbita_test' : ''),
  dbSsl: process.env.DB_SSL === 'true',
  jwtSecret:
    process.env.JWT_SECRET ||
    (isTest ? 'test-jwt-secret-orbita-no-usar-en-produccion' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  aiProvider: process.env.AI_PROVIDER || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || '',
  deepseekApiKey: process.env.DEEPSEEK_API_KEY || '',
  deepseekModel: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  tavilyApiKey: process.env.TAVILY_API_KEY || '',
};

function validateEnv() {
  if (env.isTest) {
    return;
  }
  const required = [
    ['DATABASE_URL', env.databaseUrl],
    ['JWT_SECRET', env.jwtSecret],
  ];
  const missing = required.filter(([, val]) => !val).map(([key]) => key);
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(', ')}`
    );
  }
}

module.exports = { env, validateEnv };
