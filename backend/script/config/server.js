
const express = require('express');
const cors = require('cors');
const env = require('./env');
const { testConnection } = require('./database');
const { ensureUploadDir } = require('../services/storageService');
const apiRouter = require('../routes');
const { notFoundHandler, errorHandler } = require('../middleware/errorHandler');

ensureUploadDir();

const app = express();

app.use(
  cors({
    origin: env.clientOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(env.uploadDir));

app.get('/api/health', async (_req, res) => {
  const dbOk = await testConnection();

  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    service: 'TaskFlow API',
    database: dbOk ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (_req, res) => {
  res.json({
    name: 'TaskFlow Office Task Management API',
    version: '1.0.0',
    docs: '/api/health',
  });
});

app.use('/api', apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    const dbOk = await testConnection();

    if (!dbOk) {
      console.error('Database connection failed. Server will not start.');
      process.exit(1);
    }

    app.listen(env.port, () => {
      console.log(`TaskFlow API running on http://localhost:${env.port}`);
      console.log('Server is ready and waiting for requests.');
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
}

startServer();
