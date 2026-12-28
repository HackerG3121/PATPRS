/**
 * PATPRS 2.0 — Security, Formula Guard & Redaction Helpers
 *
 * Protects Google Sheets from formula injection, redacts secrets from logs,
 * masks emails/tokens before returning to UI, and validates external URLs.
 */

const Security = {
  // Characters that cause Google Sheets / Excel to interpret a string as a formula
  FORMULA_PREFIX_REGEX: /^[=+\-@\t\r]/,

  // Secret patterns redacted automatically before writing to app_logs
  REDACT_PATTERNS: [
    /ghp_[A-Za-z0-9]{20,}/g,
    /gho_[A-Za-z0-9]{20,}/g,
    /github_pat_[A-Za-z0-9_]{20,}/g,
    /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
    /AIza[0-9A-Za-z\-_]{30,}/g,
  ],

  /**
   * Neutralizes potential spreadsheet formula injection on write.
   * Example: "=SUM(1,1)" -> "'=SUM(1,1)"
   * Only modifies strings that begin with formula trigger characters.
   */
  sanitizeForSheet: function (value) {
    if (value === null || value === undefined) {
      return '';
    }
    if (typeof value === 'boolean' || typeof value === 'number') {
      return value;
    }
    const str = String(value);
    if (str.length === 0) {
      return '';
    }
    if (this.FORMULA_PREFIX_REGEX.test(str)) {
      return "'" + str;
    }
    return str;
  },

  /**
   * Removes the protective leading apostrophe added by sanitizeForSheet
   * when reading a string back into JSON for UI display.
   */
  restoreFromSheet: function (value) {
    if (typeof value !== 'string') {
      return value;
    }
    if (value.length > 1 && value.charAt(0) === "'" && this.FORMULA_PREFIX_REGEX.test(value.slice(1))) {
      return value.slice(1);
    }
    return value;
  },

  /**
   * Redacts tokens, API keys, and bearer strings from diagnostic text.
   */
  redactText: function (input) {
    if (input === null || input === undefined) {
      return '';
    }
    let text = String(input);
    for (let i = 0; i < this.REDACT_PATTERNS.length; i++) {
      text = text.replace(this.REDACT_PATTERNS[i], '[REDACTED]');
    }
    // Mask email addresses inside log messages
    text = text.replace(
      /([A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]*@([A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g,
      '$1***@$2'
    );
    return text;
  },

  /**
   * Recursively redacts sensitive object keys (token, secret, password, authorization).
   */
  redactObject: function (obj) {
    if (obj === null || obj === undefined) {
      return null;
    }
    if (typeof obj === 'string') {
      return this.redactText(obj);
    }
    if (typeof obj !== 'object') {
      return obj;
    }
    if (Array.isArray(obj)) {
      return obj.map(function (item) {
        return Security.redactObject(item);
      });
    }
    const sensitiveKey = /(token|secret|password|authorization|api[_-]?key|pat|credential)/i;
    const out = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (sensitiveKey.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = this.redactObject(obj[k]);
      }
    }
    return out;
  },

  /**
   * Masks an email address for UI/report logs: "user@gmail.com" -> "u***@gmail.com"
   */
  maskEmail: function (email) {
    const str = String(email || '').trim();
    const parts = str.split('@');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return '';
    }
    return parts[0].charAt(0) + '***@' + parts[1];
  },

  /**
   * Masks a secret token for safe status display (shows only last 4 chars).
   */
  maskToken: function (token) {
    const str = String(token || '').trim();
    if (!str) {
      return '';
    }
    if (str.length <= 4) {
      return '••••';
    }
    return '••••' + str.slice(-4);
  },

  /**
   * Validates that a user-provided URL uses http:// or https:// only
   * (blocks javascript:, data:, file:, etc.).
   */
  isSafeHttpUrl: function (url) {
    const str = String(url || '').trim();
    if (!str) {
      return true;
    }
    return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(str);
  },
};
