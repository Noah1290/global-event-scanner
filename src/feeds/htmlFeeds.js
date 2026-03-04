/**
 * Feed definitions for all venues.
 * Each feed defines the URL, CSS selectors, and metadata needed to scrape events.
 *
 * Selector fields:
 *   item   – CSS selector for each event container
 *   title  – selector within item for the event title
 *   date   – selector within item for the event date
 *   link   – selector within item for the event link (uses href attribute)
 *   venue  – selector within item for the venue name (null = use feed name)
 *   status – selector within item for ticket status text (optional)
 */

const feeds = [
  {
    id: 'afas-live',
    name: 'AFAS Live',
    url: 'https://www.afaslive.nl/agenda',
    type: 'html',
    city: 'Amsterdam',
    country: 'Netherlands',
    capacity: 6000,
    selector: {
      item: 'article',
      title: 'label',
      date: 'datetime',
      link: 'a',
      venue: null,
      status: '.vipDate',
    },
    baseUrl: 'https://www.afaslive.nl',
  },
  {
    id: 'ziggo-dome',
    name: 'Ziggo Dome',
    url: 'https://www.ziggodome.nl/en/agenda',
    type: 'html',
    city: 'Amsterdam',
    country: 'Netherlands',
    capacity: 17000,
    selector: {
      item: '.agenda__list-item, .agenda__List-item, [class*="agenda"] li',
      title: 'h2, h3, .title, [class*="title"]',
      date: 'time, .date, [class*="date"]',
      link: 'a',
      venue: null,
      status: null,
    },
    baseUrl: 'https://www.ziggodome.nl',
  },
  {
    id: 'msg',
    name: 'Madison Square Garden',
    url: 'https://www.msg.com/calendar',
    type: 'html',
    city: 'New York',
    country: 'United States',
    capacity: 20789,
    selector: {
      item: '[class*="EventCard"], [class*="event-card"], [class*="calendar-event"]',
      title: 'h3, h2, [class*="title"], [class*="name"]',
      date: 'time, [class*="date"], [datetime]',
      link: 'a',
      venue: null,
      status: null,
    },
    baseUrl: 'https://www.msg.com',
    // Note: MSG uses Next.js client-side rendering.
    // Events may not be available in initial HTML.
    // Consider using their internal API in a future iteration.
  },
  {
    id: 'o2-arena',
    name: 'The O2 Arena',
    url: 'https://www.theo2.co.uk/events',
    type: 'html',
    city: 'London',
    country: 'United Kingdom',
    capacity: 20000,
    selector: {
      item: '[class*="event-card"], [class*="EventCard"], article, .card',
      title: 'h3, h2, [class*="title"], [class*="name"]',
      date: 'time, [class*="date"], [datetime]',
      link: 'a',
      venue: null,
      status: null,
    },
    baseUrl: 'https://www.theo2.co.uk',
    // Note: The O2 site is heavily JS-rendered.
    // Events may not be available in initial HTML.
  },
  {
    id: 'accor-arena',
    name: 'Accor Arena',
    url: 'https://www.accorarena.com/en/agenda',
    type: 'html',
    city: 'Paris',
    country: 'France',
    capacity: 20300,
    selector: {
      item: '[class*="event"], [class*="spectacle"], article, .card',
      title: 'h3, h2, [class*="title"], [class*="name"]',
      date: 'time, [class*="date"], [datetime]',
      link: 'a',
      venue: null,
      status: null,
    },
    baseUrl: 'https://www.accorarena.com',
    // Note: Accor Arena may require different URL or API endpoint.
  },
];

/**
 * Get all feeds.
 * @returns {Array} Array of feed definitions
 */
function getAllFeeds() {
  return feeds;
}

/**
 * Get a feed by its ID.
 * @param {string} id
 * @returns {object|undefined}
 */
function getFeedById(id) {
  return feeds.find((f) => f.id === id);
}

module.exports = { getAllFeeds, getFeedById, feeds };
