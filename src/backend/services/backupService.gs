/**
 * PATPRS 2.0 — Modules 15 & 16: Backup, Restore, Data Import & Export Service
 *
 * Security & Safety Rules:
 * - Uses minimal `drive.file` scope (ONLY accesses files created by PATPRS 2.0).
 * - Never includes secrets/API tokens (they live outside Sheets in UserProperties).
 * - Restore ALWAYS supports dry-run diff preview and takes a pre-restore safety snapshot.
 * - CSV/JSON exports neutralize spreadsheet formula injection (`= + - @`).
 * - Imports validate every row and report row-level errors without corrupting valid rows.
 */

const BackupService = {
  IMPORTABLE_TABLES: [
    'activities', 'time_sessions', 'tasks', 'projects', 'goals',
    'goal_checkins', 'learning_items', 'skills', 'knowledge_notes',
    'achievements', 'categories',
  ],

  BACKUP_FOLDER_NAME: 'PATPRS 2.0 Backups',

  /**
   * Builds a clean full-workbook JSON snapshot across all 16 tables (zero secrets).
   */
  buildSnapshot: function () {
    const tableNames = Object.keys(Constants.SCHEMAS);
    const tables = {};
    const counts = {};
    let totalRows = 0;

    for (let i = 0; i < tableNames.length; i++) {
      const name = tableNames[i];
      const rows = Repository.listAll(name, { useCache: false });
      tables[name] = rows;
      counts[name] = rows.length;
      totalRows += rows.length;
    }

    return {
      app: Constants.APP_NAME,
      schema_version: Constants.SCHEMA_VERSION,
      env: Env.getEnvName(),
      exported_at: Validator.nowIsoIst(),
      total_rows: totalRows,
      counts: counts,
      tables: tables,
    };
  },

  /**
   * Gets or creates the app-owned backup folder using `drive.file` scope.
   */
  getOrCreateBackupFolder: function () {
    const props = PropertiesService.getScriptProperties();
    const existingId = props.getProperty(Env.PROP_KEYS.BACKUP_FOLDER_ID);
    if (existingId) {
      try {
        return DriveApp.getFolderById(existingId);
      } catch (_err) {
        // Folder deleted or inaccessible — recreate below
      }
    }
    const folder = DriveApp.createFolder(this.BACKUP_FOLDER_NAME);
    props.setProperty(Env.PROP_KEYS.BACKUP_FOLDER_ID, folder.getId());
    return folder;
  },

  createBackup: function () {
    const startMs = Date.now();
    const snapshot = this.buildSnapshot();
    const json = JSON.stringify(snapshot, null, 2);
    const fileName = 'patprs_backup_' + Validator.todayDateIst() + '_' + Date.now() + '.json';

    let savedToDrive = false;
    let fileInfo = null;

    if (typeof DriveApp !== 'undefined') {
      const folder = this.getOrCreateBackupFolder();
      const file = folder.createFile(fileName, json, MimeType.PLAIN_TEXT);
      savedToDrive = true;
      fileInfo = { id: file.getId(), name: file.getName(), created_at: snapshot.exported_at, size_bytes: json.length };
    }

    GoogleSyncService.recordSyncLog(
      'backup',
      'success',
      { fetched: snapshot.total_rows, created: 1, updated: 0, skipped: 0 },
      startMs,
      savedToDrive
        ? 'Saved Drive backup ' + fileName + ' (' + snapshot.total_rows + ' rows).'
        : 'Generated downloadable JSON backup (' + snapshot.total_rows + ' rows).',
      ''
    );

    return {
      saved_to_drive: savedToDrive,
      file_name: fileName,
      file: fileInfo,
      total_rows: snapshot.total_rows,
      counts: snapshot.counts,
      snapshot_json: json,
    };
  },

  listDriveBackups: function () {
    if (typeof DriveApp === 'undefined') {
      return { runtime_available: false, items: [] };
    }
    const folderId = PropertiesService.getScriptProperties().getProperty(Env.PROP_KEYS.BACKUP_FOLDER_ID);
    if (!folderId) return { runtime_available: true, items: [] };

    try {
      const folder = DriveApp.getFolderById(folderId);
      const files = folder.getFiles();
      const items = [];
      while (files.hasNext()) {
        const f = files.next();
        items.push({
          id: f.getId(),
          name: f.getName(),
          size_bytes: f.getSize(),
          created_at: Validator.nowIsoIst(f.getDateCreated()),
        });
      }
      items.sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
      return { runtime_available: true, items: items.slice(0, 30) };
    } catch (_err) {
      return { runtime_available: true, items: [] };
    }
  },

  /**
   * Computes a safe dry-run diff comparing current DB counts vs a backup snapshot.
   */
  previewRestore: function (payload) {
    const raw = Validator.requireString(payload.snapshot_json, 'Backup JSON', 5000000);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (_err) {
      throw AppErrors.validation('Backup file is not valid JSON.');
    }
    if (!parsed || typeof parsed.tables !== 'object' || Array.isArray(parsed.tables)) {
      throw AppErrors.validation('Invalid PATPRS backup structure: missing `tables` object.');
    }

    const diff = [];
    const schemaNames = Object.keys(Constants.SCHEMAS);
    for (let i = 0; i < schemaNames.length; i++) {
      const name = schemaNames[i];
      const currentRows = Repository.listAll(name, { useCache: false }).length;
      const incoming = Array.isArray(parsed.tables[name]) ? parsed.tables[name].length : 0;
      diff.push({
        table: name,
        current_rows: currentRows,
        backup_rows: incoming,
        delta: incoming - currentRows,
      });
    }

    return {
      schema_version: parsed.schema_version || 1,
      exported_at: parsed.exported_at || 'unknown',
      total_backup_rows: parsed.total_rows || 0,
      diff: diff,
    };
  },

  /**
   * Restores a validated backup snapshot safely:
   * 1) Creates an automatic pre-restore safety backup first.
   * 2) Replaces table rows under LockService and clears all caches.
   */
  executeRestore: function (payload) {
    if (payload.confirm !== true) {
      throw AppErrors.validation('Confirmation is required before restoring a backup.');
    }
    const startMs = Date.now();
    const raw = Validator.requireString(payload.snapshot_json, 'Backup JSON', 5000000);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (_err) {
      throw AppErrors.validation('Backup file is not valid JSON.');
    }
    if (!parsed || typeof parsed.tables !== 'object') {
      throw AppErrors.validation('Invalid PATPRS backup structure.');
    }

    // Step 1: Mandatory pre-restore safety backup
    const safetyBackup = this.createBackup();

    // Step 2: Restore each known table cleanly under lock
    let restoredTotal = 0;
    const schemaNames = Object.keys(Constants.SCHEMAS);
    Repository.withLock(function () {
      for (let i = 0; i < schemaNames.length; i++) {
        const tableName = schemaNames[i];
        const rows = parsed.tables[tableName];
        if (!Array.isArray(rows)) continue;

        const sheet = Repository.getSheet(tableName);
        const schema = Repository.getSchema(tableName);
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          sheet.getRange(2, 1, lastRow - 1, Math.max(schema.length, sheet.getLastColumn())).clearContent();
        }
        if (rows.length > 0) {
          const matrix = rows.map(function (obj) {
            return Repository.objectToRow(tableName, obj || {});
          });
          sheet.getRange(2, 1, matrix.length, schema.length).setValues(matrix);
          restoredTotal += matrix.length;
        }
        CacheStore.remove('tbl_' + tableName);
      }
    });

    GoogleSyncService.recordSyncLog(
      'restore',
      'success',
      { fetched: restoredTotal, created: restoredTotal, updated: 0, skipped: 0 },
      startMs,
      'Restored ' + restoredTotal + ' rows (pre-restore safety backup created).',
      ''
    );

    return {
      restored_rows: restoredTotal,
      safety_backup_file: safetyBackup.file_name,
      safety_saved_to_drive: safetyBackup.saved_to_drive,
    };
  },

  /**
   * Neutralizes CSV formula injection and quotes fields per RFC 4180.
   */
  escapeCsvCell: function (value) {
    const safe = Security.sanitizeForSheet(value);
    const str = String(safe === null || safe === undefined ? '' : safe);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  },

  exportTable: function (payload) {
    const startMs = Date.now();
    const tableName = Validator.requireString(payload.table, 'Table name', 40);
    const format = Validator.requireEnum(payload.format || 'json', ['json', 'csv'], 'export format');

    if (tableName === 'ALL') {
      const snap = this.buildSnapshot();
      const content = JSON.stringify(snap, null, 2);
      GoogleSyncService.recordSyncLog('export', 'success', { fetched: snap.total_rows }, startMs, 'Exported full workbook JSON.', '');
      return { file_name: 'patprs_full_export_' + Validator.todayDateIst() + '.json', mime: 'application/json', content: content, row_count: snap.total_rows };
    }

    if (!Constants.SCHEMAS[tableName]) {
      throw AppErrors.validation('Unknown table: ' + tableName);
    }

    const schema = Constants.SCHEMAS[tableName];
    const rows = Repository.listAll(tableName, { useCache: false });
    let content;
    let mime;

    if (format === 'json') {
      content = JSON.stringify({ table: tableName, exported_at: Validator.nowIsoIst(), rows: rows }, null, 2);
      mime = 'application/json';
    } else {
      const lines = [schema.map(this.escapeCsvCell.bind(this)).join(',')];
      for (let r = 0; r < rows.length; r++) {
        lines.push(schema.map(function (col) {
          return BackupService.escapeCsvCell(rows[r][col]);
        }).join(','));
      }
      content = lines.join('\n');
      mime = 'text/csv;charset=utf-8';
    }

    GoogleSyncService.recordSyncLog('export', 'success', { fetched: rows.length }, startMs, 'Exported ' + tableName + ' (' + format.toUpperCase() + ').', '');
    return {
      file_name: 'patprs_' + tableName + '_' + Validator.todayDateIst() + '.' + format,
      mime: mime,
      content: content,
      row_count: rows.length,
    };
  },

  /**
   * Parses RFC-4180-style CSV text into an array of row objects keyed by header row.
   */
  parseCsv: function (text) {
    const rows = [];
    let current = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') { field += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { field += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === ',') { current.push(field); field = ''; }
        else if (ch === '\r' && next === '\n') { current.push(field); rows.push(current); current = []; field = ''; i++; }
        else if (ch === '\n' || ch === '\r') { current.push(field); rows.push(current); current = []; field = ''; }
        else { field += ch; }
      }
    }
    if (field.length > 0 || current.length > 0) {
      current.push(field);
      rows.push(current);
    }
    if (rows.length < 2) return [];

    const headers = rows[0].map(function (h) { return String(h || '').trim(); });
    const out = [];
    for (let r = 1; r < rows.length; r++) {
      if (rows[r].length === 1 && !String(rows[r][0]).trim()) continue;
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        if (headers[c]) obj[headers[c]] = rows[r][c] !== undefined ? rows[r][c] : '';
      }
      out.push(obj);
    }
    return out;
  },

  /**
   * Validated single-table import supporting JSON or CSV with row-level error reporting.
   */
  importTable: function (payload) {
    const startMs = Date.now();
    const tableName = Validator.requireEnum(payload.table, this.IMPORTABLE_TABLES, 'import table');
    const format = Validator.requireEnum(payload.format || 'json', ['json', 'csv'], 'import format');
    const onDuplicate = Validator.requireEnum(payload.on_duplicate || 'skip', ['skip', 'update'], 'duplicate mode');
    const content = Validator.requireString(payload.content, 'Import content', 2000000);

    let incomingRows = [];
    if (format === 'json') {
      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch (_err) {
        throw AppErrors.validation('Import data is not valid JSON.');
      }
      incomingRows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.rows) ? parsed.rows : []);
    } else {
      incomingRows = this.parseCsv(content);
    }

    if (!incomingRows || incomingRows.length === 0) {
      throw AppErrors.validation('No data rows found to import.');
    }

    const schema = Repository.getSchema(tableName);
    const pk = Repository.getPrimaryKey(tableName);
    const existingRows = Repository.listAll(tableName, { useCache: false });
    const existingById = {};
    for (let e = 0; e < existingRows.length; e++) {
      existingById[String(existingRows[e][pk])] = existingRows[e];
    }

    const created = [];
    let updated = 0;
    let skipped = 0;
    const errors = [];
    const now = Validator.nowIsoIst();

    for (let i = 0; i < incomingRows.length; i++) {
      const rowNum = i + 1;
      const raw = incomingRows[i];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        errors.push({ row: rowNum, message: 'Row is not a valid object.' });
        continue;
      }

      // Filter strictly to known schema columns (drops unexpected injected keys)
      const clean = {};
      for (let c = 0; c < schema.length; c++) {
        const col = schema[c];
        if (raw[col] !== undefined) clean[col] = raw[col];
      }

      // Require minimum meaningful label field per table
      const labelField = tableName === 'projects' || tableName === 'skills' || tableName === 'categories' ? 'name' : (tableName === 'goal_checkins' ? 'goal_id' : 'title');
      if (!String(clean[labelField] || '').trim()) {
        errors.push({ row: rowNum, message: 'Missing required field "' + labelField + '".' });
        continue;
      }

      const rowId = String(clean[pk] || '').trim();
      if (rowId && existingById[rowId]) {
        if (onDuplicate === 'skip') {
          skipped++;
          continue;
        }
        clean.updated_at = now;
        Repository.updateById(tableName, rowId, clean);
        updated++;
      } else {
        clean[pk] = rowId || Repository.generateId(tableName);
        if (schema.indexOf('created_at') !== -1 && !clean.created_at) clean.created_at = now;
        if (schema.indexOf('updated_at') !== -1) clean.updated_at = now;
        if (schema.indexOf('is_archived') !== -1 && clean.is_archived === undefined) clean.is_archived = false;
        created.push(clean);
      }
    }

    if (created.length > 0) {
      Repository.insertMany(tableName, created);
    }

    const summary = 'Imported ' + tableName + ': ' + created.length + ' created, ' + updated + ' updated, ' + skipped + ' skipped, ' + errors.length + ' error(s).';
    GoogleSyncService.recordSyncLog(
      'import',
      errors.length > 0 && created.length === 0 ? 'failed' : (errors.length > 0 ? 'partial' : 'success'),
      { fetched: incomingRows.length, created: created.length, updated: updated, skipped: skipped },
      startMs,
      summary,
      errors.length > 0 ? JSON.stringify(errors.slice(0, 10)) : ''
    );

    return {
      table: tableName,
      fetched: incomingRows.length,
      created: created.length,
      updated: updated,
      skipped: skipped,
      errors: errors,
      summary: summary,
    };
  },

  getOverview: function () {
    const syncLogs = Repository.listAll(Constants.TABLES.SYNC_LOGS, { useCache: false })
      .filter(function (l) {
        return l.operation === 'backup' || l.operation === 'restore' || l.operation === 'import' || l.operation === 'export';
      });
    syncLogs.sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });

    return {
      importable_tables: this.IMPORTABLE_TABLES,
      drive_backups: this.listDriveBackups(),
      table_stats: Repository.getTableStats(),
      history: syncLogs.slice(0, 20),
    };
  },
};
