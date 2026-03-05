const logger = require('./logger');

/**
 * Retry a function with exponential backoff.
 * @param {Function} fn - Async function to retry
 * @param {object} opts - Options
 * @param {number} opts.maxRetries - Max number of retries (default 3)
 * @param {number[]} opts.backoff - Backoff delays in ms (default [500, 1500, 3000])
 * @param {string} opts.label - Label for logging
 * @returns {Promise<*>} Result of fn
 */
async function retry(fn, opts = {}) {
  const maxRetries = opts.maxRetries || 3;
  const backoff = opts.backoff || [500, 1500, 3000];
  const label = opts.label || 'operation';

  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      logger.warn(`Retry ${attempt}/${maxRetries} failed for ${label}: ${err.message}`);
      if (attempt < maxRetries) {
        const delay = backoff[attempt - 1] || backoff[backoff.length - 1];
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  logger.error(`All ${maxRetries} retries exhausted for ${label}`);
  throw lastError;
}

module.exports = { retry };
