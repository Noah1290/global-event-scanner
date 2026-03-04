/**
 * bot.js — Main entry point with scheduled scanning.
 *
 * Uses node-cron to run scan cycles on configurable intervals.
 *
 * Default schedules:
 *   - Full scan: every 5 minutes
 *
 * Usage: node bot.js
 */

require('dotenv').config();

const cron = require('node-cron');
const { scanOnce } = require('./scanOnce');
const logger = require('./src/utils/logger');

// Scan interval: every 5 minutes
const SCAN_CRON = process.env.SCAN_CRON || '*/5 * * * *';

let isScanning = false;

/**
 * Run a scan cycle with mutex lock to prevent overlapping scans.
 */
async function runScan() {
  if (isScanning) {
    logger.warn('Previous scan still running, skipping this cycle');
    return;
  }

  isScanning = true;
  try {
    await scanOnce();
  } catch (err) {
    logger.error(`Scan cycle error: ${err.message}`);
  } finally {
    isScanning = false;
  }
}

/**
 * Start the bot.
 */
async function start() {
  logger.info('========================================');
  logger.info('  Global Event Scanner — Starting Bot');
  logger.info('========================================');
  logger.info(`Scan schedule: ${SCAN_CRON}`);
  logger.info(
    `Telegram: ${process.env.TELEGRAM_BOT_TOKEN ? 'Configured' : 'Not configured (dry-run mode)'}`
  );
  logger.info('');

  // Run an initial scan immediately
  logger.info('Running initial scan...');
  await runScan();

  // Schedule recurring scans
  cron.schedule(SCAN_CRON, () => {
    runScan();
  });

  logger.info(`Bot running. Next scan in 5 minutes. Press Ctrl+C to stop.`);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT. Shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM. Shutting down...');
  process.exit(0);
});

// Start the bot
start().catch((err) => {
  logger.error(`Bot failed to start: ${err.message}`);
  process.exit(1);
});
