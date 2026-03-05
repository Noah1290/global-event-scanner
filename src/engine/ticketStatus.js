const logger = require('../utils/logger');

/**
 * Ticket Status Module (Phase 2 stub)
 *
 * In Phase 2, this module will check public pages of:
 * - Ticketmaster
 * - AXS
 * - Eventbrite
 * - Venue ticket pages
 *
 * Selectors:
 *   "On sale soon": .onsale-soon, text contains "soon"
 *   "On sale now":  .buy, text contains "tickets"
 *   "Sold out":     .sold-out, text contains "sold"
 *   "Low availability": .low, text contains "few"
 *
 * Status → Score mapping:
 *   soon → 20
 *   now  → 80
 *   low  → 60
 *   sold → 0
 *
 * Check frequency: every 10 minutes
 */

const STATUS_SCORES = {
  soon: 20,
  now: 80,
  low: 60,
  sold: 0,
  unknown: 50,
};

/**
 * Detect ticket status from raw status text.
 * @param {string|null} statusText
 * @returns {string} Status key: 'soon', 'now', 'low', 'sold', or 'unknown'
 */
function detectStatus(statusText) {
  if (!statusText) return 'unknown';

  const lower = statusText.toLowerCase();

  if (lower.includes('sold') || lower.includes('uitverkocht')) return 'sold';
  if (lower.includes('low') || lower.includes('few') || lower.includes('laatste')) return 'low';
  if (lower.includes('soon') || lower.includes('binnenkort') || lower.includes('coming')) return 'soon';
  if (
    lower.includes('ticket') ||
    lower.includes('buy') ||
    lower.includes('koop') ||
    lower.includes('bestel') ||
    lower.includes('on sale') ||
    lower.includes('available')
  ) {
    return 'now';
  }

  return 'unknown';
}

/**
 * Get the ticket status score for an event.
 * @param {object} event - Normalized event
 * @returns {Promise<{status: string, score: number}>}
 */
async function getTicketStatus(event) {
  const statusText = event.raw?.statusText || null;
  const status = detectStatus(statusText);
  const score = STATUS_SCORES[status] || STATUS_SCORES.unknown;

  logger.debug(`Ticket status for "${event.title}": ${status} (score: ${score})`);

  return { status, score };
}

module.exports = {
  getTicketStatus,
  detectStatus,
  STATUS_SCORES,
};
