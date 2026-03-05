const nodeFetch = require('node-fetch');
const { retry } = require('./retry');
const logger = require('./logger');

const TIMEOUT_MS = 10000; // 10 seconds

/**
 * Fetch a URL with timeout, retries, and error handling.
 * @param {string} url - URL to fetch
 * @param {object} opts - Options passed to node-fetch + retry opts
 * @returns {Promise<string>} Response body as text
 */
async function fetchPage(url, opts = {}) {
  const label = opts.label || url;

  return retry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

      try {
        const response = await nodeFetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            ...opts.headers,
          },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status} for ${url}`);
        }

        return await response.text();
      } finally {
        clearTimeout(timeout);
      }
    },
    {
      maxRetries: 3,
      backoff: [500, 1500, 3000],
      label,
    }
  );
}

module.exports = { fetchPage };
