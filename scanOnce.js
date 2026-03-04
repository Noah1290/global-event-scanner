/**
 * scanOnce.js — Run a single scan cycle.
 *
 * 1. Scrape all feeds
 * 2. Normalize + dedupe
 * 3. Score events
 * 4. Send alerts for new events
 *
 * Can be run standalone: node scanOnce.js
 */

require('dotenv').config();

const { getAllFeeds } = require('./src/feeds/htmlFeeds');
const { scrapeAllFeeds } = require('./src/scrapers/htmlScraper');
const { processEvents } = require('./src/engine/normalize');
const { scoreEvents } = require('./src/engine/scoring');
const { processAlerts } = require('./src/alerts/telegram');
const logger = require('./src/utils/logger');

/**
 * Execute one full scan cycle.
 * @returns {Promise<{scraped: number, newEvents: number, alertsSent: number}>}
 */
async function scanOnce() {
  const startTime = Date.now();
  logger.info('=== Starting scan cycle ===');

  // 1. Get all feed definitions
  const feeds = getAllFeeds();
  logger.info(`Loaded ${feeds.length} feeds`);

  // 2. Scrape all feeds
  const rawEvents = await scrapeAllFeeds(feeds);
  logger.info(`Scraped ${rawEvents.length} raw events from all feeds`);

  // 3. Normalize and dedupe
  const newEvents = processEvents(rawEvents);
  logger.info(`Found ${newEvents.length} new events after dedupe`);

  // 4. Score events
  const scoredEvents = scoreEvents(newEvents);

  // Log scored events summary
  for (const event of scoredEvents) {
    logger.info(
      `  [Score: ${event.scores.total}] ${event.title} @ ${event.venue} (${event.date || 'TBA'})`
    );
  }

  // 5. Send alerts
  const alertsSent = await processAlerts(scoredEvents);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  logger.info(
    `=== Scan complete in ${elapsed}s: ${rawEvents.length} scraped, ${newEvents.length} new, ${alertsSent} alerts ===`
  );

  return {
    scraped: rawEvents.length,
    newEvents: newEvents.length,
    alertsSent,
  };
}

// Run if called directly
if (require.main === module) {
  scanOnce()
    .then((result) => {
      logger.info('Scan result:', result);
      process.exit(0);
    })
    .catch((err) => {
      logger.error(`Scan failed: ${err.message}`);
      process.exit(1);
    });
}

module.exports = { scanOnce };
