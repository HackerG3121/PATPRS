/**
 * PATPRS 2.0 — Module 6: Goal Manager & Check-Ins Service
 *
 * Tracks measurable goals across horizons and stores historical snapshots
 * in `goal_checkins` with auto-calculated deltas.
 */

const GoalService = {
  STATUSES: ['active', 'on_track', 'at_risk', 'completed', 'paused', 'cancelled'],

  formatRecord: function (row) {
    const target = Math.max(0.01, Number(row.target_value) || 1);
    const current = Math.max(0, Number(row.current_value) || 0);
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      description: String(row.description || ''),
      horizon: String(row.horizon || 'monthly'),
      category_id: String(row.category_id || ''),
      metric_unit: String(row.metric_unit || 'units'),
      target_value: target,
      current_value: current,
      progress_pct: Math.min(100, Math.round((current / target) * 100)),
      start_date: String(row.start_date || ''),
      target_date: String(row.target_date || ''),
      status: String(row.status || 'active'),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const opts = payload || {};
    const includeArchived = opts.include_archived === true;
    const horizonFilter = opts.horizon && opts.horizon !== 'all' ? String(opts.horizon) : '';

    const rows = Repository.listAll(Constants.TABLES.GOALS);
    const checkins = Repository.listAll(Constants.TABLES.GOAL_CHECKINS);

    const lastCheckinMap = {};
    const checkinCounts = {};
    for (let c = 0; c < checkins.length; c++) {
      const ch = checkins[c];
      checkinCounts[ch.goal_id] = (checkinCounts[ch.goal_id] || 0) + 1;
      if (!lastCheckinMap[ch.goal_id] || String(ch.recorded_at) > String(lastCheckinMap[ch.goal_id])) {
        lastCheckinMap[ch.goal_id] = String(ch.recorded_at);
      }
    }

    const items = [];
    const counts = { total: 0, active: 0, at_risk: 0, completed: 0 };

    for (let i = 0; i < rows.length; i++) {
      const g = this.formatRecord(rows[i]);
      if (!g.is_archived) {
        counts.total++;
        if (g.status === 'completed') counts.completed++;
        else if (g.status === 'at_risk') counts.at_risk++;
        else if (g.status === 'active' || g.status === 'on_track') counts.active++;
      }
      if (!includeArchived && g.is_archived) continue;
      if (horizonFilter && g.horizon !== horizonFilter) continue;

      items.push(Object.assign(g, {
        checkin_count: checkinCounts[g.id] || 0,
        last_checkin_at: lastCheckinMap[g.id] || '',
      }));
    }

    items.sort(function (a, b) {
      if ((a.status === 'completed') !== (b.status === 'completed')) return a.status === 'completed' ? 1 : -1;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return { items: items, total: items.length, counts: counts };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Goal title', 160);
    const horizon = Validator.requireEnum(payload.horizon || 'monthly', Constants.ENUMS.GOAL_HORIZONS, 'horizon');
    const target = Validator.requireNumber(payload.target_value, 'Target value', 0.01, 1000000, true);
    const current = payload.current_value !== undefined && payload.current_value !== ''
      ? Validator.requireNumber(payload.current_value, 'Current value', 0, 1000000, true)
      : 0;
    const status = current >= target
      ? 'completed'
      : Validator.requireEnum(payload.status || 'active', this.STATUSES, 'goal status');

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.GOALS, {
      title: title,
      description: Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM),
      horizon: horizon,
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      metric_unit: Validator.requireString(payload.metric_unit || 'hours', 'Unit', 30),
      target_value: target,
      current_value: current,
      start_date: ProjectService.validateOptionalDate(payload.start_date, 'Start date') || Validator.todayDateIst(),
      target_date: ProjectService.validateOptionalDate(payload.target_date, 'Target date'),
      status: status,
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('goalService', 'create', 'Created goal "' + title + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Goal ID', 80);
    const existing = Repository.findById(Constants.TABLES.GOALS, id);
    if (!existing) throw AppErrors.notFound('Goal not found.');

    const title = Validator.requireString(payload.title !== undefined ? payload.title : existing.title, 'Goal title', 160);
    const horizon = Validator.requireEnum(payload.horizon !== undefined ? payload.horizon : existing.horizon, Constants.ENUMS.GOAL_HORIZONS, 'horizon');
    const target = payload.target_value !== undefined && payload.target_value !== ''
      ? Validator.requireNumber(payload.target_value, 'Target value', 0.01, 1000000, true)
      : Number(existing.target_value) || 1;
    const current = payload.current_value !== undefined && payload.current_value !== ''
      ? Validator.requireNumber(payload.current_value, 'Current value', 0, 1000000, true)
      : Number(existing.current_value) || 0;
    const status = Validator.requireEnum(payload.status !== undefined ? payload.status : existing.status, this.STATUSES, 'goal status');

    const updated = Repository.updateById(Constants.TABLES.GOALS, id, {
      title: title,
      description: payload.description !== undefined ? Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM) : existing.description,
      horizon: horizon,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      metric_unit: payload.metric_unit !== undefined ? Validator.requireString(payload.metric_unit, 'Unit', 30) : existing.metric_unit,
      target_value: target,
      current_value: current,
      target_date: payload.target_date !== undefined ? ProjectService.validateOptionalDate(payload.target_date, 'Target date') : existing.target_date,
      status: status,
      updated_at: Validator.nowIsoIst(),
    });

    return this.formatRecord(updated);
  },

  checkIn: function (payload) {
    const goalId = Validator.requireString(payload.goal_id, 'Goal ID', 80);
    const goal = Repository.findById(Constants.TABLES.GOALS, goalId);
    if (!goal) throw AppErrors.notFound('Goal not found.');

    const prevValue = Math.max(0, Number(goal.current_value) || 0);
    const recordedValue = Validator.requireNumber(payload.recorded_value, 'Progress value', 0, 1000000, true);
    const delta = Math.round((recordedValue - prevValue) * 100) / 100;
    const note = Validator.optionalString(payload.note, 'Check-in note', 500);
    const now = Validator.nowIsoIst();

    const checkin = Repository.insert(Constants.TABLES.GOAL_CHECKINS, {
      goal_id: goalId,
      recorded_value: recordedValue,
      delta_value: delta,
      note: note,
      recorded_at: now,
    });

    const targetVal = Math.max(0.01, Number(goal.target_value) || 1);
    const nextStatus = recordedValue >= targetVal ? 'completed' : (goal.status === 'completed' ? 'active' : goal.status);

    const updatedGoal = Repository.updateById(Constants.TABLES.GOALS, goalId, {
      current_value: recordedValue,
      status: nextStatus,
      updated_at: now,
    });

    LoggerService.info('goalService', 'checkIn', 'Check-in recorded for "' + goal.title + '" (' + recordedValue + ').');
    return {
      goal: this.formatRecord(updatedGoal),
      checkin: checkin,
    };
  },

  listCheckIns: function (payload) {
    const goalId = Validator.requireString(payload.goal_id, 'Goal ID', 80);
    const rows = Repository.listAll(Constants.TABLES.GOAL_CHECKINS);
    const items = rows.filter(function (r) {
      return String(r.goal_id) === String(goalId);
    });
    items.sort(function (a, b) {
      return String(b.recorded_at).localeCompare(String(a.recorded_at));
    });
    return { items: items };
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Goal ID', 80);
    const existing = Repository.findById(Constants.TABLES.GOALS, id);
    if (!existing) throw AppErrors.notFound('Goal not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.GOALS, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
