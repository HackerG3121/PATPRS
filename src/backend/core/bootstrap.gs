/**
 * PATPRS 2.0 — Idempotent Database Bootstrapper & Non-Destructive Migrator
 *
 * Safe to run repeatedly:
 * - Creates any missing sheet tabs out of the 16 schema tables.
 * - Appends any newly added schema columns at the right (never deletes columns).
 * - Formats ID and ISO timestamp columns as Plain Text ('@') to protect dates.
 * - Seeds structural defaults ONLY when those tables are empty (never overwrites user edits
 *   and never inserts fake activity data!).
 */

function bootstrapDatabase() {
  return Bootstrap.run();
}

const Bootstrap = {
  run: function () {
    const startMs = Date.now();
    const ss = Env.getSpreadsheet();
    const createdTabs = [];
    const updatedHeaders = [];
    const seeded = {};

    const tableNames = Object.keys(Constants.SCHEMAS);
    for (let i = 0; i < tableNames.length; i++) {
      const tableName = tableNames[i];
      const expectedCols = Constants.SCHEMAS[tableName];
      let sheet = ss.getSheetByName(tableName);

      if (!sheet) {
        sheet = ss.insertSheet(tableName);
        this.writeHeaderRow(sheet, expectedCols);
        this.applyColumnFormats(sheet, expectedCols);
        createdTabs.push(tableName);
      } else {
        const added = this.ensureColumnsNonDestructive(sheet, expectedCols);
        if (added.length > 0) {
          updatedHeaders.push({ table: tableName, added: added });
          this.applyColumnFormats(sheet, expectedCols);
        }
      }
      CacheStore.remove('tbl_' + tableName);
    }

    // Seed structural defaults ONLY when tables are empty (zero fake activity rows!)
    seeded.categories = this.seedDefaultCategories();
    seeded.settings = this.seedDefaultSettings();
    seeded.integrations_meta = this.seedDefaultIntegrations();

    // Update schema_version non-destructively
    const existingVer = Repository.findById(Constants.TABLES.SETTINGS, 'schema_version');
    if (existingVer) {
      Repository.updateById(Constants.TABLES.SETTINGS, 'schema_version', {
        value: String(Constants.SCHEMA_VERSION),
        updated_at: Validator.nowIsoIst(),
      });
    }

    const result = {
      schema_version: Constants.SCHEMA_VERSION,
      env: Env.getEnvName(),
      total_tables: tableNames.length,
      created_tabs: createdTabs,
      updated_headers: updatedHeaders,
      seeded: seeded,
      duration_ms: Date.now() - startMs,
      timestamp: Validator.nowIsoIst(),
    };

    LoggerService.info(
      'bootstrap',
      'run',
      'Database verified. Created tabs: ' + createdTabs.length +
      ', seeded categories: ' + seeded.categories +
      ', seeded settings: ' + seeded.settings,
      { created_tabs: createdTabs, env: result.env }
    );

    return result;
  },

  writeHeaderRow: function (sheet, cols) {
    const headerRange = sheet.getRange(1, 1, 1, cols.length);
    headerRange.setValues([cols]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#10161f');
    headerRange.setFontColor('#22d3ee');
    sheet.setFrozenRows(1);
    if (sheet.getMaxColumns() > cols.length && sheet.getLastRow() <= 1) {
      // Trim unnecessary empty columns gently to stay light
      sheet.deleteColumns(cols.length + 1, sheet.getMaxColumns() - cols.length);
    }
  },

  /**
   * Checks Row 1 and appends any missing schema columns on the right
   * without touching or deleting existing user columns/data.
   */
  ensureColumnsNonDestructive: function (sheet, expectedCols) {
    const lastCol = sheet.getLastColumn();
    if (lastCol === 0) {
      this.writeHeaderRow(sheet, expectedCols);
      return expectedCols.slice();
    }
    const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
      return String(h || '').trim();
    });
    const missing = expectedCols.filter(function (col) {
      return existingHeaders.indexOf(col) === -1;
    });
    if (missing.length > 0) {
      const startCol = lastCol + 1;
      const range = sheet.getRange(1, startCol, 1, missing.length);
      range.setValues([missing]);
      range.setFontWeight('bold');
      range.setBackground('#10161f');
      range.setFontColor('#22d3ee');
    }
    sheet.setFrozenRows(1);
    return missing;
  },

  /**
   * Marks ID and ISO-8601 timestamp columns as Plain Text ('@')
   * so Sheets never silently reformats dates across locales.
   */
  applyColumnFormats: function (sheet, cols) {
    const maxRows = Math.max(2, sheet.getMaxRows());
    const a1List = [];
    for (let i = 0; i < cols.length; i++) {
      if (Constants.TEXT_COLUMNS.indexOf(cols[i]) !== -1) {
        const colLetter = this.columnToLetter(i + 1);
        a1List.push(colLetter + '2:' + colLetter + maxRows);
      }
    }
    if (a1List.length > 0) {
      if (typeof sheet.getRangeList === 'function') {
        sheet.getRangeList(a1List).setNumberFormat('@');
      } else {
        for (let j = 0; j < cols.length; j++) {
          if (Constants.TEXT_COLUMNS.indexOf(cols[j]) !== -1) {
            sheet.getRange(2, j + 1, maxRows - 1, 1).setNumberFormat('@');
          }
        }
      }
    }
  },

  columnToLetter: function (col) {
    let temp = col;
    let letter = '';
    while (temp > 0) {
      const rem = (temp - 1) % 26;
      letter = String.fromCharCode(rem + 65) + letter;
      temp = Math.floor((temp - rem - 1) / 26);
    }
    return letter;
  },

  seedDefaultCategories: function () {
    const existing = Repository.listAll(Constants.TABLES.CATEGORIES, { useCache: false });
    if (existing.length > 0) {
      return 0; // Preserve user's categories untouched
    }
    const now = Validator.nowIsoIst();
    const rows = Constants.DEFAULT_CATEGORIES.map(function (cat) {
      return {
        id: Repository.generateId(Constants.TABLES.CATEGORIES),
        name: cat.name,
        slug: cat.slug,
        scope: cat.scope,
        color_hex: cat.color_hex,
        icon: cat.icon,
        description: cat.description,
        is_default: true,
        is_active: true,
        created_at: now,
        updated_at: now,
      };
    });
    Repository.insertMany(Constants.TABLES.CATEGORIES, rows);
    return rows.length;
  },

  seedDefaultSettings: function () {
    const existing = Repository.listAll(Constants.TABLES.SETTINGS, { useCache: false });
    const existingKeys = {};
    for (let i = 0; i < existing.length; i++) {
      existingKeys[existing[i].key] = true;
    }
    const now = Validator.nowIsoIst();
    const toInsert = [];
    for (let j = 0; j < Constants.DEFAULT_SETTINGS.length; j++) {
      const def = Constants.DEFAULT_SETTINGS[j];
      if (!existingKeys[def.key]) {
        toInsert.push({
          key: def.key,
          value: def.value,
          value_type: def.value_type,
          description: def.description,
          updated_at: now,
        });
      }
    }
    if (toInsert.length > 0) {
      Repository.insertMany(Constants.TABLES.SETTINGS, toInsert);
    }
    return toInsert.length;
  },

  seedDefaultIntegrations: function () {
    const existing = Repository.listAll(Constants.TABLES.INTEGRATIONS_META, { useCache: false });
    const existingProviders = {};
    for (let i = 0; i < existing.length; i++) {
      existingProviders[existing[i].provider] = true;
    }
    const now = Validator.nowIsoIst();
    const toInsert = [];
    for (let j = 0; j < Constants.DEFAULT_INTEGRATIONS.length; j++) {
      const def = Constants.DEFAULT_INTEGRATIONS[j];
      if (!existingProviders[def.provider]) {
        toInsert.push(Object.assign({}, def, { updated_at: now }));
      }
    }
    if (toInsert.length > 0) {
      Repository.insertMany(Constants.TABLES.INTEGRATIONS_META, toInsert);
    }
    return toInsert.length;
  },
};
