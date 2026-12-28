/**
 * PATPRS 2.0 — Environment & Property Keys
 *
 * Uses PropertiesService for environment-level IDs so you can maintain
 * separate DEV and PROD spreadsheets without changing any source code.
 * Secrets (like GITHUB_PAT in Phase 7) use getUserProperties() strictly.
 */

const Env = {
  PROP_KEYS: {
    SPREADSHEET_ID: 'PATPRS_SPREADSHEET_ID',
    BACKUP_FOLDER_ID: 'PATPRS_BACKUP_FOLDER_ID',
    ENV_NAME: 'PATPRS_ENV_NAME', // 'DEV' or 'PROD'
    GITHUB_PAT: 'GITHUB_PAT', // UserProperties only (Phase 7)
  },

  /**
   * Returns the configured spreadsheet ID from Script Properties,
   * or falls back to the active container-bound spreadsheet (if bound).
   */
  getSpreadsheetId: function () {
    const props = PropertiesService.getScriptProperties();
    const configured = props.getProperty(this.PROP_KEYS.SPREADSHEET_ID);
    if (configured && configured.trim()) {
      return configured.trim();
    }
    try {
      const active = SpreadsheetApp.getActiveSpreadsheet();
      if (active) {
        return active.getId();
      }
    } catch (_err) {
      // Standalone script without active spreadsheet — handled below.
    }
    return '';
  },

  /**
   * Opens and returns the PATPRS 2.0 database Spreadsheet object.
   * Throws a clear CONFIG_ERROR if no spreadsheet is bound or configured yet.
   */
  getSpreadsheet: function () {
    const id = this.getSpreadsheetId();
    if (!id) {
      throw AppErrors.config(
        'Database spreadsheet is not configured yet. Either bind this script to a Google Sheet ' +
        'or set Script Property PATPRS_SPREADSHEET_ID before running bootstrapDatabase().'
      );
    }
    try {
      return SpreadsheetApp.openById(id);
    } catch (err) {
      throw AppErrors.config('Could not open configured spreadsheet ID. Check access permissions.', {
        cause: err && err.message ? err.message : String(err),
      });
    }
  },

  /**
   * Returns current environment label ('DEV' by default until explicitly marked 'PROD').
   */
  getEnvName: function () {
    const raw = PropertiesService.getScriptProperties().getProperty(this.PROP_KEYS.ENV_NAME);
    return raw === 'PROD' ? 'PROD' : 'DEV';
  },

  /**
   * Convenience helper to bind a standalone script to a spreadsheet ID.
   * Run manually from the Apps Script editor after approval.
   */
  setSpreadsheetId: function (spreadsheetId) {
    const cleaned = String(spreadsheetId || '').trim();
    if (!cleaned || !/^[a-zA-Z0-9\-_]{20,}$/.test(cleaned)) {
      throw AppErrors.validation('Invalid Google Spreadsheet ID format.');
    }
    PropertiesService.getScriptProperties().setProperty(this.PROP_KEYS.SPREADSHEET_ID, cleaned);
    return { configured: true, env: this.getEnvName() };
  },
};
