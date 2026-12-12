const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config/env');
const logger = require('./utils/logger');
const { metricsMiddleware, metricsHandler } = require('./middleware/metrics');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const locationRoutes = require('./routes/locationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

// Security headers (allow cross-origin image loading for separated frontend)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((o) => o.trim()),
  credentials: true
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

if (config.nodeEnv !== 'test') {
  app.use(morgan('combined'));
}

// Prometheus request instrumentation
app.use(metricsMiddleware);

// Uploaded incident images static access
app.use('/uploads', express.static(config.upload.dir));

// Root info endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    name: 'CampusGuard API',
    version: '1.0.0',
    health: '/api/health',
    metrics: '/metrics'
  });
});

// Prometheus metrics endpoint
app.get('/metrics', metricsHandler);

// REST API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/admin', adminRoutes);

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(config.port, () => {
    logger.info(`CampusGuard backend listening on port ${config.port} (${config.nodeEnv})`);
  });

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    server.close(() => process.exit(0));
  });
}

module.exports = app;
