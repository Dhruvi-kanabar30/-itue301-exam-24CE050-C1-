const NodeCache = require('node-cache');

/**
 * Shared in-memory cache instance with a 60-second Time-To-Live (TTL).
 * Used for caching GET /api/v1/hubs under the key "hubs:all".
 */
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

module.exports = cache;
