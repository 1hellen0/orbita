const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { env } = require('./config/env');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const governanceRoutes = require('./routes/governanceRoutes');
const catalogRoutes = require('./routes/catalogRoutes');
const campaignRoutes = require('./routes/campaignRoutes');
const geoRoutes = require('./routes/geoRoutes');
const reportChatRoutes = require('./routes/reportChatRoutes');
const agentRoutes = require('./routes/agentRoutes');
const organizationRoutes = require('./routes/organizationRoutes');
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.use(helmet());

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: '8mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/governance', governanceRoutes);
app.use('/api', catalogRoutes);
app.use('/api', campaignRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api', reportChatRoutes);
app.use('/api', organizationRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

app.use(errorHandler);

module.exports = app;
