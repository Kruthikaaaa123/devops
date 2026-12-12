const client = require('prom-client');

const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  prefix: 'campusguard_'
});

const httpRequestsTotal = new client.Counter({
  name: 'campusguard_http_requests_total',
  help: 'Total number of HTTP requests received',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register]
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'campusguard_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register]
});

const activeRequestsGauge = new client.Gauge({
  name: 'campusguard_http_active_requests',
  help: 'Number of currently active HTTP requests',
  registers: [register]
});

const incidentsCreatedTotal = new client.Counter({
  name: 'campusguard_incidents_created_total',
  help: 'Total number of campus incidents reported',
  labelNames: ['category', 'priority'],
  registers: [register]
});

function metricsMiddleware(req, res, next) {
  if (req.path === '/metrics') {
    return next();
  }

  activeRequestsGauge.inc();
  const startHrTime = process.hrtime.bigint();

  res.on('finish', () => {
    activeRequestsGauge.dec();
    const elapsedSeconds = Number(process.hrtime.bigint() - startHrTime) / 1e9;
    const routePath = req.route ? `${req.baseUrl || ''}${req.route.path}` : req.path;
    const labels = {
      method: req.method,
      route: routePath,
      status_code: String(res.statusCode)
    };
    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, elapsedSeconds);
  });

  return next();
}

async function metricsHandler(_req, res, next) {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    return res.status(200).send(metrics);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  metricsMiddleware,
  metricsHandler,
  incidentsCreatedTotal
};
