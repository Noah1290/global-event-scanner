const logger = require('../utils/logger');

/**
 * Scoring weights — tuned for MVP where we have:
 *   - venueCapacity (from feed definitions)
 *   - ticketStatus (from some feeds)
 *   - dateUrgency (calculated from event date)
 *
 * Phase 2 will add real buzz, organizer, and artist data.
 * Until then, those get low weights to avoid noise.
 *
 * total = (capacity * 0.30) + (dateUrgency * 0.25) + (ticket * 0.20) +
 *         (buzz * 0.10) + (organizer * 0.10) + (artist * 0.05)
 */
const WEIGHTS = {
  venueCapacity: 0.30,
  dateUrgency: 0.25,
  ticketStatus: 0.20,
  buzz: 0.10,
  organizer: 0.10,
  artistPopularity: 0.05,
};

/**
 * High-value event threshold.
 * Events scoring above this trigger a Telegram alert.
 * With MVP data (capacity + urgency + ticket status) the realistic
 * max is ~85. Threshold 45 catches top-tier venue events happening soon.
 */
const HIGH_VALUE_THRESHOLD = 45;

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
 * Larger venues = bigger acts = more likely to sell out = worth buying early.
 * @param {number} capacity - Venue capacity
 * @returns {number} Score 0–100
 */
function calcVenueCapacityScore(capacity) {
  if (!capacity || capacity <= 0) return 20; // unknown = low score

  // Scale: small clubs → arenas
  if (capacity < 500) return 15;    // tiny club
  if (capacity < 1000) return 25;   // small venue
  if (capacity < 2000) return 40;   // mid-size venue
  if (capacity < 5000) return 60;   // large venue
  if (capacity < 10000) return 75;  // big venue
  if (capacity < 20000) return 90;  // arena
  return 100;                        // mega arena
}

/**
 * Calculate date urgency score.
 * Events happening in the "buy window" (2–6 weeks) score highest.
 * Too far away = low urgency. Already past or within days = too late.
 * @param {string|null} dateStr - ISO date string
 * @returns {number} Score 0–100
 */
function calcDateUrgencyScore(dateStr) {
  if (!dateStr) return 30; // unknown date = moderate urgency

  const now = new Date();
  const eventDate = new Date(dateStr);
  if (isNaN(eventDate.getTime())) return 30;

  const daysUntil = Math.floor((eventDate - now) / (1000 * 60 * 60 * 24));

  if (daysUntil < 0) return 0;       // already past
  if (daysUntil < 3) return 15;      // too late to buy usually
  if (daysUntil < 7) return 50;      // this week — urgent
  if (daysUntil < 14) return 85;     // 1–2 weeks — prime buy window
  if (daysUntil < 30) return 95;     // 2–4 weeks — best buy window
  if (daysUntil < 60) return 75;     // 1–2 months — good time to buy
  if (daysUntil < 120) return 50;    // 2–4 months — early bird
  if (daysUntil < 240) return 30;    // 4–8 months — very early
  return 15;                          // 8+ months — far out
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

  // Venue capacity — from feed definition, most reliable signal in MVP
  scores.venueCapacity = clamp(
    overrides.venueCapacity ??
      calcVenueCapacityScore(event.raw?.capacity) ??
      20
  );

  // Date urgency — calculated from event date
  scores.dateUrgency = clamp(
    overrides.dateUrgency ??
      calcDateUrgencyScore(event.date) ??
      30
  );

  // Ticket status — from HTML scraping (available on some feeds)
  scores.ticketStatus = clamp(
    overrides.ticketStatus ??
      calcTicketStatusScore(event.raw?.statusText) ??
      50
  );

  // Stubs for Phase 2 — default low to not inflate scores
  scores.buzz = clamp(overrides.buzz ?? scores.buzz ?? 20);
  scores.organizer = clamp(overrides.organizer ?? scores.organizer ?? 30);
  scores.artistPopularity = clamp(
    overrides.artistPopularity ?? scores.artistPopularity ?? 20
  );

  // Calculate total score
  scores.total = Math.round(
    scores.venueCapacity * WEIGHTS.venueCapacity +
      scores.dateUrgency * WEIGHTS.dateUrgency +
      scores.ticketStatus * WEIGHTS.ticketStatus +
      scores.buzz * WEIGHTS.buzz +
      scores.organizer * WEIGHTS.organizer +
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
  calcDateUrgencyScore,
  WEIGHTS,
  HIGH_VALUE_THRESHOLD,
};
