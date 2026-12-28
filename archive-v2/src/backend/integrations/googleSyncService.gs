/**
 * PATPRS 2.0 — Module 13: On-Demand Read-Only Google Account Integration
 *
 * Syncs ONLY when the user clicks "Sync Now" (zero background triggers!).
 * Uses strictly read-only scopes:
 *   - https://www.googleapis.com/auth/calendar.readonly
 *   - https://www.googleapis.com/auth/tasks.readonly
 * Deduplicates idempotently via `external_id`.
 */

const GoogleSyncService = {
  getMeta: function (provider) {
    const existing = Repository.findById(Constants.TABLES.INTEGRATIONS_META, provider);
    if (existing) return existing;
    return {
      provider: provider,
      is_enabled: false,
      account_label: '',
      scopes_summary: 'read-only',
      sync_config_json: '{}',
      last_sync_at: '',
      last_status: 'never',
      updated_at: Validator.nowIsoIst(),
    };
  },

  recordSyncLog: function (operation, status, stats, startMs, summary, errorDetails) {
    return Repository.insert(Constants.TABLES.SYNC_LOGS, {
      operation: operation,
      status: status,
      records_fetched: stats.fetched || 0,
      records_created: stats.created || 0,
      records_updated: stats.updated || 0,
      records_skipped: stats.skipped || 0,
      duration_ms: Math.max(0, Date.now() - startMs),
      summary: Security.redactText(summary || ''),
      error_details: Security.redactText(errorDetails || ''),
      created_at: Validator.nowIsoIst(),
    });
  },

  /**
   * Builds a fast lookup map of existing external_id -> record in a table.
   */
  indexByExternalId: function (tableName) {
    const rows = Repository.listAll(tableName, { useCache: false });
    const map = {};
    for (let i = 0; i < rows.length; i++) {
      const ext = String(rows[i].external_id || '').trim();
      if (ext) map[ext] = rows[i];
    }
    return map;
  },

  /**
   * Pure event-import helper (easy to unit test locally without Google APIs).
   * Inserts only events whose `external_id` does not already exist.
   */
  ingestCalendarEvents: function (events) {
    const existingMap = this.indexByExternalId(Constants.TABLES.ACTIVITIES);
    const stats = { fetched: events.length, created: 0, updated: 0, skipped: 0 };

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const extId = String(ev.external_id || '').trim();
      if (!extId || existingMap[extId]) {
        stats.skipped++;
        continue;
      }
      const startIso = ActivityService.normalizeIsoInput(ev.start_time, Validator.nowIsoIst());
      const endIso = ev.end_time ? ActivityService.normalizeIsoInput(ev.end_time, '') : '';
      const duration = ActivityService.computeDuration(startIso, endIso, ev.duration_minutes);

      ActivityService.create({
        title: Validator.requireString(ev.title || 'Calendar Event', 'Event title', 200),
        description: Validator.optionalString(ev.description || '', 'Description', 2000),
        activity_type: 'meeting',
        start_time: startIso,
        end_time: endIso,
        duration_minutes: Math.max(0, duration),
        source: 'google_calendar',
        external_id: extId,
        meta_json: ev.meta_json || '{}',
      });
      existingMap[extId] = true;
      stats.created++;
    }
    return stats;
  },

  syncCalendar: function (payload) {
    const opts = payload || {};
    const lookbackDays = Validator.requireNumber(opts.lookback_days || 7, 'Lookback days', 1, 90, false);
    const startMs = Date.now();
    const now = new Date();
    const since = new Date(now.getTime() - lookbackDays * 86400000);

    try {
      if (typeof CalendarApp === 'undefined') {
        const note = 'Local preview mode: Calendar sync runs inside Google Apps Script with calendar.readonly scope.';
        const log = this.recordSyncLog('google_calendar_sync', 'partial', { fetched: 0, created: 0, updated: 0, skipped: 0 }, startMs, note, '');
        return { runtime_available: false, status: 'preview', stats: { fetched: 0, created: 0, updated: 0, skipped: 0 }, note: note, log: log };
      }

      const cal = CalendarApp.getDefaultCalendar();
      const rawEvents = cal.getEvents(since, now);
      const mapped = [];

      for (let i = 0; i < rawEvents.length; i++) {
        const ev = rawEvents[i];
        if (ev.isAllDayEvent()) continue; // Skip all-day banners to avoid distorting focus totals
        mapped.push({
          external_id: 'gcal:' + cal.getId() + ':' + ev.getId(),
          title: ev.getTitle() || 'Calendar Event',
          description: ev.getDescription() || '',
          start_time: Validator.nowIsoIst(ev.getStartTime()),
          end_time: Validator.nowIsoIst(ev.getEndTime()),
          meta_json: JSON.stringify({ calendar: cal.getName() }),
        });
      }

      const stats = this.ingestCalendarEvents(mapped);
      const nowIso = Validator.nowIsoIst();
      Repository.upsertById(Constants.TABLES.INTEGRATIONS_META, 'google_calendar', {
        is_enabled: true,
        account_label: Security.maskEmail(cal.getId()),
        scopes_summary: 'calendar.readonly (on-demand)',
        sync_config_json: JSON.stringify({ lookback_days: lookbackDays }),
        last_sync_at: nowIso,
        last_status: 'success',
        updated_at: nowIso,
      });
      const summary = 'Synced ' + stats.created + ' new event(s), skipped ' + stats.skipped + ' duplicate(s).';
      const log = this.recordSyncLog('google_calendar_sync', 'success', stats, startMs, summary, '');
      return { runtime_available: true, status: 'success', stats: stats, summary: summary, log: log };
    } catch (err) {
      const msg = Security.redactText(err && err.message ? err.message : String(err));
      this.recordSyncLog('google_calendar_sync', 'failed', {}, startMs, 'Calendar sync failed', msg);
      throw AppErrors.internal('Google Calendar sync failed: ' + msg);
    }
  },

  /**
   * Pure task-import helper (idempotent on `external_id`).
   */
  ingestTasks: function (items) {
    const existingMap = this.indexByExternalId(Constants.TABLES.TASKS);
    const stats = { fetched: items.length, created: 0, updated: 0, skipped: 0 };

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const extId = String(item.external_id || '').trim();
      if (!extId || existingMap[extId]) {
        stats.skipped++;
        continue;
      }
      const now = Validator.nowIsoIst();
      Repository.insert(Constants.TABLES.TASKS, {
        title: Validator.requireString(item.title || 'Google Task', 'Task title', 200),
        description: Validator.optionalString(item.description || '', 'Description', 2000),
        status: item.completed ? 'done' : 'todo',
        priority: 'medium',
        project_id: '',
        goal_id: '',
        category_id: '',
        due_date: item.due_date || '',
        estimated_minutes: 0,
        actual_minutes: 0,
        completed_at: item.completed ? now : '',
        tags: 'google-tasks',
        source: 'google_tasks',
        external_id: extId,
        is_archived: false,
        created_at: now,
        updated_at: now,
      });
      existingMap[extId] = true;
      stats.created++;
    }
    return stats;
  },

  syncTasks: function () {
    const startMs = Date.now();
    try {
      if (typeof Tasks === 'undefined' || !Tasks.Tasklists) {
        const note = 'Enable the Google Tasks Advanced Service (read-only) in Apps Script to sync Google Tasks.';
        const log = this.recordSyncLog('google_tasks_sync', 'partial', {}, startMs, note, '');
        return { runtime_available: false, status: 'preview', stats: { fetched: 0, created: 0, updated: 0, skipped: 0 }, note: note, log: log };
      }

      const lists = Tasks.Tasklists.list().items || [];
      const mapped = [];
      for (let l = 0; l < lists.length; l++) {
        const list = lists[l];
        const res = Tasks.Tasks.list(list.id, { showCompleted: true, maxResults: 100 });
        const tasks = res.items || [];
        for (let t = 0; t < tasks.length; t++) {
          const tk = tasks[t];
          if (!tk.title) continue;
          mapped.push({
            external_id: 'gtask:' + list.id + ':' + tk.id,
            title: tk.title,
            description: tk.notes || '',
            completed: tk.status === 'completed',
            due_date: tk.due ? String(tk.due).slice(0, 10) : '',
          });
        }
      }

      const stats = this.ingestTasks(mapped);
      const nowIso = Validator.nowIsoIst();
      Repository.upsertById(Constants.TABLES.INTEGRATIONS_META, 'google_tasks', {
        is_enabled: true,
        account_label: 'Google Tasks',
        scopes_summary: 'tasks.readonly (on-demand)',
        sync_config_json: '{}',
        last_sync_at: nowIso,
        last_status: 'success',
        updated_at: nowIso,
      });
      const summary = 'Synced ' + stats.created + ' task(s), skipped ' + stats.skipped + ' duplicate(s).';
      const log = this.recordSyncLog('google_tasks_sync', 'success', stats, startMs, summary, '');
      return { runtime_available: true, status: 'success', stats: stats, summary: summary, log: log };
    } catch (err) {
      const msg = Security.redactText(err && err.message ? err.message : String(err));
      this.recordSyncLog('google_tasks_sync', 'failed', {}, startMs, 'Google Tasks sync failed', msg);
      throw AppErrors.internal('Google Tasks sync failed: ' + msg);
    }
  },
};
