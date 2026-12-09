const { env, validateEnv } = require('./config/env');
const app = require('./app');

if (!env.isTest) {
  validateEnv();
  app.listen(env.port, () => {
    console.log(`Órbita backend escuchando en puerto ${env.port} (${env.nodeEnv})`);
  });
}
