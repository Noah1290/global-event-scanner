const fs = require('fs');
const path = require('path');

const LOG_FILE = path.join(__dirname, '..', '..', 'logs', 'scanner.log');

// Ensure logs directory exists
const logDir = path.dirname(LOG_FILE);
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

function timestamp() {
  return new Date().toISOString();
}

function formatMessage(level, msg, meta) {
  const base = `[${timestamp()}] [${level}] ${msg}`;
  if (meta && Object.keys(meta).length > 0) {
    return `${base} ${JSON.stringify(meta)}`;
  }
  return base;
}

function writeToFile(line) {
  try {
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch (_) {
    // silently ignore file write errors
  }
}

const logger = {
  info(msg, meta = {}) {
    const line = formatMessage('INFO', msg, meta);
    console.log(line);
    writeToFile(line);
  },

  warn(msg, meta = {}) {
    const line = formatMessage('WARN', msg, meta);
    console.warn(line);
    writeToFile(line);
  },

  error(msg, meta = {}) {
    const line = formatMessage('ERROR', msg, meta);
    console.error(line);
    writeToFile(line);
  },

  debug(msg, meta = {}) {
    if (process.env.NODE_ENV === 'development') {
      const line = formatMessage('DEBUG', msg, meta);
      console.log(line);
      writeToFile(line);
    }
  },
};

module.exports = logger;
