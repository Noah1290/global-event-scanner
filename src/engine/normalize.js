const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const SEEN_EVENTS_PATH = path.join(__dirname, '..', '..', 'data', 'seenEvents.json');

// Ensure data directory exists
const dataDir = path.dirname(SEEN_EVENTS_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

/**
 * Load seen event hashes from disk.
 * @returns {Set<string>}
 */
function loadSeenEvents() {
  try {
    if (fs.existsSync(SEEN_EVENTS_PATH)) {
      const data = JSON.parse(fs.readFileSync(SEEN_EVENTS_PATH, 'utf8'));
      return new Set(data);
    }
  } catch (err) {
    logger.warn(`Failed to load seen events: ${err.message}`);
  }
  return new Set();
}

/**
 * Save seen event hashes to disk.
 * @param {Set<string>} seenSet
 */
function saveSeenEvents(seenSet) {
  try {
    fs.writeFileSync(SEEN_EVENTS_PATH, JSON.stringify([...seenSet], null, 2));
  } catch (err) {
    logger.error(`Failed to save seen events: ${err.message}`);
  }
}

// In-memory seen events set
let seenEvents = loadSeenEvents();

/**
 * Generate a dedupe hash for an event.
 * Hash is based on: title + date + venue
 * @param {string} title
 * @param {string} date
 * @param {string} venue
 * @returns {string} SHA-256 hex hash
 */
function generateHash(title, date, venue) {
  const input = `${(title || '').toLowerCase()}|${(date || '').toLowerCase()}|${(venue || '').toLowerCase()}`;
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Parse a date string into ISO format.
 * Handles various date formats from different venues.
 * @param {string} dateStr
 * @returns {string|null} ISO date string or null
 */
function parseDate(dateStr) {
  if (!dateStr) return null;

  // Already ISO format
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }

  // Dutch date formats: "zaterdag 07 maart 2026", "vrijdag 13 maart 2026"
  const dutchMonths = {
    januari: 0, februari: 1, maart: 2, april: 3,
    mei: 4, juni: 5, juli: 6, augustus: 7,
    september: 8, oktober: 9, november: 10, december: 11,
  };

  const dutchMatch = dateStr.match(
    /(\d{1,2})\s+(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)\s+(\d{4})/i
  );
  if (dutchMatch) {
    const day = parseInt(dutchMatch[1], 10);
    const month = dutchMonths[dutchMatch[2].toLowerCase()];
    const year = parseInt(dutchMatch[3], 10);
    if (month !== undefined) {
      const d = new Date(year, month, day);
      return isNaN(d.getTime()) ? null : d.toISOString();
    }
  }

  // English date formats: "March 7, 2026", "7 March 2026", etc.
  const englishMonths = {
    january: 0, february: 1, march: 2, april: 3,
    may: 4, june: 5, july: 6, august: 7,
    september: 8, october: 9, november: 10, december: 11,
  };

  // "March 7, 2026" or "March 7 2026"
  const enMatch1 = dateStr.match(
    /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}),?\s+(\d{4})/i
  );
  if (enMatch1) {
    const month = englishMonths[enMatch1[1].toLowerCase()];
    const day = parseInt(enMatch1[2], 10);
    const year = parseInt(enMatch1[3], 10);
    if (month !== undefined) {
      const d = new Date(year, month, day);
      return isNaN(d.getTime()) ? null : d.toISOString();
    }
  }

  // "7 March 2026"
  const enMatch2 = dateStr.match(
    /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i
  );
  if (enMatch2) {
    const day = parseInt(enMatch2[1], 10);
    const month = englishMonths[enMatch2[2].toLowerCase()];
    const year = parseInt(enMatch2[3], 10);
    if (month !== undefined) {
      const d = new Date(year, month, day);
      return isNaN(d.getTime()) ? null : d.toISOString();
    }
  }

  // French date formats: "7 mars 2026"
  const frenchMonths = {
    janvier: 0, 'février': 1, fevrier: 1, mars: 2, avril: 3,
    mai: 4, juin: 5, juillet: 6, 'août': 7, aout: 7,
    septembre: 8, octobre: 9, novembre: 10, 'décembre': 11, decembre: 11,
  };

  const frMatch = dateStr.match(
    /(\d{1,2})\s+(janvier|f[eé]vrier|fevrier|mars|avril|mai|juin|juillet|ao[uû]t|aout|septembre|octobre|novembre|d[eé]cembre|decembre)\s+(\d{4})/i
  );
  if (frMatch) {
    const day = parseInt(frMatch[1], 10);
    const month = frenchMonths[frMatch[2].toLowerCase()];
    const year = parseInt(frMatch[3], 10);
    if (month !== undefined) {
      const d = new Date(year, month, day);
      return isNaN(d.getTime()) ? null : d.toISOString();
    }
  }

  // Fallback: try native Date parsing
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Normalize a raw scraped event into the standard event model.
 * @param {object} raw - Raw event from scraper
 * @returns {object} Normalized event
 */
function normalizeEvent(raw) {
  const title = (raw.title || '').replace(/\s+/g, ' ').trim();
  const date = parseDate(raw.dateRaw);
  const venue = (raw.venue || '').replace(/\s+/g, ' ').trim();
  const city = (raw.city || '').trim();
  const country = (raw.country || '').trim();
  const organizer = (raw.organizer || venue).trim();
  const link = (raw.link || '').trim();
  const source = (raw.source || '').trim();

  const id = generateHash(title, date || raw.dateRaw || '', venue);

  return {
    id,
    title,
    date,
    venue,
    city,
    country,
    organizer,
    link,
    source,
    raw,
    scores: {
      buzz: 0,
      organizer: 50, // default neutral score
      selloutVelocity: 0,
      ticketStatus: 0,
      venueCapacity: 0,
      artistPopularity: 0,
      total: 0,
    },
  };
}

/**
 * Check if an event is new (not seen before).
 * @param {string} eventId - Event hash
 * @returns {boolean}
 */
function isNewEvent(eventId) {
  return !seenEvents.has(eventId);
}

/**
 * Mark an event as seen.
 * @param {string} eventId - Event hash
 */
function markAsSeen(eventId) {
  seenEvents.add(eventId);
  saveSeenEvents(seenEvents);
}

/**
 * Process raw events: normalize, dedupe, and return new events.
 * @param {Array} rawEvents - Array of raw scraped events
 * @returns {Array} Array of new, normalized events
 */
function processEvents(rawEvents) {
  const newEvents = [];

  for (const raw of rawEvents) {
    const event = normalizeEvent(raw);

    if (!event.title) {
      logger.debug('Skipping event with empty title');
      continue;
    }

    if (isNewEvent(event.id)) {
      markAsSeen(event.id);
      newEvents.push(event);
      logger.info(`New event detected: ${event.title}`, {
        venue: event.venue,
        date: event.date,
      });
    } else {
      logger.debug(`Duplicate skipped: ${event.title}`);
    }
  }

  logger.info(
    `Processed ${rawEvents.length} raw events, ${newEvents.length} are new`
  );
  return newEvents;
}

/**
 * Reset seen events (for testing).
 */
function resetSeenEvents() {
  seenEvents = new Set();
  saveSeenEvents(seenEvents);
}

module.exports = {
  normalizeEvent,
  processEvents,
  generateHash,
  parseDate,
  isNewEvent,
  markAsSeen,
  resetSeenEvents,
};
