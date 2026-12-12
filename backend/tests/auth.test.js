const request = require('supertest');
const bcrypt = require('bcryptjs');

jest.mock('../config/database', () => ({
  query: jest.fn(),
  checkConnection: jest.fn().mockResolvedValue(true),
  pool: { end: jest.fn() }
}));

const db = require('../config/database');
const app = require('../server');

describe('Auth API (/api/auth)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/auth/register - registers a new student and returns JWT', async () => {
    // 1. findByEmail -> empty, 2. INSERT -> insertId: 10, 3. findById -> user row
    db.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ insertId: 10 })
      .mockResolvedValueOnce([
        {
          id: 10,
          name: 'Aarav Sharma',
          email: 'aarav@campus.edu',
          role: 'student',
          department_id: null,
          phone: '9876543210',
          campus_id_number: 'STU2026010',
          is_active: 1
        }
      ]);

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Aarav Sharma',
        email: 'aarav@campus.edu',
        password: 'Password123',
        phone: '9876543210',
        campus_id_number: 'STU2026010'
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.role).toBe('student');
    expect(res.body.data.user.email).toBe('aarav@campus.edu');
  });

  test('POST /api/auth/register - rejects invalid inputs with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'A',
        email: 'not-an-email',
        password: '123'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  test('POST /api/auth/register - rejects duplicate email with 409', async () => {
    db.query.mockResolvedValueOnce([{ id: 1, email: 'aarav@campus.edu' }]);

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Aarav Sharma',
        email: 'aarav@campus.edu',
        password: 'Password123'
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login - logs in valid user and returns JWT', async () => {
    const hash = await bcrypt.hash('Student@123', 10);
    db.query.mockResolvedValueOnce([
      {
        id: 2,
        name: 'Priya Nair',
        email: 'priya.student@campus.edu',
        password_hash: hash,
        role: 'student',
        department_id: 1,
        is_active: 1
      }
    ]);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'priya.student@campus.edu',
        password: 'Student@123'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  test('POST /api/auth/login - rejects wrong password with 401', async () => {
    const hash = await bcrypt.hash('Student@123', 10);
    db.query.mockResolvedValueOnce([
      {
        id: 2,
        name: 'Priya Nair',
        email: 'priya.student@campus.edu',
        password_hash: hash,
        role: 'student',
        is_active: 1
      }
    ]);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'priya.student@campus.edu',
        password: 'WrongPassword'
      });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/auth/profile - requires Bearer token', async () => {
    const res = await request(app).get('/api/auth/profile');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/auth/profile - returns authenticated user profile', async () => {
    const hash = await bcrypt.hash('Student@123', 10);
    db.query
      .mockResolvedValueOnce([
        {
          id: 2,
          name: 'Priya Nair',
          email: 'priya.student@campus.edu',
          password_hash: hash,
          role: 'student',
          department_id: 1,
          is_active: 1
        }
      ])
      .mockResolvedValueOnce([
        {
          id: 2,
          name: 'Priya Nair',
          email: 'priya.student@campus.edu',
          role: 'student',
          department_id: 1,
          is_active: 1
        }
      ]);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'priya.student@campus.edu', password: 'Student@123' });

    const profileRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.body.data.email).toBe('priya.student@campus.edu');
  });
});
