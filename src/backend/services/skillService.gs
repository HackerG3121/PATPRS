/**
 * PATPRS 2.0 — Module 8: Skill Development Tracker Service
 *
 * Manages skill matrix, current vs target levels (0–100), auto-assigned
 * proficiency bands, cumulative practice hours, and quick practice logging.
 */

const SkillService = {
  computeBand: function (level) {
    const n = Number(level) || 0;
    if (n >= 85) return 'expert';
    if (n >= 65) return 'advanced';
    if (n >= 40) return 'intermediate';
    if (n >= 20) return 'beginner';
    return 'novice';
  },

  formatRecord: function (row) {
    const current = Math.max(0, Math.min(100, Number(row.current_level) || 0));
    const target = Math.max(current, Math.min(100, Number(row.target_level) || current));
    return {
      id: String(row.id || ''),
      name: String(row.name || ''),
      category_id: String(row.category_id || ''),
      current_level: current,
      target_level: target,
      gap: Math.max(0, target - current),
      proficiency_band: this.computeBand(current),
      hours_practiced: Math.round(Math.max(0, Number(row.hours_practiced) || 0) * 10) / 10,
      last_practiced_at: String(row.last_practiced_at || ''),
      notes: String(row.notes || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const opts = payload || {};
    const rows = Repository.listAll(Constants.TABLES.SKILLS);
    const items = [];
    let totalHours = 0;
    let levelSum = 0;

    for (let i = 0; i < rows.length; i++) {
      const s = this.formatRecord(rows[i]);
      if (s.is_archived && opts.include_archived !== true) continue;
      if (!s.is_archived) {
        totalHours += s.hours_practiced;
        levelSum += s.current_level;
      }
      items.push(s);
    }

    items.sort(function (a, b) {
      if (b.current_level !== a.current_level) return b.current_level - a.current_level;
      return a.name.localeCompare(b.name);
    });

    return {
      items: items,
      total: items.length,
      summary: {
        active_skills: items.filter(function (x) { return !x.is_archived; }).length,
        total_hours: Math.round(totalHours * 10) / 10,
        avg_level: items.length > 0 ? Math.round(levelSum / items.length) : 0,
      },
    };
  },

  create: function (payload) {
    const name = Validator.requireString(payload.name, 'Skill name', 80);
    const current = Validator.requireNumber(payload.current_level !== undefined && payload.current_level !== '' ? payload.current_level : 20, 'Current level', 0, 100, false);
    const target = Validator.requireNumber(payload.target_level !== undefined && payload.target_level !== '' ? payload.target_level : Math.max(current, 80), 'Target level', 0, 100, false);
    const hours = payload.hours_practiced !== undefined && payload.hours_practiced !== ''
      ? Validator.requireNumber(payload.hours_practiced, 'Hours practiced', 0, 50000, true)
      : 0;

    const existing = Repository.listAll(Constants.TABLES.SKILLS);
    for (let i = 0; i < existing.length; i++) {
      if (!Validator.toBoolean(existing[i].is_archived) && String(existing[i].name).toLowerCase() === name.toLowerCase()) {
        throw AppErrors.conflict('Skill "' + name + '" already exists.');
      }
    }

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.SKILLS, {
      name: name,
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      current_level: current,
      target_level: Math.max(current, target),
      proficiency_band: this.computeBand(current),
      hours_practiced: hours,
      last_practiced_at: hours > 0 ? now : '',
      notes: Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM),
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('skillService', 'create', 'Added skill "' + name + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Skill ID', 80);
    const existing = Repository.findById(Constants.TABLES.SKILLS, id);
    if (!existing) throw AppErrors.notFound('Skill not found.');

    const current = payload.current_level !== undefined && payload.current_level !== ''
      ? Validator.requireNumber(payload.current_level, 'Current level', 0, 100, false)
      : Number(existing.current_level) || 0;
    const target = payload.target_level !== undefined && payload.target_level !== ''
      ? Validator.requireNumber(payload.target_level, 'Target level', 0, 100, false)
      : Number(existing.target_level) || current;

    const updated = Repository.updateById(Constants.TABLES.SKILLS, id, {
      name: payload.name !== undefined ? Validator.requireString(payload.name, 'Skill name', 80) : existing.name,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      current_level: current,
      target_level: Math.max(current, target),
      proficiency_band: this.computeBand(current),
      hours_practiced: payload.hours_practiced !== undefined && payload.hours_practiced !== '' ? Validator.requireNumber(payload.hours_practiced, 'Hours practiced', 0, 50000, true) : existing.hours_practiced,
      notes: payload.notes !== undefined ? Validator.optionalString(payload.notes, 'Notes', Constants.MAX_STRING_MEDIUM) : existing.notes,
      updated_at: Validator.nowIsoIst(),
    });

    return this.formatRecord(updated);
  },

  logPractice: function (payload) {
    const id = Validator.requireString(payload.id, 'Skill ID', 80);
    const existing = Repository.findById(Constants.TABLES.SKILLS, id);
    if (!existing) throw AppErrors.notFound('Skill not found.');

    const addHours = Validator.requireNumber(payload.hours !== undefined ? payload.hours : 1, 'Practice hours', 0.1, 24, true);
    const nextHours = Math.round(((Number(existing.hours_practiced) || 0) + addHours) * 10) / 10;
    const now = Validator.nowIsoIst();

    const updated = Repository.updateById(Constants.TABLES.SKILLS, id, {
      hours_practiced: nextHours,
      last_practiced_at: now,
      updated_at: now,
    });

    LoggerService.info('skillService', 'logPractice', 'Logged +' + addHours + 'h on "' + existing.name + '".');
    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Skill ID', 80);
    const existing = Repository.findById(Constants.TABLES.SKILLS, id);
    if (!existing) throw AppErrors.notFound('Skill not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.SKILLS, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
