/**
 * PATPRS 2.0 — Generic Google Sheets Repository (Batch CRUD + Locking)
 *
 * Mentor tip: Calling getRange().getValue() inside a loop is painfully slow in
 * Apps Script. This repository reads an entire tab in ONE call, maps rows to
 * clean JS objects, caches the result, and protects writes with LockService.
 */

const Repository = {
  generateId: function (tableName) {
    const prefix = Constants.ID_PREFIXES[tableName] || 'rec';
    const uuid = Utilities.getUuid().replace(/-/g, '');
    return prefix + '_' + uuid;
  },

  getPrimaryKey: function (tableName) {
    return Constants.PRIMARY_KEYS[tableName] || 'id';
  },

  getSchema: function (tableName) {
    const cols = Constants.SCHEMAS[tableName];
    if (!cols) {
      throw AppErrors.internal('Unknown database table: ' + tableName);
    }
    return cols;
  },

  getSheet: function (tableName) {
    const ss = Env.getSpreadsheet();
    const sheet = ss.getSheetByName(tableName);
    if (!sheet) {
      throw AppErrors.config(
        'Table "' + tableName + '" does not exist yet. Run bootstrapDatabase() first.'
      );
    }
    return sheet;
  },

  /**
   * Executes a write callback inside a short user lock so concurrent saves
   * never collide or overwrite the same row.
   */
  withLock: function (fn) {
    const lock = LockService.getUserLock();
    const acquired = lock.tryLock(Constants.LOCK_TIMEOUT_MS);
    if (!acquired) {
      throw AppErrors.lockTimeout();
    }
    try {
      return fn();
    } finally {
      try {
        lock.releaseLock();
      } catch (_err) {
        // Ignore release error
      }
    }
  },

  /**
   * Reads all rows from a table as an array of plain objects.
   * Cached automatically for fast repeated dashboard loads.
   */
  listAll: function (tableName, options) {
    const opts = options || {};
    const useCache = opts.useCache !== false;
    const cacheKey = 'tbl_' + tableName;

    if (useCache) {
      const cached = CacheStore.getJson(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const schema = this.getSchema(tableName);
    const sheet = this.getSheet(tableName);
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      if (useCache) {
        CacheStore.putJson(cacheKey, []);
      }
      return [];
    }

    const values = sheet.getRange(2, 1, lastRow - 1, schema.length).getValues();
    const pk = this.getPrimaryKey(tableName);
    const records = [];

    for (let r = 0; r < values.length; r++) {
      const row = values[r];
      const obj = {};
      for (let c = 0; c < schema.length; c++) {
        const colName = schema[c];
        const raw = row[c];
        if (raw instanceof Date) {
          obj[colName] = Validator.nowIsoIst(raw);
        } else if (typeof raw === 'string') {
          obj[colName] = Security.restoreFromSheet(raw);
        } else if (raw === null || raw === undefined) {
          obj[colName] = '';
        } else {
          obj[colName] = raw;
        }
      }
      // Skip completely blank trailing rows
      if (String(obj[pk] || '').trim() !== '') {
        records.push(obj);
      }
    }

    if (useCache) {
      CacheStore.putJson(cacheKey, records);
    }
    return records;
  },

  findById: function (tableName, id) {
    const pk = this.getPrimaryKey(tableName);
    const rows = this.listAll(tableName);
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][pk]) === String(id)) {
        return rows[i];
      }
    }
    return null;
  },

  objectToRow: function (tableName, record) {
    const schema = this.getSchema(tableName);
    return schema.map(function (col) {
      const val = record[col];
      return Security.sanitizeForSheet(val === undefined || val === null ? '' : val);
    });
  },

  /**
   * Inserts a new row safely under LockService and invalidates table cache.
   */
  insert: function (tableName, record) {
    return this.withLock(function () {
      const schema = Repository.getSchema(tableName);
      const pk = Repository.getPrimaryKey(tableName);
      const sheet = Repository.getSheet(tableName);

      const copy = Object.assign({}, record);
      if (!copy[pk]) {
        copy[pk] = Repository.generateId(tableName);
      }

      const row = Repository.objectToRow(tableName, copy);
      const targetRow = sheet.getLastRow() + 1;
      sheet.getRange(targetRow, 1, 1, schema.length).setValues([row]);

      CacheStore.remove('tbl_' + tableName);
      return copy;
    });
  },

  /**
   * Inserts multiple rows in a single batched setValues() call.
   */
  insertMany: function (tableName, records) {
    if (!records || records.length === 0) {
      return [];
    }
    return this.withLock(function () {
      const schema = Repository.getSchema(tableName);
      const pk = Repository.getPrimaryKey(tableName);
      const sheet = Repository.getSheet(tableName);

      const prepared = records.map(function (rec) {
        const copy = Object.assign({}, rec);
        if (!copy[pk]) {
          copy[pk] = Repository.generateId(tableName);
        }
        return copy;
      });
      const matrix = prepared.map(function (rec) {
        return Repository.objectToRow(tableName, rec);
      });

      const targetRow = sheet.getLastRow() + 1;
      sheet.getRange(targetRow, 1, matrix.length, schema.length).setValues(matrix);

      CacheStore.remove('tbl_' + tableName);
      return prepared;
    });
  },

  /**
   * Updates an existing row by primary key safely under LockService.
   */
  updateById: function (tableName, id, patch) {
    return this.withLock(function () {
      const schema = Repository.getSchema(tableName);
      const pk = Repository.getPrimaryKey(tableName);
      const sheet = Repository.getSheet(tableName);
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        throw AppErrors.notFound('Record not found in ' + tableName + ': ' + id);
      }

      const pkColIdx = schema.indexOf(pk) + 1;
      const pkValues = sheet.getRange(2, pkColIdx, lastRow - 1, 1).getValues();
      let foundRowNumber = -1;
      for (let i = 0; i < pkValues.length; i++) {
        if (String(Security.restoreFromSheet(pkValues[i][0])) === String(id)) {
          foundRowNumber = i + 2;
          break;
        }
      }
      if (foundRowNumber === -1) {
        throw AppErrors.notFound('Record not found in ' + tableName + ': ' + id);
      }

      const existingRaw = sheet.getRange(foundRowNumber, 1, 1, schema.length).getValues()[0];
      const merged = {};
      for (let c = 0; c < schema.length; c++) {
        const col = schema[c];
        const val = existingRaw[c];
        merged[col] = val instanceof Date ? Validator.nowIsoIst(val) : Security.restoreFromSheet(val);
      }
      Object.assign(merged, patch);
      merged[pk] = id; // Primary key is immutable

      const row = Repository.objectToRow(tableName, merged);
      sheet.getRange(foundRowNumber, 1, 1, schema.length).setValues([row]);

      CacheStore.remove('tbl_' + tableName);
      return merged;
    });
  },

  /**
   * Upsert helper used for key-value tables like `settings` and `integrations_meta`.
   */
  upsertById: function (tableName, id, record) {
    const existing = this.findById(tableName, id);
    if (existing) {
      return this.updateById(tableName, id, record);
    }
    const pk = this.getPrimaryKey(tableName);
    const toInsert = Object.assign({}, record);
    toInsert[pk] = id;
    return this.insert(tableName, toInsert);
  },

  /**
   * Returns lightweight row counts across every table (excluding header row).
   */
  getTableStats: function () {
    const ss = Env.getSpreadsheet();
    const names = Object.keys(Constants.SCHEMAS);
    const stats = [];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const sheet = ss.getSheetByName(name);
      stats.push({
        table: name,
        exists: Boolean(sheet),
        row_count: sheet ? Math.max(0, sheet.getLastRow() - 1) : 0,
        columns: Constants.SCHEMAS[name].length,
      });
    }
    return stats;
  },
};
