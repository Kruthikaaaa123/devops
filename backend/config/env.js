const path = require('path');
const dotenv = require('dotenv');

// Load .env from backend/ or project root if present
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';

if (!process.env.JWT_SECRET && NODE_ENV === 'production') {
  throw new Error('FATAL: JWT_SECRET environment variable must be set in production.');
}

const config = {
  nodeEnv: NODE_ENV,
  port: parseInt(process.env.PORT || '5000', 10),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'campusguard_user',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'campusguard',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10)
  },
  jwt: {
    secret: process.env.JWT_SECRET || (NODE_ENV === 'test' ? 'campusguard-test-secret-key' : 'campusguard-local-dev-secret-change-me'),
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },
  upload: {
    dir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads'),
    maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10) * 1024 * 1024
  },
  frontendBaseUrl: process.env.FRONTEND_BASE_URL || 'http://localhost:8080'
};

module.exports = config;
