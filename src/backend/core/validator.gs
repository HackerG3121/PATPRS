/**
 * PATPRS 2.0 — Input Validator & Date/IST Utilities
 *
 * Every backend write validates inputs here before touching Google Sheets.
 * Never rely on frontend validation alone.
 */

const Validator = {
  /**
   * Returns current timestamp formatted in ISO-8601 with Asia/Kolkata (+05:30) offset.
   * Example: "2026-12-28T09:45:12+05:30"
   */
  nowIsoIst: function (dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const formatted = Utilities.formatDate(d, Constants.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
    return formatted + Constants.IST_OFFSET;
  },

  /**
   * Returns today's date in Asia/Kolkata as "YYYY-MM-DD".
   */
  todayDateIst: function (dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    return Utilities.formatDate(d, Constants.TIMEZONE, 'yyyy-MM-dd');
  },

  requireString: function (value, fieldLabel, maxLen) {
    const str = String(value === undefined || value === null ? '' : value).trim();
    if (!str) {
      throw AppErrors.validation(fieldLabel + ' is required.');
    }
    const limit = maxLen || Constants.MAX_STRING_SHORT;
    if (str.length > limit) {
      throw AppErrors.validation(fieldLabel + ' must be at most ' + limit + ' characters.');
    }
    return str;
  },

  optionalString: function (value, fieldLabel, maxLen) {
    if (value === undefined || value === null) {
      return '';
    }
    const str = String(value).trim();
    const limit = maxLen || Constants.MAX_STRING_MEDIUM;
    if (str.length > limit) {
      throw AppErrors.validation(fieldLabel + ' must be at most ' + limit + ' characters.');
    }
    return str;
  },

  requireEnum: function (value, allowedList, fieldLabel) {
    const str = String(value === undefined || value === null ? '' : value).trim();
    if (allowedList.indexOf(str) === -1) {
      throw AppErrors.validation(
        'Invalid ' + fieldLabel + '. Allowed values: ' + allowedList.join(', ') + '.'
      );
    }
    return str;
  },

  requireNumber: function (value, fieldLabel, min, max, allowFloat) {
    const num = Number(value);
    if (value === '' || value === null || value === undefined || isNaN(num) || !isFinite(num)) {
      throw AppErrors.validation(fieldLabel + ' must be a valid number.');
    }
    if (!allowFloat && Math.floor(num) !== num) {
      throw AppErrors.validation(fieldLabel + ' must be a whole number.');
    }
    if (typeof min === 'number' && num < min) {
      throw AppErrors.validation(fieldLabel + ' must be at least ' + min + '.');
    }
    if (typeof max === 'number' && num > max) {
      throw AppErrors.validation(fieldLabel + ' must be at most ' + max + '.');
    }
    return num;
  },

  toBoolean: function (value) {
    if (typeof value === 'boolean') {
      return value;
    }
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return normalized === 'true' || normalized === '1' || normalized === 'yes';
    }
    return Boolean(value);
  },

  validateHexColor: function (value, fieldLabel) {
    const str = String(value || '').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(str)) {
      throw AppErrors.validation(
        (fieldLabel || 'Color') + ' must be a valid 6-digit hex color (e.g., #10b981).'
      );
    }
    return str.toLowerCase();
  },

  optionalEmail: function (value, fieldLabel) {
    const str = String(value || '').trim();
    if (!str) {
      return '';
    }
    if (str.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str)) {
      throw AppErrors.validation((fieldLabel || 'Email') + ' is not a valid email address.');
    }
    return str.toLowerCase();
  },

  slugify: function (text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s\-_]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);
  },

  validateUrl: function (value, fieldLabel) {
    const str = String(value || '').trim();
    if (!str) {
      return '';
    }
    if (!Security.isSafeHttpUrl(str)) {
      throw AppErrors.validation((fieldLabel || 'URL') + ' must start with https:// or http://.');
    }
    return str;
  },

  ensureObject: function (payload) {
    if (payload === null || payload === undefined) {
      return {};
    }
    if (typeof payload !== 'object' || Array.isArray(payload)) {
      throw AppErrors.validation('Request payload must be a JSON object.');
    }
    return payload;
  },
};
