const fetch = require('node-fetch');
const logger = require('../utils/logger');

const TELEGRAM_API = 'https://api.telegram.org/bot';

// Alert throttling: max 3 alerts per hour
const MAX_ALERTS_PER_HOUR = 3;
const alertTimestamps = [];

/**
 * Check if we can send an alert (throttle check).
 * @returns {boolean}
 */
function canSendAlert() {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;

  // Remove old timestamps
  while (alertTimestamps.length > 0 && alertTimestamps[0] < oneHourAgo) {
    alertTimestamps.shift();
  }

  return alertTimestamps.length < MAX_ALERTS_PER_HOUR;
}

/**
 * Record that an alert was sent.
 */
function recordAlert() {
  alertTimestamps.push(Date.now());
}

/**
 * Format an event into a Telegram alert message.
 * @param {object} event - Scored event
 * @param {string} alertType - Type of alert
 * @returns {string} Formatted message
 */
function formatAlert(event, alertType) {
  const headers = {
    'high-value': '\uD83D\uDD25 HIGH VALUE EVENT DETECTED',
    'new-event': '\uD83C\uDFB5 NEW EVENT ANNOUNCED',
    'sellout-warning': '\u26A0\uFE0F SELLOUT WARNING',
    'ticket-release': '\uD83C\uDFAB TICKET RELEASE REMINDER',
  };

  const header = headers[alertType] || '\uD83D\uDCE2 EVENT ALERT';

  const dateStr = event.date
    ? new Date(event.date).toLocaleDateString('en-GB', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'TBA';

  const lines = [
    header,
    '',
    `\uD83C\uDFA4 ${event.title}`,
    `\uD83D\uDCCD ${event.venue}, ${event.city}`,
    `\uD83D\uDCC5 ${dateStr}`,
    `\uD83D\uDCC8 Score: ${event.scores?.total || 0}/100`,
  ];

  // Add score breakdown
  if (event.scores) {
    lines.push('');
    lines.push(`Buzz: ${event.scores.buzz} | Organizer: ${event.scores.organizer} | Ticket: ${event.scores.ticketStatus}`);
    lines.push(`Capacity: ${event.scores.venueCapacity} | Velocity: ${event.scores.selloutVelocity} | Artist: ${event.scores.artistPopularity}`);
  }

  if (event.link) {
    lines.push('');
    lines.push(`\uD83D\uDD17 ${event.link}`);
  }

  return lines.join('\n');
}

/**
 * Send a message to Telegram.
 * @param {string} text - Message text
 * @param {object} opts - Options
 * @param {string} opts.botToken - Telegram bot token
 * @param {string} opts.chatId - Telegram chat ID
 * @returns {Promise<boolean>} Success
 */
async function sendTelegramMessage(text, opts = {}) {
  const botToken = opts.botToken || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = opts.chatId || process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    logger.warn('Telegram credentials not configured. Skipping alert.');
    logger.info(`[DRY RUN] Would send Telegram alert:\n${text}`);
    return false;
  }

  try {
    const url = `${TELEGRAM_API}${botToken}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error(`Telegram API error: ${response.status} ${body}`);
      return false;
    }

    logger.info('Telegram alert sent successfully');
    return true;
  } catch (err) {
    logger.error(`Failed to send Telegram alert: ${err.message}`);
    return false;
  }
}

/**
 * Send an alert for an event.
 * Respects throttle limits.
 * @param {object} event - Scored event
 * @param {string} alertType - Type: 'high-value', 'new-event', 'sellout-warning', 'ticket-release'
 * @returns {Promise<boolean>} Whether the alert was sent
 */
async function sendEventAlert(event, alertType) {
  if (!canSendAlert()) {
    logger.warn(`Alert throttled (max ${MAX_ALERTS_PER_HOUR}/hour). Skipping alert for: ${event.title}`);
    return false;
  }

  const message = formatAlert(event, alertType);
  const sent = await sendTelegramMessage(message);

  if (sent) {
    recordAlert();
  }

  return sent;
}

/**
 * Determine which alerts to send for a set of new events.
 * @param {Array} events - Array of scored events
 * @returns {Promise<number>} Number of alerts sent
 */
async function processAlerts(events) {
  const scoring = require('../engine/scoring');
  let alertsSent = 0;

  for (const event of events) {
    // High-value event alert
    if (scoring.isHighValue(event)) {
      const sent = await sendEventAlert(event, 'high-value');
      if (sent) alertsSent++;
      continue; // Don't send duplicate alerts for same event
    }

    // New event alert (for any new event)
    const sent = await sendEventAlert(event, 'new-event');
    if (sent) alertsSent++;
  }

  logger.info(`Processed alerts: ${alertsSent} sent out of ${events.length} events`);
  return alertsSent;
}

module.exports = {
  sendEventAlert,
  sendTelegramMessage,
  formatAlert,
  processAlerts,
  canSendAlert,
};
