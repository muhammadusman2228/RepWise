/**
 * Custom HTTP error carrying a status code and optional structured payload.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

export default AppError;
