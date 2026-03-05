const logger = require('../utils/logger');

/**
 * Social Buzz Analysis Module (Phase 2 stub)
 *
 * In Phase 2, this module will:
 * - Search X/Twitter: "${artist} ${venue}" OR "${eventTitle}"
 * - Check Instagram: /${artist}/ public page
 * - Search Reddit: search?q=${artist}+${city}
 * - Search YouTube: "${artist} live ${year}"
 *
 * Buzz score formula:
 *   buzz = (twitter_mentions * 0.4) + (instagram_posts * 0.2) +
 *          (reddit_threads * 0.2) + (youtube_views * 0.2)
 *
 * Threshold: buzz > 70 = high buzz
 * Update frequency: every 30 minutes
 */

const BUZZ_WEIGHTS = {
  twitter: 0.4,
  instagram: 0.2,
  reddit: 0.2,
  youtube: 0.2,
};

const HIGH_BUZZ_THRESHOLD = 70;

/**
 * Calculate buzz score for an event.
 * Currently returns a default score. Will be implemented in Phase 2.
 *
 * @param {object} event - Normalized event
 * @returns {Promise<number>} Buzz score 0–100
 */
async function calculateBuzzScore(event) {
  // Phase 2: Implement actual social media scraping
  logger.debug(`Buzz score calculation skipped (Phase 2) for: ${event.title}`);

  // Return a baseline score for now
  return 0;
}

/**
 * Check if buzz score is high.
 * @param {number} buzzScore
 * @returns {boolean}
 */
function isHighBuzz(buzzScore) {
  return buzzScore > HIGH_BUZZ_THRESHOLD;
}

module.exports = {
  calculateBuzzScore,
  isHighBuzz,
  BUZZ_WEIGHTS,
  HIGH_BUZZ_THRESHOLD,
};
