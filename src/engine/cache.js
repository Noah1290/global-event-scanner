/**
 * In-memory cache with TTL support.
 * Key: URL string
 * TTL: 10 minutes (default)
 */

const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes

const store = new Map();

/**
 * Get a cached value if it exists and hasn't expired.
 * @param {string} key
 * @returns {*|null} Cached value or null
 */
function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

/**
 * Set a value in the cache.
 * @param {string} key
 * @param {*} value
 * @param {number} ttlMs - TTL in milliseconds (default 10 min)
 */
function set(key, value, ttlMs = DEFAULT_TTL_MS) {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

/**
 * Check if key exists and is not expired.
 * @param {string} key
 * @returns {boolean}
 */
function has(key) {
  return get(key) !== null;
}

/**
 * Clear the entire cache.
 */
function clear() {
  store.clear();
}

/**
 * Get the number of entries (including possibly expired).
 * @returns {number}
 */
function size() {
  return store.size;
}

module.exports = { get, set, has, clear, size };
