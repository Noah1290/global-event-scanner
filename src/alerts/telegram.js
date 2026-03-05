const fetch = require('node-fetch');
const logger = require('../utils/logger');

const TELEGRAM_API = 'https://api.telegram.org/bot';

// Alert throttling: max 10 alerts per hour (fewer but better alerts now)
const MAX_ALERTS_PER_HOUR = 10;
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
    'high-value': '\uD83D\uDD25 KOOP-TIP: HIGH VALUE EVENT',
    'sellout-warning': '\u26A0\uFE0F BIJNA UITVERKOCHT',
    'ticket-release': '\uD83C\uDFAB TICKETS NU BESCHIKBAAR',
  };

  const header = headers[alertType] || '\uD83D\uDCE2 EVENT ALERT';

  const dateStr = event.date
    ? new Date(event.date).toLocaleDateString('nl-NL', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Datum onbekend';

  // Calculate days until event
  let urgencyText = '';
  if (event.date) {
    const daysUntil = Math.floor((new Date(event.date) - new Date()) / (1000 * 60 * 60 * 24));
    if (daysUntil >= 0 && daysUntil < 7) urgencyText = '\u23F0 Deze week!';
    else if (daysUntil >= 7 && daysUntil < 14) urgencyText = '\u23F0 Volgende week!';
    else if (daysUntil >= 14 && daysUntil < 30) urgencyText = '\u23F0 Binnen 1 maand \u2014 koop nu!';
    else if (daysUntil >= 30 && daysUntil < 60) urgencyText = '\uD83D\uDCC5 Over ~' + Math.round(daysUntil / 7) + ' weken';
  }

  const lines = [
    header,
    '',
    `\uD83C\uDFA4 ${event.title}`,
    `\uD83C\uDFDB ${event.venue}, ${event.city} (${event.country})`,
    `\uD83D\uDCC5 ${dateStr}`,
  ];

  if (urgencyText) {
    lines.push(urgencyText);
  }

  lines.push('');
  lines.push(`\uD83D\uDCC8 Score: ${event.scores?.total || 0}/100`);

  // Add score breakdown with emoji indicators
  if (event.scores) {
    const cap = event.scores.venueCapacity;
    const urg = event.scores.dateUrgency;
    const tix = event.scores.ticketStatus;
    lines.push(
      `  \uD83C\uDFDF Venue: ${cap} | \u23F1 Urgentie: ${urg} | \uD83C\uDFAB Tickets: ${tix}`
    );
  }

  // Buy recommendation
  const total = event.scores?.total || 0;
  lines.push('');
  if (total >= 65) {
    lines.push('\uD83D\uDFE2 STERK KOOPADVIES \u2014 Direct kopen!');
  } else if (total >= 55) {
    lines.push('\uD83D\uDFE1 KOOPADVIES \u2014 Overweeg te kopen');
  } else if (total >= 45) {
    lines.push('\uD83D\uDFE0 IN DE GATEN HOUDEN');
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
  let skippedLowScore = 0;

  // Sort by score descending so the best events get alerted first
  const sorted = [...events].sort(
    (a, b) => (b.scores?.total || 0) - (a.scores?.total || 0)
  );

  for (const event of sorted) {
    // ONLY alert for high-value events (above threshold)
    if (!scoring.isHighValue(event)) {
      skippedLowScore++;
      continue;
    }

    // Determine alert type based on ticket status
    let alertType = 'high-value';
    const statusText = (event.raw?.statusText || '').toLowerCase();
    if (statusText.includes('sold') || statusText.includes('uitverkocht')) {
      continue; // Don't alert for sold-out events
    }
    if (statusText.includes('low') || statusText.includes('few') || statusText.includes('laatste')) {
      alertType = 'sellout-warning';
    }

    const sent = await sendEventAlert(event, alertType);
    if (sent) alertsSent++;
  }

  logger.info(
    `Processed alerts: ${alertsSent} sent, ${skippedLowScore} skipped (below threshold ${scoring.HIGH_VALUE_THRESHOLD}) out of ${events.length} events`
  );
  return alertsSent;
}

module.exports = {
  sendEventAlert,
  sendTelegramMessage,
  formatAlert,
  processAlerts,
  canSendAlert,
};
