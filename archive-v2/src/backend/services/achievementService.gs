/**
 * PATPRS 2.0 — Module 10: Achievement Timeline Service
 *
 * Records real milestones, project launches, completed goals, certifications,
 * streaks, and learning breakthroughs in chronological order.
 */

const AchievementService = {
  TYPES: ['milestone', 'project_launch', 'goal_hit', 'certification', 'streak', 'learning', 'custom'],

  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      description: String(row.description || ''),
      achievement_type: String(row.achievement_type || 'milestone'),
      achieved_at: String(row.achieved_at || ''),
      project_id: String(row.project_id || ''),
      goal_id: String(row.goal_id || ''),
      skill_id: String(row.skill_id || ''),
      evidence_url: String(row.evidence_url || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const opts = payload || {};
    const typeFilter = opts.achievement_type && opts.achievement_type !== 'all' ? String(opts.achievement_type) : '';

    const rows = Repository.listAll(Constants.TABLES.ACHIEVEMENTS);
    const items = [];
    for (let i = 0; i < rows.length; i++) {
      const a = this.formatRecord(rows[i]);
      if (a.is_archived && opts.include_archived !== true) continue;
      if (typeFilter && a.achievement_type !== typeFilter) continue;
      items.push(a);
    }

    items.sort(function (a, b) {
      return String(b.achieved_at || b.created_at).localeCompare(String(a.achieved_at || a.created_at));
    });

    return { items: items, total: items.length };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Achievement title', 180);
    const type = Validator.requireEnum(payload.achievement_type || 'milestone', this.TYPES, 'achievement type');
    const achievedAt = ProjectService.validateOptionalDate(payload.achieved_at, 'Achievement date') || Validator.todayDateIst();

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.ACHIEVEMENTS, {
      title: title,
      description: Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM),
      achievement_type: type,
      achieved_at: achievedAt,
      project_id: Validator.optionalString(payload.project_id, 'Project ID', 80),
      goal_id: Validator.optionalString(payload.goal_id, 'Goal ID', 80),
      skill_id: Validator.optionalString(payload.skill_id, 'Skill ID', 80),
      evidence_url: Validator.validateUrl(payload.evidence_url, 'Evidence URL'),
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('achievementService', 'create', 'Logged achievement "' + title + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Achievement ID', 80);
    const existing = Repository.findById(Constants.TABLES.ACHIEVEMENTS, id);
    if (!existing) throw AppErrors.notFound('Achievement not found.');

    const updated = Repository.updateById(Constants.TABLES.ACHIEVEMENTS, id, {
      title: payload.title !== undefined ? Validator.requireString(payload.title, 'Achievement title', 180) : existing.title,
      description: payload.description !== undefined ? Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM) : existing.description,
      achievement_type: payload.achievement_type !== undefined ? Validator.requireEnum(payload.achievement_type, this.TYPES, 'achievement type') : existing.achievement_type,
      achieved_at: payload.achieved_at !== undefined ? (ProjectService.validateOptionalDate(payload.achieved_at, 'Achievement date') || existing.achieved_at) : existing.achieved_at,
      evidence_url: payload.evidence_url !== undefined ? Validator.validateUrl(payload.evidence_url, 'Evidence URL') : existing.evidence_url,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Achievement ID', 80);
    const existing = Repository.findById(Constants.TABLES.ACHIEVEMENTS, id);
    if (!existing) throw AppErrors.notFound('Achievement not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.ACHIEVEMENTS, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
