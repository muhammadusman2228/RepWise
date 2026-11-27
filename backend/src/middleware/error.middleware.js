import config from "../config/config.js";

/**
 * Handles unmatched API routes with a JSON 404 response.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Central Express error handler converting exceptions into consistent JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  const extra = err.extra || {};

  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path || "identifier"} format`;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(". ");
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    message = `An account with this ${field} already exists`;
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Session token is invalid or expired";
  }

  const payload = {
    success: false,
    message,
    ...extra,
  };

  if (config.NODE_ENV !== "production" && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
