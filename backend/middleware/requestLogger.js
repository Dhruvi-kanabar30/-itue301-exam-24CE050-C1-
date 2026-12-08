/**
 * Global request logging middleware.
 * Uses res.on('finish') to log HTTP method, path, status code, and response time in ms.
 */
const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const timestamp = new Date().toISOString();
    console.log(
      `[HTTP] ${timestamp} | ${req.method} ${req.originalUrl} | ${res.statusCode} | ${durationMs.toFixed(2)} ms`
    );
  });

  next();
};

module.exports = requestLogger;
