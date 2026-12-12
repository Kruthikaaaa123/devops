const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../config/database', () => ({
  query: jest.fn(),
  checkConnection: jest.fn(),
  pool: { end: jest.fn() }
}));

const db = require('../config/database');
const config = require('../config/env');
const app = require('../server');

describe('Health, Metrics, Departments, Locations & Admin Analytics', () => {
  const adminToken = jwt.sign(
    { id: 1, email: 'admin@campus.edu', name: 'Admin', role: 'admin' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/health - returns 200 UP when DB connected', async () => {
    db.checkConnection.mockResolvedValueOnce(true);
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('UP');
    expect(res.body.database).toBe('connected');
  });

  test('GET /api/health - returns 503 DEGRADED when DB disconnected', async () => {
    db.checkConnection.mockRejectedValueOnce(new Error('Connection refused'));
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(503);
    expect(res.body.status).toBe('DEGRADED');
    expect(res.body.database).toBe('disconnected');
  });

  test('GET /metrics - exposes Prometheus metrics', async () => {
    const res = await request(app).get('/metrics');

    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('campusguard_http_requests_total');
    expect(res.text).toContain('campusguard_incidents_created_total');
  });

  test('GET /api/departments - lists departments', async () => {
    db.query.mockResolvedValueOnce([
      { id: 1, name: 'IT & Network Support', code: 'IT' },
      { id: 2, name: 'Electrical & HVAC', code: 'ELEC' }
    ]);

    const res = await request(app).get('/api/departments');
    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(2);
  });

  test('GET /api/locations - lists campus QR locations', async () => {
    db.query.mockResolvedValueOnce([
      { id: 1, name: 'Computer Science Lab', code: 'CS-LAB-01', qr_slug: 'computer-science-lab' }
    ]);

    const res = await request(app).get('/api/locations');
    expect(res.statusCode).toBe(200);
    expect(res.body.data[0].qr_slug).toBe('computer-science-lab');
  });

  test('GET /api/admin/analytics - returns dashboard analytics for admin', async () => {
    db.query
      .mockResolvedValueOnce([{ total: 12, pending: 4, in_progress: 3, resolved: 5, rejected: 0 }])
      .mockResolvedValueOnce([{ status: 'Pending', count: 4 }])
      .mockResolvedValueOnce([{ category: 'IT & Network', count: 6 }])
      .mockResolvedValueOnce([{ department_name: 'IT & Network Support', count: 6 }])
      .mockResolvedValueOnce([{ date: '2026-12-09', count: 2 }]);

    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.total).toBe(12);
    expect(res.body.data.byCategory).toHaveLength(1);
  });
});
