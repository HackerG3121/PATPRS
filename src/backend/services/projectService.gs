/**
 * PATPRS 2.0 — Module 5: Project Manager Service
 *
 * Supports manual or task-derived (`auto_tasks`) progress percentage,
 * tech stack tags, optional GitHub `owner/repo` link, and real rollups
 * from linked `tasks` and `activities`.
 */

const ProjectService = {
  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      name: String(row.name || ''),
      summary: String(row.summary || ''),
      status: String(row.status || 'active'),
      priority: String(row.priority || 'medium'),
      category_id: String(row.category_id || ''),
      goal_id: String(row.goal_id || ''),
      start_date: String(row.start_date || ''),
      target_date: String(row.target_date || ''),
      completed_date: String(row.completed_date || ''),
      progress_pct: Math.max(0, Math.min(100, Number(row.progress_pct) || 0)),
      progress_mode: String(row.progress_mode || 'manual'),
      tech_stack: String(row.tech_stack || ''),
      github_repo: String(row.github_repo || ''),
      url: String(row.url || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  validateOptionalDate: function (val, label) {
    const str = String(val || '').trim();
    if (!str) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      throw AppErrors.validation(label + ' must use YYYY-MM-DD format.');
    }
    return str;
  },

  validateGithubRepo: function (val) {
    const str = String(val || '').trim();
    if (!str) return '';
    if (!/^[A-Za-z0-9_.\-]+\/[A-Za-z0-9_.\-]+$/.test(str)) {
      throw AppErrors.validation('GitHub repo must look like owner/repo (e.g., HackerG3121/PATPRS).');
    }
    return str;
  },

  list: function (payload) {
    const opts = payload || {};
    const includeArchived = opts.include_archived === true;
    const statusFilter = opts.status && opts.status !== 'all' ? String(opts.status) : '';
    const search = String(opts.search || '').trim().toLowerCase();

    const rows = Repository.listAll(Constants.TABLES.PROJECTS);
    const tasks = Repository.listAll(Constants.TABLES.TASKS);
    const activities = Repository.listAll(Constants.TABLES.ACTIVITIES);

    // Pre-compute task & activity rollups per project_id
    const taskStats = {};
    for (let t = 0; t < tasks.length; t++) {
      const task = tasks[t];
      if (Validator.toBoolean(task.is_archived) || !task.project_id) continue;
      if (!taskStats[task.project_id]) taskStats[task.project_id] = { total: 0, done: 0 };
      taskStats[task.project_id].total++;
      if (task.status === 'done') taskStats[task.project_id].done++;
    }

    const actMinutes = {};
    for (let a = 0; a < activities.length; a++) {
      const act = activities[a];
      if (Validator.toBoolean(act.is_archived) || !act.project_id) continue;
      actMinutes[act.project_id] = (actMinutes[act.project_id] || 0) + Math.max(0, Number(act.duration_minutes) || 0);
    }

    const items = [];
    const counts = { total: 0, active: 0, planned: 0, completed: 0, paused: 0 };

    for (let i = 0; i < rows.length; i++) {
      const p = this.formatRecord(rows[i]);
      if (!p.is_archived) {
        counts.total++;
        if (counts[p.status] !== undefined) counts[p.status]++;
      }
      if (!includeArchived && p.is_archived) continue;
      if (statusFilter && p.status !== statusFilter) continue;
      if (search) {
        const hay = (p.name + ' ' + p.summary + ' ' + p.tech_stack + ' ' + p.github_repo).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }

      const ts = taskStats[p.id] || { total: 0, done: 0 };
      const effectivePct = (p.progress_mode === 'auto_tasks' && ts.total > 0)
        ? Math.round((ts.done / ts.total) * 100)
        : p.progress_pct;

      items.push(Object.assign(p, {
        progress_pct: effectivePct,
        tasks_total: ts.total,
        tasks_done: ts.done,
        logged_minutes: actMinutes[p.id] || 0,
      }));
    }

    items.sort(function (a, b) {
      const rank = { active: 0, planned: 1, paused: 2, completed: 3, archived: 4 };
      const ra = rank[a.status] !== undefined ? rank[a.status] : 9;
      const rb = rank[b.status] !== undefined ? rank[b.status] : 9;
      if (ra !== rb) return ra - rb;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return { items: items, total: items.length, counts: counts };
  },

  create: function (payload) {
    const name = Validator.requireString(payload.name, 'Project name', 120);
    const status = Validator.requireEnum(payload.status || 'active', Constants.ENUMS.PROJECT_STATUSES, 'status');
    const priority = Validator.requireEnum(payload.priority || 'medium', ['low', 'medium', 'high'], 'priority');
    const mode = Validator.requireEnum(payload.progress_mode || 'manual', ['manual', 'auto_tasks'], 'progress mode');
    const pct = Validator.requireNumber(payload.progress_pct !== undefined && payload.progress_pct !== '' ? payload.progress_pct : 0, 'Progress %', 0, 100, false);

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.PROJECTS, {
      name: name,
      summary: Validator.optionalString(payload.summary, 'Summary', Constants.MAX_STRING_MEDIUM),
      status: status,
      priority: priority,
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      goal_id: Validator.optionalString(payload.goal_id, 'Goal ID', 80),
      start_date: this.validateOptionalDate(payload.start_date, 'Start date'),
      target_date: this.validateOptionalDate(payload.target_date, 'Target date'),
      completed_date: status === 'completed' ? Validator.todayDateIst() : '',
      progress_pct: status === 'completed' ? 100 : pct,
      progress_mode: mode,
      tech_stack: ActivityService.sanitizeTags(payload.tech_stack),
      github_repo: this.validateGithubRepo(payload.github_repo),
      url: Validator.validateUrl(payload.url, 'Project URL'),
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('projectService', 'create', 'Created project "' + name + '".');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Project ID', 80);
    const existing = Repository.findById(Constants.TABLES.PROJECTS, id);
    if (!existing) throw AppErrors.notFound('Project not found.');

    const name = Validator.requireString(payload.name !== undefined ? payload.name : existing.name, 'Project name', 120);
    const status = Validator.requireEnum(payload.status !== undefined ? payload.status : existing.status, Constants.ENUMS.PROJECT_STATUSES, 'status');
    const priority = Validator.requireEnum(payload.priority !== undefined ? payload.priority : existing.priority, ['low', 'medium', 'high'], 'priority');
    const mode = Validator.requireEnum(payload.progress_mode !== undefined ? payload.progress_mode : existing.progress_mode, ['manual', 'auto_tasks'], 'progress mode');
    const pct = payload.progress_pct !== undefined && payload.progress_pct !== ''
      ? Validator.requireNumber(payload.progress_pct, 'Progress %', 0, 100, false)
      : Number(existing.progress_pct) || 0;

    const updated = Repository.updateById(Constants.TABLES.PROJECTS, id, {
      name: name,
      summary: payload.summary !== undefined ? Validator.optionalString(payload.summary, 'Summary', Constants.MAX_STRING_MEDIUM) : existing.summary,
      status: status,
      priority: priority,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      goal_id: payload.goal_id !== undefined ? Validator.optionalString(payload.goal_id, 'Goal ID', 80) : existing.goal_id,
      start_date: payload.start_date !== undefined ? this.validateOptionalDate(payload.start_date, 'Start date') : existing.start_date,
      target_date: payload.target_date !== undefined ? this.validateOptionalDate(payload.target_date, 'Target date') : existing.target_date,
      completed_date: status === 'completed' ? (existing.completed_date || Validator.todayDateIst()) : '',
      progress_pct: status === 'completed' ? 100 : pct,
      progress_mode: mode,
      tech_stack: payload.tech_stack !== undefined ? ActivityService.sanitizeTags(payload.tech_stack) : existing.tech_stack,
      github_repo: payload.github_repo !== undefined ? this.validateGithubRepo(payload.github_repo) : existing.github_repo,
      url: payload.url !== undefined ? Validator.validateUrl(payload.url, 'Project URL') : existing.url,
      updated_at: Validator.nowIsoIst(),
    });

    LoggerService.info('projectService', 'update', 'Updated project "' + name + '".', { id: id });
    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Project ID', 80);
    const existing = Repository.findById(Constants.TABLES.PROJECTS, id);
    if (!existing) throw AppErrors.notFound('Project not found.');
    const next = payload.is_archived !== undefined ? Validator.toBoolean(payload.is_archived) : !Validator.toBoolean(existing.is_archived);
    const updated = Repository.updateById(Constants.TABLES.PROJECTS, id, {
      is_archived: next,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },
};
