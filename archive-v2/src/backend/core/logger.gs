/**
 * PATPRS 2.0 — Structured Operational & Error Logger
 *
 * Named `LoggerService` so it does not shadow GAS's built-in `Logger`.
 * Automatically redacts secrets and trims old log rows to stay compact.
 */

const LoggerService = {
  log: function (level, moduleName, actionName, message, context) {
    const safeLevel = Constants.ENUMS.LOG_LEVELS.indexOf(level) !== -1 ? level : 'INFO';
    const safeMessage = Security.redactText(String(message || '')).slice(0, 1000);
    const safeContext = context ? JSON.stringify(Security.redactObject(context)).slice(0, 2000) : '';

    // Always mirror to GAS execution log (Stackdriver)
    try {
      console.log('[' + safeLevel + '] ' + moduleName + '.' + actionName + ': ' + safeMessage);
    } catch (_err) {
      // Ignore if console unavailable
    }

    // Best-effort write into app_logs sheet (never crash the main request if logging fails)
    try {
      const sheet = Env.getSpreadsheet().getSheetByName(Constants.TABLES.APP_LOGS);
      if (!sheet) {
        return;
      }
      const nowIso = Validator.nowIsoIst();
      const row = [
        Repository.generateId(Constants.TABLES.APP_LOGS),
        safeLevel,
        Security.sanitizeForSheet(String(moduleName || 'system').slice(0, 80)),
        Security.sanitizeForSheet(String(actionName || '').slice(0, 80)),
        Security.sanitizeForSheet(safeMessage),
        Security.sanitizeForSheet(safeContext),
        nowIso,
      ];
      sheet.appendRow(row);

      // Keep app_logs tidy without risking user data in other tables
      const lastRow = sheet.getLastRow();
      const overflow = lastRow - 1 - Constants.MAX_APP_LOGS_RETENTION;
      if (overflow > 50) {
        sheet.deleteRows(2, overflow);
      }
    } catch (_err) {
      // Never cascade a logging failure into user operations
    }
  },

  info: function (moduleName, actionName, message, context) {
    this.log('INFO', moduleName, actionName, message, context);
  },

  warn: function (moduleName, actionName, message, context) {
    this.log('WARN', moduleName, actionName, message, context);
  },

  error: function (moduleName, actionName, message, context) {
    this.log('ERROR', moduleName, actionName, message, context);
  },
};
