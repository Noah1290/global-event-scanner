const cheerio = require('cheerio');
const { fetchPage } = require('../utils/fetch');
const cache = require('../engine/cache');
const { waitForSlot } = require('../engine/rateLimit');
const logger = require('../utils/logger');

/**
 * Scrape events from an HTML feed.
 * @param {object} feed - Feed definition from htmlFeeds.js
 * @returns {Promise<Array>} Array of raw event objects
 */
async function scrapeHtmlFeed(feed) {
  const { id, name, url, selector, baseUrl, city, country, capacity } = feed;

  // Check cache first
  const cached = cache.get(url);
  if (cached) {
    logger.debug(`Cache hit for ${name}`, { url });
    return cached;
  }

  // Wait for rate limit slot
  await waitForSlot(id, url);

  logger.info(`Scraping ${name}...`, { url });

  let html;
  try {
    html = await fetchPage(url, { label: `scrape-${id}` });
  } catch (err) {
    logger.error(`Failed to fetch ${name}: ${err.message}`);
    return [];
  }

  const $ = cheerio.load(html);
  const events = [];

  const items = $(selector.item);
  logger.info(`Found ${items.length} items on ${name}`);

  if (items.length === 0) {
    logger.warn(
      `No items found for ${name}. The page may use client-side rendering.`,
      { url, selector: selector.item }
    );
  }

  items.each((i, el) => {
    try {
      const $item = $(el);

      // Extract title
      const title = extractText($, $item, selector.title);
      if (!title) return; // Skip items without a title

      // Extract date
      const dateText = extractDate($, $item, selector.date);

      // Extract link
      const link = extractLink($, $item, selector.link, baseUrl);

      // Extract venue name
      const venueName = selector.venue
        ? extractText($, $item, selector.venue)
        : name;

      // Extract ticket status (if selector provided)
      const statusText = selector.status
        ? extractText($, $item, selector.status)
        : null;

      events.push({
        title: title.trim(),
        dateRaw: dateText,
        venue: venueName,
        city,
        country,
        link,
        source: url,
        capacity,
        statusText,
        feedId: id,
      });
    } catch (err) {
      logger.warn(`Error parsing item #${i} on ${name}: ${err.message}`);
    }
  });

  // Cache the results
  cache.set(url, events);

  logger.info(`Scraped ${events.length} events from ${name}`);
  return events;
}

/**
 * Extract text content from an element using a selector.
 * @param {CheerioAPI} $
 * @param {Cheerio} $parent
 * @param {string} selector
 * @returns {string|null}
 */
function extractText($, $parent, selector) {
  if (!selector) return null;
  const el = $parent.find(selector).first();
  if (!el.length) return null;
  return el.text().trim() || null;
}

/**
 * Extract date text, checking for datetime attribute first.
 * @param {CheerioAPI} $
 * @param {Cheerio} $parent
 * @param {string} selector
 * @returns {string|null}
 */
function extractDate($, $parent, selector) {
  if (!selector) return null;
  const el = $parent.find(selector).first();
  if (!el.length) return null;

  // Try datetime attribute first (common for <time> elements)
  const datetimeAttr = el.attr('datetime');
  if (datetimeAttr) return datetimeAttr;

  // Try content attribute (common for <meta> elements with itemprop)
  const contentAttr = el.attr('content');
  if (contentAttr) return contentAttr;

  // Fall back to text content
  return el.text().trim() || null;
}

/**
 * Extract and resolve link from an element.
 * @param {CheerioAPI} $
 * @param {Cheerio} $parent
 * @param {string} selector
 * @param {string} baseUrl
 * @returns {string|null}
 */
function extractLink($, $parent, selector, baseUrl) {
  if (!selector) return null;
  const el = $parent.find(selector).first();
  if (!el.length) return null;

  const href = el.attr('href');
  if (!href) return null;

  // Make absolute URL
  if (href.startsWith('http')) return href;
  if (href.startsWith('//')) return 'https:' + href;
  if (href.startsWith('/')) return baseUrl + href;
  return baseUrl + '/' + href;
}

/**
 * Scrape all feeds.
 * @param {Array} feeds - Array of feed definitions
 * @returns {Promise<Array>} All raw events from all feeds
 */
async function scrapeAllFeeds(feeds) {
  const allEvents = [];

  for (const feed of feeds) {
    try {
      const events = await scrapeHtmlFeed(feed);
      allEvents.push(...events);
    } catch (err) {
      logger.error(`Failed to scrape feed ${feed.id}: ${err.message}`);
    }
  }

  return allEvents;
}

module.exports = { scrapeHtmlFeed, scrapeAllFeeds };
