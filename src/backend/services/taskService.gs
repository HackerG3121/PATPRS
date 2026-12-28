/**
 * PATPRS 2.0 — Module 4: Task Manager Service
 *
 * Supports List & Kanban statuses (`backlog`, `todo`, `in_progress`, `blocked`, `done`),
 * priorities, due dates, overdue detection, and automatic `actual_minutes` rollup
 * from linked `activities` records.
 */

const TaskService = {
  PRIORITY_ORDER: { critical: 0, high: 1, medium: 2, low: 3 },

  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      title: String(row.title || ''),
      description: String(row.description || ''),
      status: String(row.status || 'todo'),
      priority: String(row.priority || 'medium'),
      project_id: String(row.project_id || ''),
      goal_id: String(row.goal_id || ''),
      category_id: String(row.category_id || ''),
      due_date: String(row.due_date || ''),
      estimated_minutes: Math.max(0, Number(row.estimated_minutes) || 0),
      actual_minutes: Math.max(0, Number(row.actual_minutes) || 0),
      completed_at: String(row.completed_at || ''),
      tags: String(row.tags || ''),
      source: String(row.source || 'manual'),
      external_id: String(row.external_id || ''),
      is_archived: Validator.toBoolean(row.is_archived),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  validateDueDate: function (val) {
    const str = String(val || '').trim();
    if (!str) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      throw AppErrors.validation('Due date must use YYYY-MM-DD format.');
    }
    return str;
  },

  list: function (payload) {
    const opts = payload || {};
    const includeArchived = opts.include_archived === true;
    const statusFilter = opts.status && opts.status !== 'all' ? String(opts.status) : '';
    const priorityFilter = opts.priority && opts.priority !== 'all' ? String(opts.priority) : '';
    const search = String(opts.search || '').trim().toLowerCase();
    const todayStr = Validator.todayDateIst();

    const rows = Repository.listAll(Constants.TABLES.TASKS);
    const items = [];
    const counts = {
      total: 0,
      open: 0,
      in_progress: 0,
      done: 0,
      overdue: 0,
      due_today: 0,
    };

    for (let i = 0; i < rows.length; i++) {
      const task = this.formatRecord(rows[i]);
      if (!task.is_archived) {
        counts.total++;
        if (task.status === 'done') {
          counts.done++;
        } else {
          counts.open++;
          if (task.status === 'in_progress') counts.in_progress++;
          if (task.due_date) {
            if (task.due_date < todayStr) counts.overdue++;
            else if (task.due_date === todayStr) counts.due_today++;
          }
        }
      }

      if (!includeArchived && task.is_archived) continue;
      if (statusFilter && task.status !== statusFilter) continue;
      if (priorityFilter && task.priority !== priorityFilter) continue;
      if (search) {
        const hay = (task.title + ' ' + task.description + ' ' + task.tags).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }

      items.push(Object.assign(task, {
        is_overdue: !task.is_archived && task.status !== 'done' && Boolean(task.due_date) && task.due_date < todayStr,
      }));
    }

    const order = this.PRIORITY_ORDER;
    items.sort(function (a, b) {
      if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1;
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      const pa = order[a.priority] !== undefined ? order[a.priority] : 9;
      const pb = order[b.priority] !== undefined ? order[b.priority] : 9;
      if (pa !== pb) return pa - pb;
      if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date);
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return {
      items: items,
      total: items.length,
      counts: counts,
      statuses: Constants.ENUMS.TASK_STATUSES,
      priorities: Constants.ENUMS.PRIORITIES,
    };
  },

  create: function (payload) {
    const title = Validator.requireString(payload.title, 'Task title', Constants.MAX_STRING_SHORT);
    const description = Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM);
    const status = Validator.requireEnum(payload.status || 'todo', Constants.ENUMS.TASK_STATUSES, 'task status');
    const priority = Validator.requireEnum(payload.priority || 'medium', Constants.ENUMS.PRIORITIES, 'priority');
    const dueDate = this.validateDueDate(payload.due_date);
    const estimated = payload.estimated_minutes !== undefined && payload.estimated_minutes !== ''
      ? Validator.requireNumber(payload.estimated_minutes, 'Estimated minutes', 0, 10000, false)
      : 0;

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.TASKS, {
      title: title,
      description: description,
      status: status,
      priority: priority,
      project_id: Validator.optionalString(payload.project_id, 'Project ID', 80),
      goal_id: Validator.optionalString(payload.goal_id, 'Goal ID', 80),
      category_id: Validator.optionalString(payload.category_id, 'Category ID', 80),
      due_date: dueDate,
      estimated_minutes: estimated,
      actual_minutes: 0,
      completed_at: status === 'done' ? now : '',
      tags: ActivityService.sanitizeTags(payload.tags),
      source: 'manual',
      external_id: '',
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('taskService', 'create', 'Created task "' + title + '" (' + priority + ').');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Task ID', 80);
    const existing = Repository.findById(Constants.TABLES.TASKS, id);
    if (!existing) throw AppErrors.notFound('Task not found.');

    const title = Validator.requireString(
      payload.title !== undefined ? payload.title : existing.title,
      'Task title',
      Constants.MAX_STRING_SHORT
    );
    const status = Validator.requireEnum(
      payload.status !== undefined ? payload.status : existing.status,
      Constants.ENUMS.TASK_STATUSES,
      'task status'
    );
    const priority = Validator.requireEnum(
      payload.priority !== undefined ? payload.priority : existing.priority,
      Constants.ENUMS.PRIORITIES,
      'priority'
    );
    const dueDate = payload.due_date !== undefined ? this.validateDueDate(payload.due_date) : existing.due_date;
    const estimated = payload.estimated_minutes !== undefined && payload.estimated_minutes !== ''
      ? Validator.requireNumber(payload.estimated_minutes, 'Estimated minutes', 0, 10000, false)
      : (payload.estimated_minutes === '' ? 0 : Number(existing.estimated_minutes) || 0);

    const now = Validator.nowIsoIst();
    const completedAt = status === 'done'
      ? (existing.completed_at || now)
      : '';

    const updated = Repository.updateById(Constants.TABLES.TASKS, id, {
      title: title,
      description: payload.description !== undefined ? Validator.optionalString(payload.description, 'Description', Constants.MAX_STRING_MEDIUM) : existing.description,
      status: status,
      priority: priority,
      category_id: payload.category_id !== undefined ? Validator.optionalString(payload.category_id, 'Category ID', 80) : existing.category_id,
      project_id: payload.project_id !== undefined ? Validator.optionalString(payload.project_id, 'Project ID', 80) : existing.project_id,
      due_date: dueDate,
      estimated_minutes: estimated,
      completed_at: completedAt,
      tags: payload.tags !== undefined ? ActivityService.sanitizeTags(payload.tags) : existing.tags,
      updated_at: now,
    });

    LoggerService.info('taskService', 'update', 'Updated task "' + title + '" -> ' + status + '.', { id: id });
    return this.formatRecord(updated);
  },

  toggleArchive: function (payload) {
    const id = Validator.requireString(payload.id, 'Task ID', 80);
    const existing = Repository.findById(Constants.TABLES.TASKS, id);
    if (!existing) throw AppErrors.notFound('Task not found.');

    const isArchived = payload.is_archived !== undefined
      ? Validator.toBoolean(payload.is_archived)
      : !Validator.toBoolean(existing.is_archived);

    const updated = Repository.updateById(Constants.TABLES.TASKS, id, {
      is_archived: isArchived,
      updated_at: Validator.nowIsoIst(),
    });
    return this.formatRecord(updated);
  },

  /**
   * Keeps task.actual_minutes in sync with all non-archived activities linked to this task.
   */
  recalculateActualMinutes: function (taskId) {
    try {
      const task = Repository.findById(Constants.TABLES.TASKS, taskId);
      if (!task) return;
      const activities = Repository.listAll(Constants.TABLES.ACTIVITIES, { useCache: false });
      let sum = 0;
      for (let i = 0; i < activities.length; i++) {
        const a = activities[i];
        if (!Validator.toBoolean(a.is_archived) && String(a.task_id) === String(taskId)) {
          sum += Math.max(0, Number(a.duration_minutes) || 0);
        }
      }
      Repository.updateById(Constants.TABLES.TASKS, taskId, {
        actual_minutes: sum,
        updated_at: Validator.nowIsoIst(),
      });
    } catch (_err) {
      // Non-fatal rollup failure
    }
  },
};
