/**
 * 404 Not Found handler for unmatched routes.
 */
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Global error handler returning structured JSON without stack traces.
 * Maps Mongoose ValidationError (400), CastError (400), and duplicate key 11000 (409).
 */
const errorHandler = (err, req, res, next) => {
  // Log the error internally for server debugging
  console.error('[ERROR]', err.name, err.message);

  // Mongoose ValidationError -> 400 Bad Request
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      errors,
    });
  }

  // Mongoose CastError (e.g., invalid ObjectId) -> 400 Bad Request
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid value for ${err.path}: ${err.value}`,
    });
  }

  // MongoDB duplicate key error -> 409 Conflict
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${duplicateField}. Please use a different value.`,
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
};

module.exports = { notFoundHandler, errorHandler };
