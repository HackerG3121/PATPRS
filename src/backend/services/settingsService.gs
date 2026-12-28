/**
 * PATPRS 2.0 — Module 19: Settings, System Status & App Logs Service
 *
 * Strictly forbids storing secrets/API tokens in the `settings` sheet.
 * Exposes read-only automation policy status confirming only the Monday 8 AM
 * IST weekly report will ever be scheduled (activated in Phase 6).
 */

const SettingsService = {
  EDITABLE_KEYS: {
    display_name: function (val) {
      return Validator.requireString(val, 'Display name', 60);
    },
    timezone: function (val) {
      const tz = Validator.requireString(val, 'Timezone', 64);
      const allowed = ['Asia/Kolkata', 'UTC'];
      if (allowed.indexOf(tz) === -1) {
        throw AppErrors.validation('Timezone must be Asia/Kolkata (recommended) or UTC.');
      }
      return tz;
    },
    date_format: function (val) {
      return Validator.requireEnum(
        val,
        ['YYYY-MM-DD', 'DD-MM-YYYY', 'DD MMM YYYY'],
        'date format'
      );
    },
    daily_focus_target_mins: function (val) {
      return String(Validator.requireNumber(val, 'Daily focus target (mins)', 15, 960, false));
    },
    pomodoro_minutes: function (val) {
      return String(Validator.requireNumber(val, 'Pomodoro duration (mins)', 5, 120, false));
    },
    weekly_report_email: function (val) {
      return Validator.optionalEmail(val, 'Weekly report email');
    },
    weekly_report_enabled: function (val) {
      return Validator.toBoolean(val) ? 'true' : 'false';
    },
  },

  getAll: function () {
    const rows = Repository.listAll(Constants.TABLES.SETTINGS);
    const map = {};
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const key = String(r.key || '');
      let parsed = r.value;
      if (r.value_type === 'boolean') {
        parsed = Validator.toBoolean(r.value);
      } else if (r.value_type === 'number') {
        parsed = Number(r.value);
      }
      map[key] = {
        key: key,
        value: parsed,
        raw_value: String(r.value === undefined || r.value === null ? '' : r.value),
        value_type: String(r.value_type || 'string'),
        description: String(r.description || ''),
        editable: Boolean(this.EDITABLE_KEYS[key]),
        updated_at: String(r.updated_at || ''),
      };
    }

    return {
      settings: map,
      automation_policy: {
        only_allowed: 'Weekly Report — Every Monday, 8:00 AM (Asia/Kolkata)',
        phase_status: 'Trigger activation scheduled for Phase 6 (not installed yet).',
        daily_reports: 'DISABLED',
        monthly_reports: 'DISABLED',
        reminders: 'DISABLED',
        auto_sync: 'DISABLED',
      },
      env: Env.getEnvName(),
      app_version: Constants.APP_VERSION,
      schema_version: Constants.SCHEMA_VERSION,
    };
  },

  saveBatch: function (payload) {
    const updates = Validator.ensureObject(payload.updates);
    const keys = Object.keys(updates);
    if (keys.length === 0) {
      throw AppErrors.validation('No settings provided to update.');
    }

    const now = Validator.nowIsoIst();
    const updatedKeys = [];

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      // Block secret-like keys from ever landing in Sheets
      if (/(token|secret|password|pat|api[_-]?key)/i.test(key)) {
        throw AppErrors.forbidden(
          'Secrets and API tokens cannot be stored in Settings. They belong in UserProperties (Phase 7).'
        );
      }
      const validatorFn = this.EDITABLE_KEYS[key];
      if (!validatorFn) {
        throw AppErrors.validation('Setting "' + key + '" is read-only or unrecognized.');
      }

      const cleanVal = validatorFn(updates[key]);
      const existing = Repository.findById(Constants.TABLES.SETTINGS, key);
      if (!existing) {
        throw AppErrors.notFound('Setting key missing: ' + key + '. Run bootstrapDatabase().');
      }

      Repository.updateById(Constants.TABLES.SETTINGS, key, {
        value: cleanVal,
        updated_at: now,
      });
      updatedKeys.push(key);
    }

    LoggerService.info('settingsService', 'saveBatch', 'Updated settings: ' + updatedKeys.join(', '));
    return this.getAll();
  },

  getSystemStatus: function () {
    const configured = Boolean(Env.getSpreadsheetId());
    let tables = [];
    let dbError = '';

    if (configured) {
      try {
        tables = Repository.getTableStats();
      } catch (err) {
        dbError = Security.redactText(err && err.message ? err.message : String(err));
      }
    }

    return {
      app_name: Constants.APP_NAME,
      app_version: Constants.APP_VERSION,
      schema_version: Constants.SCHEMA_VERSION,
      env: Env.getEnvName(),
      timezone: Constants.TIMEZONE,
      spreadsheet_configured: configured,
      db_error: dbError,
      tables: tables,
      table_count: Object.keys(Constants.SCHEMAS).length,
      server_time_ist: Validator.nowIsoIst(),
      automation_policy: Constants.AUTOMATION_POLICY,
    };
  },

  listAppLogs: function (payload) {
    const opts = payload || {};
    const limit = Math.min(
      Math.max(1, Number(opts.limit) || Constants.MAX_APP_LOGS_DISPLAY),
      Constants.MAX_APP_LOGS_DISPLAY
    );
    const levelFilter = opts.level ? String(opts.level).toUpperCase().trim() : '';

    const rows = Repository.listAll(Constants.TABLES.APP_LOGS, { useCache: false });
    const filtered = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (levelFilter && levelFilter !== 'ALL' && String(r.level) !== levelFilter) {
        continue;
      }
      filtered.push({
        id: String(r.id || ''),
        level: String(r.level || 'INFO'),
        module: String(r.module || ''),
        action: String(r.action || ''),
        message: Security.redactText(String(r.message || '')),
        context_json: Security.redactText(String(r.context_json || '')),
        created_at: String(r.created_at || ''),
      });
      if (filtered.length >= limit) {
        break;
      }
    }

    return {
      items: filtered,
      total: filtered.length,
    };
  },
};
