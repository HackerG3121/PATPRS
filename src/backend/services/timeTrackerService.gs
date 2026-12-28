/**
 * PATPRS 2.0 — Module 3: Time Tracker Service (Server-Persisted Timer)
 *
 * Persists running/paused timer state in `time_sessions` so refreshing or
 * switching between phone and desktop never loses an active focus session.
 * Completing a session optionally auto-creates a linked Activity record.
 */

const TimeTrackerService = {
  MODES: ['stopwatch', 'pomodoro', 'manual'],

  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      mode: String(row.mode || 'stopwatch'),
      status: String(row.status || 'completed'),
      project_id: String(row.project_id || ''),
      task_id: String(row.task_id || ''),
      category_id: String(row.category_id || ''),
      activity_id: String(row.activity_id || ''),
      started_at: String(row.started_at || ''),
      ended_at: String(row.ended_at || ''),
      paused_seconds: Math.max(0, Number(row.paused_seconds) || 0),
      duration_minutes: Math.max(0, Number(row.duration_minutes) || 0),
      notes: String(row.notes || ''),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  /**
   * Computes real elapsed active seconds for a running or paused session.
   * Note: When paused, `updated_at` marks the moment it was paused.
   */
  computeElapsedSeconds: function (session, nowMs) {
    const startedMs = Date.parse(session.started_at);
    if (isNaN(startedMs)) return 0;
    const refMs = session.status === 'paused'
      ? (Date.parse(session.updated_at) || nowMs)
      : (session.ended_at ? (Date.parse(session.ended_at) || nowMs) : nowMs);
    const totalSec = Math.max(0, Math.floor((refMs - startedMs) / 1000));
    const pausedSec = Math.max(0, Number(session.paused_seconds) || 0);
    return Math.max(0, totalSec - pausedSec);
  },

  getState: function (payload) {
    const limit = Math.min(Math.max(5, Number((payload || {}).limit) || 25), 100);
    const rows = Repository.listAll(Constants.TABLES.TIME_SESSIONS);
    const nowMs = Date.now();
    const todayStr = Validator.todayDateIst();

    let active = null;
    const recent = [];
    let todayMinutes = 0;
    let completedCountToday = 0;

    for (let i = 0; i < rows.length; i++) {
      const s = this.formatRecord(rows[i]);
      if (s.status === 'running' || s.status === 'paused') {
        if (!active || s.updated_at > active.updated_at) {
          active = Object.assign({}, s, {
            elapsed_seconds: this.computeElapsedSeconds(s, nowMs),
          });
        }
      } else {
        if (s.status === 'completed' && s.started_at.slice(0, 10) === todayStr) {
          todayMinutes += s.duration_minutes;
          completedCountToday++;
        }
        recent.push(s);
      }
    }

    recent.sort(function (a, b) {
      return String(b.started_at || b.created_at).localeCompare(String(a.started_at || a.created_at));
    });

    // Pull user's saved Pomodoro duration from Settings if available
    const pomoSetting = Repository.findById(Constants.TABLES.SETTINGS, 'pomodoro_minutes');
    const defaultPomodoro = pomoSetting ? Math.max(5, Number(pomoSetting.value) || 25) : 25;

    return {
      active_session: active,
      recent_sessions: recent.slice(0, limit),
      today_minutes: todayMinutes,
      completed_today: completedCountToday,
      default_pomodoro_minutes: defaultPomodoro,
      server_now_iso: Validator.nowIsoIst(),
    };
  },

  findActive: function () {
    const rows = Repository.listAll(Constants.TABLES.TIME_SESSIONS, { useCache: false });
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].status === 'running' || rows[i].status === 'paused') {
        return this.formatRecord(rows[i]);
      }
    }
    return null;
  },

  start: function (payload) {
    const existingActive = this.findActive();
    if (existingActive) {
      throw AppErrors.conflict(
        'A timer session ("' + existingActive.title + '") is already active. Complete or discard it first.'
      );
    }

    const title = Validator.requireString(payload.title, 'Session title', Constants.MAX_STRING_SHORT);
    const mode = Validator.requireEnum(payload.mode || 'stopwatch', ['stopwatch', 'pomodoro'], 'timer mode');
    const categoryId = Validator.optionalString(payload.category_id, 'Category ID', 80);
    const projectId = Validator.optionalString(payload.project_id, 'Project ID', 80);
    const taskId = Validator.optionalString(payload.task_id, 'Task ID', 80);
    const notes = Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM);

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.TIME_SESSIONS, {
      title: title,
      mode: mode,
      status: 'running',
      project_id: projectId,
      task_id: taskId,
      category_id: categoryId,
      activity_id: '',
      started_at: now,
      ended_at: '',
      paused_seconds: 0,
      duration_minutes: 0,
      notes: notes,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('timeTracker', 'start', 'Started ' + mode + ' timer "' + title + '".');
    return Object.assign(this.formatRecord(record), { elapsed_seconds: 0 });
  },

  pause: function (payload) {
    const id = Validator.requireString(payload.id, 'Session ID', 80);
    const existing = Repository.findById(Constants.TABLES.TIME_SESSIONS, id);
    if (!existing) throw AppErrors.notFound('Timer session not found.');
    if (existing.status !== 'running') {
      throw AppErrors.conflict('Only a running timer can be paused.');
    }

    const now = Validator.nowIsoIst();
    const updated = Repository.updateById(Constants.TABLES.TIME_SESSIONS, id, {
      status: 'paused',
      updated_at: now,
    });

    const formatted = this.formatRecord(updated);
    return Object.assign(formatted, {
      elapsed_seconds: this.computeElapsedSeconds(formatted, Date.parse(now)),
    });
  },

  resume: function (payload) {
    const id = Validator.requireString(payload.id, 'Session ID', 80);
    const existing = Repository.findById(Constants.TABLES.TIME_SESSIONS, id);
    if (!existing) throw AppErrors.notFound('Timer session not found.');
    if (existing.status !== 'paused') {
      throw AppErrors.conflict('Only a paused timer can be resumed.');
    }

    const nowMs = Date.now();
    const pausedAtMs = Date.parse(existing.updated_at) || nowMs;
    const extraPaused = Math.max(0, Math.floor((nowMs - pausedAtMs) / 1000));
    const totalPaused = Math.max(0, Number(existing.paused_seconds) || 0) + extraPaused;
    const now = Validator.nowIsoIst(new Date(nowMs));

    const updated = Repository.updateById(Constants.TABLES.TIME_SESSIONS, id, {
      status: 'running',
      paused_seconds: totalPaused,
      updated_at: now,
    });

    const formatted = this.formatRecord(updated);
    return Object.assign(formatted, {
      elapsed_seconds: this.computeElapsedSeconds(formatted, nowMs),
    });
  },

  complete: function (payload) {
    const id = Validator.requireString(payload.id, 'Session ID', 80);
    const existing = Repository.findById(Constants.TABLES.TIME_SESSIONS, id);
    if (!existing) throw AppErrors.notFound('Timer session not found.');
    if (existing.status !== 'running' && existing.status !== 'paused') {
      throw AppErrors.conflict('This session is already closed.');
    }

    const nowMs = Date.now();
    const now = Validator.nowIsoIst(new Date(nowMs));
    let pausedSec = Math.max(0, Number(existing.paused_seconds) || 0);
    if (existing.status === 'paused') {
      const pausedAtMs = Date.parse(existing.updated_at) || nowMs;
      pausedSec += Math.max(0, Math.floor((nowMs - pausedAtMs) / 1000));
    }

    const elapsedSec = this.computeElapsedSeconds(
      Object.assign({}, existing, { status: 'running', paused_seconds: pausedSec, ended_at: now }),
      nowMs
    );
    const computedMins = Math.max(1, Math.round(elapsedSec / 60));
    const notes = Validator.optionalString(
      payload.notes !== undefined ? payload.notes : existing.notes,
      'Session notes',
      Constants.MAX_STRING_MEDIUM
    );
    const logActivity = payload.log_activity !== false;
    let linkedActivity = null;

    if (logActivity) {
      linkedActivity = ActivityService.create({
        title: existing.title,
        description: notes,
        category_id: existing.category_id,
        project_id: existing.project_id,
        task_id: existing.task_id,
        activity_type: payload.activity_type || 'coding',
        focus_level: payload.focus_level || 'deep',
        start_time: existing.started_at,
        end_time: now,
        duration_minutes: computedMins,
        source: 'timer',
      });
    }

    const updated = Repository.updateById(Constants.TABLES.TIME_SESSIONS, id, {
      status: 'completed',
      ended_at: now,
      paused_seconds: pausedSec,
      duration_minutes: computedMins,
      notes: notes,
      activity_id: linkedActivity ? linkedActivity.id : '',
      updated_at: now,
    });

    LoggerService.info('timeTracker', 'complete', 'Completed timer "' + existing.title + '" (' + computedMins + 'm).');
    return {
      session: this.formatRecord(updated),
      activity: linkedActivity,
    };
  },

  discard: function (payload) {
    const id = Validator.requireString(payload.id, 'Session ID', 80);
    const existing = Repository.findById(Constants.TABLES.TIME_SESSIONS, id);
    if (!existing) throw AppErrors.notFound('Timer session not found.');
    if (existing.status !== 'running' && existing.status !== 'paused') {
      throw AppErrors.conflict('Only an active timer can be discarded.');
    }

    const now = Validator.nowIsoIst();
    const updated = Repository.updateById(Constants.TABLES.TIME_SESSIONS, id, {
      status: 'discarded',
      ended_at: now,
      updated_at: now,
    });

    LoggerService.info('timeTracker', 'discard', 'Discarded active timer "' + existing.title + '".');
    return this.formatRecord(updated);
  },

  logManual: function (payload) {
    const title = Validator.requireString(payload.title, 'Session title', Constants.MAX_STRING_SHORT);
    const duration = Validator.requireNumber(payload.duration_minutes, 'Duration (minutes)', 1, 1440, false);
    const categoryId = Validator.optionalString(payload.category_id, 'Category ID', 80);
    const projectId = Validator.optionalString(payload.project_id, 'Project ID', 80);
    const taskId = Validator.optionalString(payload.task_id, 'Task ID', 80);
    const notes = Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM);
    const now = Validator.nowIsoIst();
    const startedAt = ActivityService.normalizeIsoInput(payload.started_at, now);

    const logActivity = payload.log_activity !== false;
    let linkedActivity = null;
    if (logActivity) {
      linkedActivity = ActivityService.create({
        title: title,
        description: notes,
        category_id: categoryId,
        project_id: projectId,
        task_id: taskId,
        activity_type: payload.activity_type || 'work',
        start_time: startedAt,
        duration_minutes: duration,
        source: 'timer',
      });
    }

    const record = Repository.insert(Constants.TABLES.TIME_SESSIONS, {
      title: title,
      mode: 'manual',
      status: 'completed',
      project_id: projectId,
      task_id: taskId,
      category_id: categoryId,
      activity_id: linkedActivity ? linkedActivity.id : '',
      started_at: startedAt,
      ended_at: now,
      paused_seconds: 0,
      duration_minutes: duration,
      notes: notes,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('timeTracker', 'logManual', 'Logged manual session "' + title + '" (' + duration + 'm).');
    return { session: this.formatRecord(record), activity: linkedActivity };
  },
};
