const logger = require('../utils/logger');

/**
 * Rate limiter: per-venue and per-domain throttling.
 *
 * Per venue: max 1 request per 3 seconds
 * Per domain: max 20 requests per minute
 */

const venueLastRequest = new Map(); // venue id -> timestamp
const domainRequests = new Map(); // domain -> [timestamps]

const VENUE_MIN_INTERVAL_MS = 3000; // 3 seconds between requests per venue
const DOMAIN_MAX_PER_MINUTE = 20;
const DOMAIN_WINDOW_MS = 60 * 1000; // 1 minute

/**
 * Extract domain from URL.
 * @param {string} url
 * @returns {string}
 */
function getDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Wait until rate limits allow a request for the given venue and URL.
 * @param {string} venueId - Venue identifier
 * @param {string} url - Request URL
 */
async function waitForSlot(venueId, url) {
  const domain = getDomain(url);

  // Per-venue throttle
  const lastReq = venueLastRequest.get(venueId) || 0;
  const sinceLast = Date.now() - lastReq;
  if (sinceLast < VENUE_MIN_INTERVAL_MS) {
    const waitMs = VENUE_MIN_INTERVAL_MS - sinceLast;
    logger.debug(`Rate limit: waiting ${waitMs}ms for venue ${venueId}`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  // Per-domain throttle
  const now = Date.now();
  let timestamps = domainRequests.get(domain) || [];
  // Remove timestamps older than 1 minute
  timestamps = timestamps.filter((t) => now - t < DOMAIN_WINDOW_MS);

  if (timestamps.length >= DOMAIN_MAX_PER_MINUTE) {
    const oldest = timestamps[0];
    const waitMs = DOMAIN_WINDOW_MS - (now - oldest) + 100;
    logger.debug(`Rate limit: waiting ${waitMs}ms for domain ${domain}`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    // Clean up again after waiting
    const afterWait = Date.now();
    timestamps = timestamps.filter((t) => afterWait - t < DOMAIN_WINDOW_MS);
  }

  // Record this request
  timestamps.push(Date.now());
  domainRequests.set(domain, timestamps);
  venueLastRequest.set(venueId, Date.now());
}

/**
 * Reset all rate limit state (for testing).
 */
function reset() {
  venueLastRequest.clear();
  domainRequests.clear();
}

module.exports = { waitForSlot, reset };
