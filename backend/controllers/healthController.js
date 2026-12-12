const db = require('../config/database');

async function getHealth(_req, res) {
  let dbStatus = 'disconnected';
  try {
    await db.checkConnection();
    dbStatus = 'connected';
  } catch (_err) {
    dbStatus = 'disconnected';
  }

  const healthy = dbStatus === 'connected';
  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: 'campusguard-backend',
    status: healthy ? 'UP' : 'DEGRADED',
    database: dbStatus,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
}

module.exports = {
  getHealth
};
