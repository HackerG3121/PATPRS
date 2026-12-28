/**
 * PATPRS 2.0 — Module 9: Personal Knowledge Base Service
 *
 * Stores notes, code snippets, cheatsheets, troubleshooting guides, and
 * technical decisions with pinning, tags, and safe reference URLs.
 */

const KnowledgeService = {
  TYPES: ['note', 'snippet', 'cheatsheet', 'troubleshooting', 'reference', 'decision'],

  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      summary: String(row.summary || ''),
      content_md: String(row.content_md || ''),
      note_type: String(row.note_type || 'note'),
      category_id: String(row.category_id || ''),
      project_id: String(row.project_id || ''),
      skill_id: String(row.skill_id || ''),
      tags: String(row.tags || ''),
      source_url: String(row.source_url || ''),
      is_pinned: Validator.toBoolean(row.is_pinned),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const opts = payload || {};
    const typeFilter = opts.note_type && opts.note_type !== 'all' ? String(opts.note_type) : '';
    const search = String(opts.search || '').trim().toLowerCase();

    const rows = Repository.listAll(Constants.TABLES.KNOWLEDGE_NOTES);
    const items = [];
    let pinnedCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const n = this.formatRecord(rows[i]);
      if (n.is_archived && opts.include_archived !== true) continue;
      if (!n.is_archived && n.is_pinned) pinnedCount++;
      if (typeFilter && n.note_type !== typeFilter) continue;
      if (search) {
        const hay = (n.title + ' ' + n.summary + ' ' + n.content_md + ' ' + n.tags + ' ' + n.note_type).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }
      items.push(n);
    }

    items.sort(function (a, b) {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return {
      items: items,
      total: items.length,
      summary: { total: items.length, pinned: pinnedCount },
    };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Note title', 180);
    const noteType = Validator.requireEnum(payload.note_type || 'note', this.TYPES, 'note type');
    const content = Validator.optionalString(payload.content_md, 'Content', Constants.MAX_STRING_LONG);
    const summaryRaw = Validator.optionalString(payload.summary, 'Summary', 300);
    const summary = summaryRaw || content.replace(/[#`*_]/g, '').trim().slice(0, 140);

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.KNOWLEDGE_NOTES, {
      title: title,
      summary: summary,
      content_md: content,
      note_type: noteType,
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      project_id: Validator.optionalString(payload.project_id, 'Project ID', 80),
      skill_id: Validator.optionalString(payload.skill_id, 'Skill ID', 80),
      tags: ActivityService.sanitizeTags(payload.tags),
      source_url: Validator.validateUrl(payload.source_url, 'Reference URL'),
      is_pinned: Validator.toBoolean(payload.is_pinned),
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('knowledgeService', 'create', 'Saved KB note "' + title + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Note ID', 80);
    const existing = Repository.findById(Constants.TABLES.KNOWLEDGE_NOTES, id);
    if (!existing) throw AppErrors.notFound('Knowledge note not found.');

    const content = payload.content_md !== undefined
      ? Validator.optionalString(payload.content_md, 'Content', Constants.MAX_STRING_LONG)
      : existing.content_md;

    const updated = Repository.updateById(Constants.TABLES.KNOWLEDGE_NOTES, id, {
      title: payload.title !== undefined ? Validator.requireString(payload.title, 'Note title', 180) : existing.title,
      summary: payload.summary !== undefined ? Validator.optionalString(payload.summary, 'Summary', 300) : existing.summary,
      content_md: content,
      note_type: payload.note_type !== undefined ? Validator.requireEnum(payload.note_type, this.TYPES, 'note type') : existing.note_type,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      project_id: payload.project_id !== undefined ? Validator.optionalString(payload.project_id, 'Project ID', 80) : existing.project_id,
      skill_id: payload.skill_id !== undefined ? Validator.optionalString(payload.skill_id, 'Skill ID', 80) : existing.skill_id,
      tags: payload.tags !== undefined ? ActivityService.sanitizeTags(payload.tags) : existing.tags,
      source_url: payload.source_url !== undefined ? Validator.validateUrl(payload.source_url, 'Reference URL') : existing.source_url,
      is_pinned: payload.is_pinned !== undefined ? Validator.toBoolean(payload.is_pinned) : Validator.toBoolean(existing.is_pinned),
      updated_at: Validator.nowIsoIst(),
    });

    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Note ID', 80);
    const existing = Repository.findById(Constants.TABLES.KNOWLEDGE_NOTES, id);
    if (!existing) throw AppErrors.notFound('Knowledge note not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.KNOWLEDGE_NOTES, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
