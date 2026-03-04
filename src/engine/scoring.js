const logger = require('../utils/logger');

/**
 * Scoring weights as defined by Copilot.
 *
 * total = (buzz * 0.35) + (organizer * 0.15) + (sellout * 0.15) +
 *         (ticket * 0.15) + (capacity * 0.10) + (artist * 0.10)
 */
const WEIGHTS = {
  buzz: 0.35,
  organizer: 0.15,
  selloutVelocity: 0.15,
  ticketStatus: 0.15,
  venueCapacity: 0.10,
  artistPopularity: 0.10,
};

/**
 * High-value event threshold.
 */
const HIGH_VALUE_THRESHOLD = 75;

/**
 * Clamp a score to 0–100 range.
 * @param {number} score
 * @returns {number}
 */
function clamp(score) {
  return Math.max(0, Math.min(100, score));
}

/**
 * Calculate venue capacity score based on capacity.
 * Larger venues = higher score.
 * @param {number} capacity - Venue capacity
 * @returns {number} Score 0–100
 */
function calcVenueCapacityScore(capacity) {
  if (!capacity || capacity <= 0) return 30; // default for unknown

  // Scale: 0–500 = 20, 500–2000 = 40, 2000–5000 = 55,
  //        5000–10000 = 70, 10000–20000 = 85, 20000+ = 95
  if (capacity < 500) return 20;
  if (capacity < 2000) return 40;
  if (capacity < 5000) return 55;
  if (capacity < 10000) return 70;
  if (capacity < 20000) return 85;
  return 95;
}

/**
 * Calculate the ticket status score from status text.
 *
 * Mapping:
 *   "soon" → 20
 *   "now" / "tickets" / "buy" → 80
 *   "low" / "few" → 60
 *   "sold" / "uitverkocht" → 0
 *
 * @param {string|null} statusText - Raw ticket status text
 * @returns {number} Score 0–100
 */
function calcTicketStatusScore(statusText) {
  if (!statusText) return 50; // default unknown

  const lower = statusText.toLowerCase();

  if (lower.includes('sold') || lower.includes('uitverkocht')) return 0;
  if (lower.includes('low') || lower.includes('few') || lower.includes('laatste')) return 60;
  if (lower.includes('soon') || lower.includes('binnenkort')) return 20;
  if (lower.includes('ticket') || lower.includes('buy') || lower.includes('koop') || lower.includes('bestel')) return 80;

  return 50; // unknown status
}

/**
 * Score a single event.
 * Fills in the scores object on the event.
 * @param {object} event - Normalized event
 * @param {object} overrides - Optional score overrides for buzz, organizer, etc.
 * @returns {object} Event with scores filled in
 */
function scoreEvent(event, overrides = {}) {
  const scores = event.scores || {};

  // Apply overrides or defaults
  scores.buzz = clamp(overrides.buzz ?? scores.buzz ?? 0);
  scores.organizer = clamp(overrides.organizer ?? scores.organizer ?? 50);
  scores.selloutVelocity = clamp(
    overrides.selloutVelocity ?? scores.selloutVelocity ?? 0
  );
  scores.ticketStatus = clamp(
    overrides.ticketStatus ??
      calcTicketStatusScore(event.raw?.statusText) ??
      50
  );
  scores.venueCapacity = clamp(
    overrides.venueCapacity ??
      calcVenueCapacityScore(event.raw?.capacity) ??
      30
  );
  scores.artistPopularity = clamp(
    overrides.artistPopularity ?? scores.artistPopularity ?? 0
  );

  // Calculate total score
  scores.total = Math.round(
    scores.buzz * WEIGHTS.buzz +
      scores.organizer * WEIGHTS.organizer +
      scores.selloutVelocity * WEIGHTS.selloutVelocity +
      scores.ticketStatus * WEIGHTS.ticketStatus +
      scores.venueCapacity * WEIGHTS.venueCapacity +
      scores.artistPopularity * WEIGHTS.artistPopularity
  );

  event.scores = scores;
  return event;
}

/**
 * Score multiple events.
 * @param {Array} events - Array of normalized events
 * @returns {Array} Events with scores
 */
function scoreEvents(events) {
  return events.map((event) => {
    try {
      return scoreEvent(event);
    } catch (err) {
      logger.error(`Error scoring event "${event.title}": ${err.message}`);
      return event;
    }
  });
}

/**
 * Check if an event is high-value.
 * @param {object} event - Scored event
 * @returns {boolean}
 */
function isHighValue(event) {
  return (event.scores?.total || 0) > HIGH_VALUE_THRESHOLD;
}

module.exports = {
  scoreEvent,
  scoreEvents,
  isHighValue,
  calcVenueCapacityScore,
  calcTicketStatusScore,
  WEIGHTS,
  HIGH_VALUE_THRESHOLD,
};
