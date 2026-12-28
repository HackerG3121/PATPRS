/**
 * PATPRS 2.0 — Module 7: Learning Tracker Service
 *
 * Tracks courses, books, tutorials, documentation, videos, and certifications
 * with unit completion rollups and optional skill links.
 */

const LearningService = {
  TYPES: ['course', 'book', 'article', 'video', 'tutorial', 'documentation', 'certification'],
  STATUSES: ['queued', 'in_progress', 'completed', 'paused'],

  formatRecord: function (row) {
    const total = Math.max(1, Number(row.total_units) || 1);
    const done = Math.max(0, Math.min(total, Number(row.completed_units) || 0));
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      resource_type: String(row.resource_type || 'course'),
      provider: String(row.provider || ''),
      url: String(row.url || ''),
      category_id: String(row.category_id || ''),
      skill_id: String(row.skill_id || ''),
      status: String(row.status || 'queued'),
      total_units: total,
      completed_units: done,
      progress_pct: Math.round((done / total) * 100),
      hours_spent: Math.max(0, Number(row.hours_spent) || 0),
      rating: row.rating === '' || row.rating === null || row.rating === undefined ? null : Number(row.rating),
      notes: String(row.notes || ''),
      started_at: String(row.started_at || ''),
      completed_at: String(row.completed_at || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const opts = payload || {};
    const statusFilter = opts.status && opts.status !== 'all' ? String(opts.status) : '';
    const search = String(opts.search || '').trim().toLowerCase();

    const rows = Repository.listAll(Constants.TABLES.LEARNING_ITEMS);
    const items = [];
    let totalHours = 0;
    let inProgress = 0;
    let completed = 0;

    for (let i = 0; i < rows.length; i++) {
      const item = this.formatRecord(rows[i]);
      if (item.is_archived && opts.include_archived !== true) continue;
      if (!item.is_archived) {
        totalHours += item.hours_spent;
        if (item.status === 'in_progress') inProgress++;
        if (item.status === 'completed') completed++;
      }
      if (statusFilter && item.status !== statusFilter) continue;
      if (search && (item.title + ' ' + item.provider + ' ' + item.resource_type + ' ' + item.notes).toLowerCase().indexOf(search) === -1) {
        continue;
      }
      items.push(item);
    }

    items.sort(function (a, b) {
      const rank = { in_progress: 0, queued: 1, paused: 2, completed: 3 };
      const ra = rank[a.status] !== undefined ? rank[a.status] : 9;
      const rb = rank[b.status] !== undefined ? rank[b.status] : 9;
      if (ra !== rb) return ra - rb;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return {
      items: items,
      total: items.length,
      summary: {
        in_progress: inProgress,
        completed: completed,
        total_hours: Math.round(totalHours * 10) / 10,
      },
    };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Title', 180);
    const resourceType = Validator.requireEnum(payload.resource_type || 'course', this.TYPES, 'resource type');
    const total = Validator.requireNumber(payload.total_units !== undefined && payload.total_units !== '' ? payload.total_units : 10, 'Total units', 1, 10000, false);
    const done = Validator.requireNumber(payload.completed_units !== undefined && payload.completed_units !== '' ? payload.completed_units : 0, 'Completed units', 0, total, false);
    const pct = Math.round((done / total) * 100);
    const status = done >= total ? 'completed' : Validator.requireEnum(payload.status || (done > 0 ? 'in_progress' : 'queued'), this.STATUSES, 'status');
    const hours = payload.hours_spent !== undefined && payload.hours_spent !== ''
      ? Validator.requireNumber(payload.hours_spent, 'Hours spent', 0, 10000, true)
      : 0;
    const rating = payload.rating !== undefined && payload.rating !== '' && payload.rating !== null
      ? Validator.requireNumber(payload.rating, 'Rating', 1, 5, false)
      : '';

    const now = Validator.nowIsoIst();
    const today = Validator.todayDateIst();
    const record = Repository.insert(Constants.TABLES.LEARNING_ITEMS, {
      title: title,
      resource_type: resourceType,
      provider: Validator.optionalString(payload.provider, 'Provider', 100),
      url: Validator.validateUrl(payload.url, 'Resource URL'),
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      skill_id: Validator.optionalString(payload.skill_id, 'Skill ID', 80),
      status: status,
      total_units: total,
      completed_units: done,
      progress_pct: pct,
      hours_spent: hours,
      rating: rating,
      notes: Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM),
      started_at: status === 'in_progress' || status === 'completed' ? today : '',
      completed_at: status === 'completed' ? today : '',
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('learningService', 'create', 'Added learning item "' + title + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Learning item ID', 80);
    const existing = Repository.findById(Constants.TABLES.LEARNING_ITEMS, id);
    if (!existing) throw AppErrors.notFound('Learning item not found.');

    const total = payload.total_units !== undefined && payload.total_units !== ''
      ? Validator.requireNumber(payload.total_units, 'Total units', 1, 10000, false)
      : Math.max(1, Number(existing.total_units) || 1);
    const doneRaw = payload.completed_units !== undefined && payload.completed_units !== ''
      ? Validator.requireNumber(payload.completed_units, 'Completed units', 0, 10000, false)
      : Number(existing.completed_units) || 0;
    const done = Math.min(total, doneRaw);
    const pct = Math.round((done / total) * 100);

    let status = payload.status !== undefined
      ? Validator.requireEnum(payload.status, this.STATUSES, 'status')
      : existing.status;
    if (done >= total) status = 'completed';
    else if (status === 'queued' && done > 0) status = 'in_progress';

    const today = Validator.todayDateIst();
    const updated = Repository.updateById(Constants.TABLES.LEARNING_ITEMS, id, {
      title: payload.title !== undefined ? Validator.requireString(payload.title, 'Title', 180) : existing.title,
      resource_type: payload.resource_type !== undefined ? Validator.requireEnum(payload.resource_type, this.TYPES, 'resource type') : existing.resource_type,
      provider: payload.provider !== undefined ? Validator.optionalString(payload.provider, 'Provider', 100) : existing.provider,
      url: payload.url !== undefined ? Validator.validateUrl(payload.url, 'Resource URL') : existing.url,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      skill_id: payload.skill_id !== undefined ? Validator.optionalString(payload.skill_id, 'Skill ID', 80) : existing.skill_id,
      status: status,
      total_units: total,
      completed_units: done,
      progress_pct: pct,
      hours_spent: payload.hours_spent !== undefined && payload.hours_spent !== '' ? Validator.requireNumber(payload.hours_spent, 'Hours spent', 0, 10000, true) : existing.hours_spent,
      rating: payload.rating !== undefined ? (payload.rating === '' || payload.rating === null ? '' : Validator.requireNumber(payload.rating, 'Rating', 1, 5, false)) : existing.rating,
      notes: payload.notes !== undefined ? Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM) : existing.notes,
      started_at: existing.started_at || (status === 'in_progress' || status === 'completed' ? today : ''),
      completed_at: status === 'completed' ? (existing.completed_at || today) : '',
      updated_at: Validator.nowIsoIst(),
    });

    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Learning item ID', 80);
    const existing = Repository.findById(Constants.TABLES.LEARNING_ITEMS, id);
    if (!existing) throw AppErrors.notFound('Learning item not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.LEARNING_ITEMS, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
