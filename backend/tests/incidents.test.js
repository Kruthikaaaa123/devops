const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../config/database', () => ({
  query: jest.fn(),
  checkConnection: jest.fn().mockResolvedValue(true),
  pool: { end: jest.fn() }
}));

const db = require('../config/database');
const config = require('../config/env');
const app = require('../server');
const { generateComplaintCode } = require('../services/incidentService');

function makeToken(user) {
  return jwt.sign(user, config.jwt.secret, { expiresIn: '1h' });
}

describe('Incidents API (/api/incidents)', () => {
  const studentToken = makeToken({
    id: 2,
    email: 'student@campus.edu',
    name: 'Test Student',
    role: 'student',
    department_id: null
  });

  const adminToken = makeToken({
    id: 1,
    email: 'admin@campus.edu',
    name: 'Test Admin',
    role: 'admin',
    department_id: null
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('generateComplaintCode produces formatted CG-YYYY-HEX code', () => {
    const code = generateComplaintCode();
    expect(code).toMatch(/^CG-\d{4}-[A-F0-9]{6}$/);
  });

  test('POST /api/incidents - creates incident with valid data', async () => {
    db.query
      // location lookup by code
      .mockResolvedValueOnce([{ id: 3, name: 'Central Library', code: 'LIB-01' }])
      // insert incident
      .mockResolvedValueOnce({ insertId: 101 })
      // insert incident_update
      .mockResolvedValueOnce({ insertId: 1 })
      // findById incident
      .mockResolvedValueOnce([
        {
          id: 101,
          complaint_code: 'CG-2026-ABC123',
          title: 'Broken AC in Library',
          description: 'Air conditioning unit is leaking water on 2nd floor.',
          category: 'Electrical',
          priority: 'High',
          status: 'Pending',
          location_id: 3,
          location_name: 'Central Library',
          reporter_id: 2
        }
      ])
      // getIncidentUpdates
      .mockResolvedValueOnce([
        {
          id: 1,
          incident_id: 101,
          new_status: 'Pending',
          comment: 'Incident reported and registered in CampusGuard.'
        }
      ]);

    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${studentToken}`)
      .field('title', 'Broken AC in Library')
      .field('description', 'Air conditioning unit is leaking water on 2nd floor.')
      .field('category', 'Electrical')
      .field('priority', 'High')
      .field('location_code', 'LIB-01');

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.title).toBe('Broken AC in Library');
    expect(res.body.data.updates).toHaveLength(1);
  });

  test('POST /api/incidents - rejects invalid input with 400', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Hi',
        description: 'Short',
        category: 'InvalidCategory'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/incidents - retrieves incidents for authenticated user', async () => {
    db.query.mockResolvedValueOnce([
      {
        id: 101,
        complaint_code: 'CG-2026-ABC123',
        title: 'Broken AC in Library',
        status: 'Pending',
        reporter_id: 2
      }
    ]);

    const res = await request(app)
      .get('/api/incidents')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.count).toBe(1);
  });

  test('GET /api/incidents/track/:code - tracks complaint publicly by code', async () => {
    db.query
      .mockResolvedValueOnce([
        {
          id: 101,
          complaint_code: 'CG-2026-ABC123',
          title: 'Broken AC in Library',
          status: 'In Progress',
          reporter_email: 'private@campus.edu'
        }
      ])
      .mockResolvedValueOnce([
        { id: 1, new_status: 'Pending', comment: 'Reported' },
        { id: 2, new_status: 'In Progress', comment: 'Assigned to Electrical' }
      ]);

    const res = await request(app).get('/api/incidents/track/CG-2026-ABC123');

    expect(res.statusCode).toBe(200);
    expect(res.body.data.complaint_code).toBe('CG-2026-ABC123');
    expect(res.body.data.reporter_email).toBeUndefined();
    expect(res.body.data.updates).toHaveLength(2);
  });

  test('PUT /api/incidents/:id/assign - blocks student role with 403', async () => {
    const res = await request(app)
      .put('/api/incidents/101/assign')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ department_id: 1 });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('PUT /api/incidents/:id/assign - allows admin to assign department and staff', async () => {
    db.query
      // department lookup
      .mockResolvedValueOnce([{ id: 1, name: 'IT Support' }])
      // staff lookup
      .mockResolvedValueOnce([{ id: 2, name: 'Ramesh Verma' }])
      // existing incident findById
      .mockResolvedValueOnce([{ id: 101, status: 'Pending', department_id: null, assigned_staff_id: null }])
      // existing incident updates
      .mockResolvedValueOnce([])
      // update incident
      .mockResolvedValueOnce({ affectedRows: 1 })
      // insert update log
      .mockResolvedValueOnce({ insertId: 2 })
      // updated incident findById
      .mockResolvedValueOnce([{ id: 101, status: 'In Progress', department_id: 1, assigned_staff_id: 2 }])
      // updated incident updates
      .mockResolvedValueOnce([{ id: 2, new_status: 'In Progress' }]);

    const res = await request(app)
      .put('/api/incidents/101/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ department_id: 1, staff_id: 2, comment: 'Assigned to IT Support' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.status).toBe('In Progress');
    expect(res.body.data.department_id).toBe(1);
  });

  test('PUT /api/incidents/:id/status - updates status to Resolved', async () => {
    db.query
      // controller findById
      .mockResolvedValueOnce([{ id: 101, status: 'In Progress', department_id: 1 }])
      .mockResolvedValueOnce([])
      // model updateIncidentStatus -> findById
      .mockResolvedValueOnce([{ id: 101, status: 'In Progress', department_id: 1 }])
      .mockResolvedValueOnce([])
      // UPDATE + INSERT update
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ insertId: 3 })
      // final findById
      .mockResolvedValueOnce([{ id: 101, status: 'Resolved', resolution_notes: 'Replaced compressor.' }])
      .mockResolvedValueOnce([{ id: 3, new_status: 'Resolved' }]);

    const res = await request(app)
      .put('/api/incidents/101/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Resolved', resolution_notes: 'Replaced compressor.', comment: 'Issue fixed' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.status).toBe('Resolved');
  });
});
