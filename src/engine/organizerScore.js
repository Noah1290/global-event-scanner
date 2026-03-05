const logger = require('../utils/logger');

/**
 * Organizer Score Module (Phase 2 stub)
 *
 * In Phase 2, this module will analyze:
 * - Number of past events
 * - Average sellout time
 * - Public sentiment / complaints
 * - Announcement consistency
 *
 * Organizer score formula:
 *   organizer = (historical_sellouts * 0.5) + (reliability * 0.5)
 *
 * Thresholds:
 *   >= 70 = reliable
 *   < 40  = unreliable
 */

const RELIABLE_THRESHOLD = 70;
const UNRELIABLE_THRESHOLD = 40;

/**
 * Calculate organizer score.
 * Currently returns a default neutral score. Will be implemented in Phase 2.
 *
 * @param {string} organizerName
 * @returns {Promise<number>} Score 0–100
 */
async function calculateOrganizerScore(organizerName) {
  // Phase 2: look up historical events, sellout rates, reliability
  logger.debug(
    `Organizer score calculation skipped (Phase 2) for: ${organizerName}`
  );

  // Default neutral score
  return 50;
}

/**
 * Check if organizer is considered reliable.
 * @param {number} score
 * @returns {boolean}
 */
function isReliable(score) {
  return score >= RELIABLE_THRESHOLD;
}

/**
 * Check if organizer is considered unreliable.
 * @param {number} score
 * @returns {boolean}
 */
function isUnreliable(score) {
  return score < UNRELIABLE_THRESHOLD;
}

module.exports = {
  calculateOrganizerScore,
  isReliable,
  isUnreliable,
  RELIABLE_THRESHOLD,
  UNRELIABLE_THRESHOLD,
};
