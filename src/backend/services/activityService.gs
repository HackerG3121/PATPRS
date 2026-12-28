/**
 * PATPRS 2.0 — Module 2: Activity Manager Service
 *
 * Manages manual, timer-generated, and (future) synced/agent activity logs.
 * Zero invented data: all totals and summaries derive strictly from real rows.
 */

const ActivityService = {
  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      description: String(row.description || ''),
      category_id: String(row.category_id || ''),
      project_id: String(row.project_id || ''),
      task_id: String(row.task_id || ''),
      goal_id: String(row.goal_id || ''),
      activity_type: String(row.activity_type || 'work'),
      start_time: String(row.start_time || ''),
      end_time: String(row.end_time || ''),
      duration_minutes: Math.max(0, Number(row.duration_minutes) || 0),
      productivity_rating: row.productivity_rating === '' || row.productivity_rating === null || row.productivity_rating === undefined
        ? null
        : Number(row.productivity_rating),
      focus_level: String(row.focus_level || ''),
      tags: String(row.tags || ''),
      source: String(row.source || 'manual'),
      external_id: String(row.external_id || ''),
      device_id: String(row.device_id || ''),
      meta_json: String(row.meta_json || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  computeDuration: function (startIso, endIso, explicitMinutes) {
    if (explicitMinutes !== undefined && explicitMinutes !== null && explicitMinutes !== '') {
      return Validator.requireNumber(explicitMinutes, 'Duration (minutes)', 0, 1440, false);
    }
    if (startIso && endIso) {
      const startMs = Date.parse(startIso);
      const endMs = Date.parse(endIso);
      if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
        return Math.round((endMs - startMs) / 60000);
      }
      if (!isNaN(startMs) && !isNaN(endMs) && endMs < startMs) {
        throw AppErrors.validation('End time cannot be earlier than start time.');
      }
    }
    return 0;
  },

  normalizeIsoInput: function (val, fallbackIso) {
    const raw = String(val || '').trim();
    if (!raw) return fallbackIso || '';
    // Accept HTML datetime-local ("YYYY-MM-DDTHH:mm") and attach IST offset
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
      return raw + ':00' + Constants.IST_OFFSET;
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) {
      return raw + Constants.IST_OFFSET;
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+\-]\d{2}:\d{2}$/.test(raw) || raw.endsWith('Z')) {
      return raw;
    }
    throw AppErrors.validation('Invalid timestamp format. Expected ISO date-time.');
  },

  sanitizeTags: function (rawTags) {
    if (!rawTags) return '';
    return String(rawTags)
      .split(',')
      .map(function (t) { return Validator.slugify(t); })
      .filter(Boolean)
      .slice(0, 12)
      .join(',');
  },

  list: function (payload) {
    const opts = payload || {};
    const includeArchived = opts.include_archived === true;
    const typeFilter = opts.activity_type && opts.activity_type !== 'all' ? String(opts.activity_type) : '';
    const categoryFilter = opts.category_id && opts.category_id !== 'all' ? String(opts.category_id) : '';
    const exactDate = /^\d{4}-\d{2}-\d{2}$/.test(String(opts.exact_date || '')) ? String(opts.exact_date) : '';
    const dateRange = opts.range || 'all'; // 'today' | '7d' | '30d' | 'all'
    const search = String(opts.search || '').trim().toLowerCase();

    const todayStr = Validator.todayDateIst();
    const todayStartMs = Date.parse(todayStr + 'T00:00:00' + Constants.IST_OFFSET);
    const cutoffMs = dateRange === 'today'
      ? todayStartMs
      : (dateRange === '7d'
        ? todayStartMs - 6 * 86400000
        : (dateRange === '30d' ? todayStartMs - 29 * 86400000 : null));

    const rows = Repository.listAll(Constants.TABLES.ACTIVITIES);
    const items = [];
    let totalMinutes = 0;
    let todayMinutes = 0;
    let deepMinutes = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const item = this.formatRecord(rows[i]);
      if (!includeArchived && item.is_archived) continue;

      if (!item.is_archived && item.start_time.slice(0, 10) === todayStr) {
        todayMinutes += item.duration_minutes;
      }

      if (typeFilter && item.activity_type !== typeFilter) continue;
      if (categoryFilter && item.category_id !== categoryFilter) continue;
      if (exactDate) {
        if (item.start_time.slice(0, 10) !== exactDate) continue;
      } else if (cutoffMs !== null) {
        const ms = Date.parse(item.start_time);
        if (isNaN(ms) || ms < cutoffMs) continue;
      }
      if (search) {
        const hay = (item.title + ' ' + item.description + ' ' + item.tags + ' ' + item.activity_type).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }

      items.push(item);
      if (!item.is_archived) {
        totalMinutes += item.duration_minutes;
        if (item.focus_level === 'deep') deepMinutes += item.duration_minutes;
        if (item.productivity_rating !== null && item.productivity_rating >= 1) {
          ratingSum += item.productivity_rating;
          ratingCount++;
        }
      }
    }

    // Newest start_time first
    items.sort(function (a, b) {
      return String(b.start_time || b.created_at).localeCompare(String(a.start_time || a.created_at));
    });

    return {
      items: items,
      total: items.length,
      summary: {
        total_minutes: totalMinutes,
        today_minutes: todayMinutes,
        deep_minutes: deepMinutes,
        avg_rating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
        active_count: items.filter(function (x) { return !x.is_archived; }).length,
      },
      activity_types: Constants.ENUMS.ACTIVITY_TYPES,
      focus_levels: Constants.ENUMS.FOCUS_LEVELS,
    };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Activity title', Constants.MAX_STRING_SHORT);
    const description = Validator.optionalString(payload.description, 'Notes', Constants.MAX_STRING_MEDIUM);
    const activityType = Validator.requireEnum(
      payload.activity_type || 'work',
      Constants.ENUMS.ACTIVITY_TYPES,
      'activity type'
    );
    const categoryId = Validator.optionalString(payload.category_id, 'Category ID', 80);
    const projectId = Validator.optionalString(payload.project_id, 'Project ID', 80);
    const taskId = Validator.optionalString(payload.task_id, 'Task ID', 80);
    const goalId = Validator.optionalString(payload.goal_id, 'Goal ID', 80);

    const now = Validator.nowIsoIst();
    const startTime = this.normalizeIsoInput(payload.start_time, now);
    const endTime = payload.end_time ? this.normalizeIsoInput(payload.end_time, '') : '';
    const durationMinutes = this.computeDuration(startTime, endTime, payload.duration_minutes);

    let rating = '';
    if (payload.productivity_rating !== undefined && payload.productivity_rating !== null && payload.productivity_rating !== '') {
      rating = Validator.requireNumber(payload.productivity_rating, 'Productivity rating', 1, 5, false);
    }

    const focusLevel = payload.focus_level
      ? Validator.requireEnum(payload.focus_level, Constants.ENUMS.FOCUS_LEVELS, 'focus level')
      : '';

    const source = payload.source
      ? Validator.requireEnum(payload.source, Constants.ENUMS.ACTIVITY_SOURCES, 'source')
      : 'manual';

    const record = Repository.insert(Constants.TABLES.ACTIVITIES, {
      title: title,
      description: description,
      category_id: categoryId,
      project_id: projectId,
      task_id: taskId,
      goal_id: goalId,
      activity_type: activityType,
      start_time: startTime,
      end_time: endTime,
      duration_minutes: durationMinutes,
      productivity_rating: rating,
      focus_level: focusLevel,
      tags: this.sanitizeTags(payload.tags),
      source: source,
      external_id: Validator.optionalString(payload.external_id, 'External ID', 160),
      device_id: Validator.optionalString(payload.device_id, 'Device ID', 80),
      meta_json: Validator.optionalString(payload.meta_json, 'Metadata JSON', 2000),
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    if (taskId && durationMinutes > 0 && typeof TaskService !== 'undefined') {
      TaskService.recalculateActualMinutes(taskId);
    }

    LoggerService.info('activityService', 'create', 'Logged activity "' + title + '" (' + durationMinutes + 'm).');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Activity ID', 80);
    const existing = Repository.findById(Constants.TABLES.ACTIVITIES, id);
    if (!existing) throw AppErrors.notFound('Activity not found.');

    const title = Validator.requireString(
      payload.title !== undefined ? payload.title : existing.title,
      'Activity title',
      Constants.MAX_STRING_SHORT
    );
    const description = Validator.optionalString(
      payload.description !== undefined ? payload.description : existing.description,
      'Notes',
      Constants.MAX_STRING_MEDIUM
    );
    const activityType = Validator.requireEnum(
      payload.activity_type !== undefined ? payload.activity_type : existing.activity_type,
      Constants.ENUMS.ACTIVITY_TYPES,
      'activity type'
    );
    const startTime = this.normalizeIsoInput(
      payload.start_time !== undefined ? payload.start_time : existing.start_time,
      existing.start_time
    );
    const endTimeRaw = payload.end_time !== undefined ? payload.end_time : existing.end_time;
    const endTime = endTimeRaw ? this.normalizeIsoInput(endTimeRaw, '') : '';
    const durationMinutes = this.computeDuration(
      startTime,
      endTime,
      payload.duration_minutes !== undefined ? payload.duration_minutes : existing.duration_minutes
    );

    let rating = existing.productivity_rating;
    if (payload.productivity_rating !== undefined) {
      rating = (payload.productivity_rating === null || payload.productivity_rating === '')
        ? ''
        : Validator.requireNumber(payload.productivity_rating, 'Productivity rating', 1, 5, false);
    }

    let focusLevel = existing.focus_level;
    if (payload.focus_level !== undefined) {
      focusLevel = payload.focus_level === ''
        ? ''
        : Validator.requireEnum(payload.focus_level, Constants.ENUMS.FOCUS_LEVELS, 'focus level');
    }

    const oldTaskId = String(existing.task_id || '');
    const newTaskId = payload.task_id !== undefined
      ? Validator.optionalString(payload.task_id, 'Task ID', 80)
      : oldTaskId;

    const updated = Repository.updateById(Constants.TABLES.ACTIVITIES, id, {
      title: title,
      description: description,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      project_id: payload.project_id !== undefined ? Validator.optionalString(payload.project_id, 'Project ID', 80) : existing.project_id,
      task_id: newTaskId,
      activity_type: activityType,
      start_time: startTime,
      end_time: endTime,
      duration_minutes: durationMinutes,
      productivity_rating: rating,
      focus_level: focusLevel,
      tags: payload.tags !== undefined ? this.sanitizeTags(payload.tags) : existing.tags,
      updated_at: Validator.nowIsoIst(),
    });

    if (typeof TaskService !== 'undefined') {
      if (oldTaskId) TaskService.recalculateActualMinutes(oldTaskId);
      if (newTaskId && newTaskId !== oldTaskId) TaskService.recalculateActualMinutes(newTaskId);
    }

    LoggerService.info('activityService', 'update', 'Updated activity "' + title + '".', { id: id });
    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Activity ID', 80);
    const existing = Repository.findById(Constants.TABLES.ACTIVITIES, id);
    if (!existing) throw AppErrors.notFound('Activity not found.');

    const isArchived = payload.is_archived !== undefined
      ? Validator.toBoolean(payload.is_archived)
      : !Validator.toBoolean(existing.is_archived);

    const updated = Repository.updateById(Constants.TABLES.ACTIVITIES, id, {
      is_archived: isArchived,
      updated_at: Validator.nowIsoIst(),
    });

    if (existing.task_id && typeof TaskService !== 'undefined') {
      TaskService.recalculateActualMinutes(existing.task_id);
    }

    LoggerService.info('activityService', 'toggleArchive', (isArchived ? 'Archived' : 'Restored') + ' activity.', { id: id });
    return this.formatRecord(updated);
  },
};
