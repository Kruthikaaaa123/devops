const config = require('../config/env');

function formatMessage(level, message, meta) {
  const timestamp = new Date().toISOString();
  const base = `[${timestamp}] [${level}] ${message}`;
  if (meta && Object.keys(meta).length > 0) {
    return `${base} ${JSON.stringify(meta)}`;
  }
  return base;
}

const logger = {
  info(message, meta = {}) {
    if (config.nodeEnv !== 'test') {
      console.log(formatMessage('INFO', message, meta));
    }
  },
  warn(message, meta = {}) {
    if (config.nodeEnv !== 'test') {
      console.warn(formatMessage('WARN', message, meta));
    }
  },
  error(message, meta = {}) {
    if (config.nodeEnv !== 'test') {
      console.error(formatMessage('ERROR', message, meta));
    }
  }
};

module.exports = logger;
