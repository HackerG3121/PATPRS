/**
 * PATPRS 2.0 — Standardized Error Factory
 *
 * Keeps error handling predictable across every service and API response.
 */

const AppErrors = {
  create: function (code, message, details) {
    const err = new Error(message || 'Unexpected application error.');
    err.code = code || Constants.ERROR_CODES.INTERNAL_ERROR;
    err.details = details || null;
    err.isAppError = true;
    return err;
  },

  validation: function (message, details) {
    return this.create(Constants.ERROR_CODES.VALIDATION_ERROR, message, details);
  },

  notFound: function (message, details) {
    return this.create(Constants.ERROR_CODES.NOT_FOUND, message, details);
  },

  conflict: function (message, details) {
    return this.create(Constants.ERROR_CODES.CONFLICT, message, details);
  },

  forbidden: function (message, details) {
    return this.create(Constants.ERROR_CODES.FORBIDDEN, message, details);
  },

  config: function (message, details) {
    return this.create(Constants.ERROR_CODES.CONFIG_ERROR, message, details);
  },

  lockTimeout: function (message) {
    return this.create(
      Constants.ERROR_CODES.LOCK_TIMEOUT,
      message || 'Database is busy with another operation. Please try again in a moment.'
    );
  },

  notImplemented: function (message) {
    return this.create(
      Constants.ERROR_CODES.NOT_IMPLEMENTED,
      message || 'This module is scheduled for a later phase.'
    );
  },

  internal: function (message, details) {
    return this.create(
      Constants.ERROR_CODES.INTERNAL_ERROR,
      message || 'Unexpected internal error.',
      details
    );
  },
};
