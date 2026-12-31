/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Domain Services (All 19 Modules)
 * Strictly operates against the currently signed-in user's isolated DB.
 * Zero fake/invented data.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Domain = (function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;
  const DB = window.PATPRS.DB;

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function cleanStr(v) {
    return String(v == null ? '' : v).trim();
  }

  function requireText(v, label) {
    const s = cleanStr(v);
    if (!s) throw new Error(label + ' is required.');
    return s;
  }

  function validateUrl(url) {
    const u = cleanStr(url);
    if (!u) return '';
    if (!S.isSafeHttpUrl(u)) throw new Error('URL must start with https:// or http://');
    return u;
  }

  function catMap() {
    const map = {};
    DB.list('categories', { includeArchived: true }).forEach((c) => { map[c.id] = c; });
    return map;
  }

  // ---------- 17. Custom Categories ----------
  function listCategories(includeArchived) {
    return DB.list('categories', { includeArchived })
      .sort((a, b) => (num(a.sort_order) - num(b.sort_order)) || String(a.name).localeCompare(String(b.name)));
  }

  function saveCategory(payload) {
    const name = requireText(payload.name, 'Category name');
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const data = {
      name,
      slug,
      group: payload.group === 'CORE' ? 'CORE' : 'CUSTOM',
      color: /^#[0-9a-f]{6}$/i.test(payload.color || '') ? payload.color : '#10b981',
      icon: C.ENUMS.category_icons.includes(payload.icon) ? payload.icon : 'tag',
      sort_order: num(payload.sort_order, 50),
    };
    if (payload.id) {
      const existing = DB.getById('categories', payload.id);
      if (existing && existing.is_system) data.group = 'CORE';
      return DB.update('categories', payload.id, data);
    }
    return DB.insert('categories', { ...data, is_system: false });
  }

  function deleteCategory(id) {
    const cat = DB.getById('categories', id);
    if (!cat) throw new Error('Category not found.');
    if (cat.is_system || cat.group === 'CORE') {
      throw new Error('Core system categories cannot be deleted.');
    }
    return DB.archive('categories', id);
  }

  // ---------- 2. Activity Manager ----------
  function listActivities(filters) {
    const f = filters || {};
    let rows = DB.list('activities');
    if (f.exact_date) rows = rows.filter((r) => r.date === f.exact_date);
    if (f.date_from) rows = rows.filter((r) => r.date >= f.date_from);
    if (f.date_to) rows = rows.filter((r) => r.date <= f.date_to);
    if (f.category_id) rows = rows.filter((r) => r.category_id === f.category_id);
    if (f.activity_type) rows = rows.filter((r) => r.activity_type === f.activity_type);
    if (f.project_id) rows = rows.filter((r) => r.project_id === f.project_id);
    if (f.q) {
      const q = f.q.toLowerCase();
      rows = rows.filter((r) =>
        (r.title || '').toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q)
      );
    }
    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
  }

  function saveActivity(payload) {
    const title = requireText(payload.title, 'Activity title');
    const duration = num(payload.duration_minutes, 0);
    if (duration <= 0 || duration > 1440) throw new Error('Duration must be between 1 and 1440 minutes.');
    const date = S.isValidYmd(payload.date) ? payload.date : S.todayIst();
    const data = {
      title,
      category_id: payload.category_id || 'cat_misc',
      activity_type: C.ENUMS.activity_type.includes(payload.activity_type) ? payload.activity_type : 'DEEP_WORK',
      date,
      start_time: cleanStr(payload.start_time),
      end_time: cleanStr(payload.end_time),
      duration_minutes: Math.round(duration),
      project_id: cleanStr(payload.project_id),
      task_id: cleanStr(payload.task_id),
      focus_score: Math.min(5, Math.max(1, Math.round(num(payload.focus_score, 4)))),
      mood_score: Math.min(5, Math.max(1, Math.round(num(payload.mood_score, 4)))),
      notes: cleanStr(payload.notes),
      attachments_json: window.PATPRS.Files ? window.PATPRS.Files.normalizeMetaJson(payload.attachments_json) : (cleanStr(payload.attachments_json) || '[]'),
      source: cleanStr(payload.source) || 'MANUAL',
      external_ref: cleanStr(payload.external_ref),
    };
    const saved = payload.id ? DB.update('activities', payload.id, data) : DB.insert('activities', data);
    if (data.task_id) recalcTaskActualMinutes(data.task_id);
    return saved;
  }

  function deleteActivity(id) {
    const existing = DB.getById('activities', id);
    if (!existing) return false;
    DB.archive('activities', id);
    if (existing.task_id) recalcTaskActualMinutes(existing.task_id);
    return true;
  }

  // ---------- 3. Time Tracker ----------
  function listTimeSessions() {
    return DB.list('time_sessions').sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
  }

  function completeTimerSession(payload) {
    const mins = Math.max(1, Math.round(num(payload.actual_minutes, 1)));
    const title = cleanStr(payload.title) || 'Focus Session';
    let activity = null;
    if (payload.auto_log !== false) {
      activity = saveActivity({
        title,
        category_id: payload.category_id || 'cat_dev',
        activity_type: payload.activity_type || 'DEEP_WORK',
        date: S.todayIst(),
        duration_minutes: mins,
        project_id: payload.project_id || '',
        task_id: payload.task_id || '',
        focus_score: payload.focus_score || 4,
        mood_score: payload.mood_score || 4,
        notes: payload.notes || `Logged from ${payload.mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'} timer`,
        source: 'TIMER',
      });
    }
    const session = DB.insert('time_sessions', {
      title,
      mode: payload.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch',
      category_id: payload.category_id || 'cat_dev',
      project_id: payload.project_id || '',
      task_id: payload.task_id || '',
      planned_minutes: num(payload.planned_minutes, 25),
      actual_minutes: mins,
      started_at: payload.started_at || S.nowIstIso(),
      ended_at: S.nowIstIso(),
      status: 'COMPLETED',
      activity_id: activity ? activity.id : '',
      notes: cleanStr(payload.notes),
    });
    return { session, activity };
  }

  // ---------- 4. Task Manager ----------
  function recalcTaskActualMinutes(taskId) {
    const task = DB.getById('tasks', taskId);
    if (!task) return;
    const total = DB.list('activities')
      .filter((a) => a.task_id === taskId)
      .reduce((sum, a) => sum + num(a.duration_minutes), 0);
    if (num(task.actual_minutes) !== total) {
      DB.update('tasks', taskId, { actual_minutes: total });
    }
  }

  function listTasks(filters) {
    const f = filters || {};
    const today = S.todayIst();
    let rows = DB.list('tasks').map((t) => ({
      ...t,
      is_overdue: Boolean(t.status !== 'DONE' && t.due_date && t.due_date < today),
    }));
    if (f.status) rows = rows.filter((t) => t.status === f.status);
    if (f.project_id) rows = rows.filter((t) => t.project_id === f.project_id);
    if (f.overdue_only) rows = rows.filter((t) => t.is_overdue);
    const pRank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    return rows.sort((a, b) => {
      if (a.status === 'DONE' && b.status !== 'DONE') return 1;
      if (a.status !== 'DONE' && b.status === 'DONE') return -1;
      return (pRank[a.priority] ?? 2) - (pRank[b.priority] ?? 2) ||
        (a.due_date || '9999-99-99').localeCompare(b.due_date || '9999-99-99');
    });
  }

  function saveTask(payload) {
    const title = requireText(payload.title, 'Task title');
    const status = C.ENUMS.task_status.includes(payload.status) ? payload.status : 'TODO';
    const data = {
      title,
      description: cleanStr(payload.description),
      status,
      priority: C.ENUMS.priority.includes(payload.priority) ? payload.priority : 'MEDIUM',
      category_id: payload.category_id || 'cat_plan',
      project_id: cleanStr(payload.project_id),
      due_date: S.isValidYmd(payload.due_date) ? payload.due_date : '',
      estimated_minutes: Math.max(0, Math.round(num(payload.estimated_minutes, 0))),
      tags: cleanStr(payload.tags),
      completed_at: status === 'DONE' ? (payload.completed_at || S.nowIstIso()) : '',
      source: cleanStr(payload.source) || 'MANUAL',
      external_ref: cleanStr(payload.external_ref),
    };
    const saved = payload.id ? DB.update('tasks', payload.id, data) : DB.insert('tasks', { ...data, actual_minutes: 0 });
    if (data.project_id) recalcProjectProgress(data.project_id);
    return saved;
  }

  function setTaskStatus(id, status) {
    const existing = DB.getById('tasks', id);
    if (!existing) throw new Error('Task not found.');
    const next = C.ENUMS.task_status.includes(status) ? status : 'TODO';
    const updated = DB.update('tasks', id, {
      status: next,
      completed_at: next === 'DONE' ? S.nowIstIso() : '',
    });
    if (existing.project_id) recalcProjectProgress(existing.project_id);
    return updated;
  }

  function deleteTask(id) {
    const existing = DB.getById('tasks', id);
    if (!existing) return false;
    DB.archive('tasks', id);
    if (existing.project_id) recalcProjectProgress(existing.project_id);
    return true;
  }

  // ---------- 5. Project Manager ----------
  function recalcProjectProgress(projectId) {
    const prj = DB.getById('projects', projectId);
    if (!prj || prj.progress_mode !== 'AUTO_TASKS') return;
    const tasks = DB.list('tasks').filter((t) => t.project_id === projectId);
    const pct = tasks.length ? Math.round((tasks.filter((t) => t.status === 'DONE').length / tasks.length) * 100) : 0;
    if (num(prj.progress_pct) !== pct) {
      DB.update('projects', projectId, { progress_pct: pct });
    }
  }

  function listProjects() {
    const tasks = DB.list('tasks');
    const acts = DB.list('activities');
    return DB.list('projects').map((p) => {
      const pTasks = tasks.filter((t) => t.project_id === p.id);
      const done = pTasks.filter((t) => t.status === 'DONE').length;
      const mins = acts.filter((a) => a.project_id === p.id).reduce((s, a) => s + num(a.duration_minutes), 0);
      const pct = p.progress_mode === 'AUTO_TASKS'
        ? (pTasks.length ? Math.round((done / pTasks.length) * 100) : 0)
        : Math.min(100, Math.max(0, Math.round(num(p.progress_pct))));
      return { ...p, progress_pct: pct, task_total: pTasks.length, task_done: done, logged_minutes: mins };
    }).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  }

  function saveProject(payload) {
    const name = requireText(payload.name, 'Project name');
    const repo = cleanStr(payload.github_repo);
    if (repo && !/^[A-Za-z0-9_.\-]+\/[A-Za-z0-9_.\-]+$/.test(repo)) {
      throw new Error('GitHub repo must follow owner/repo format.');
    }
    const data = {
      name,
      description: cleanStr(payload.description),
      category_id: payload.category_id || 'cat_proj',
      status: C.ENUMS.project_status.includes(payload.status) ? payload.status : 'ACTIVE',
      priority: C.ENUMS.priority.includes(payload.priority) ? payload.priority : 'MEDIUM',
      start_date: S.isValidYmd(payload.start_date) ? payload.start_date : S.todayIst(),
      target_date: S.isValidYmd(payload.target_date) ? payload.target_date : '',
      progress_mode: payload.progress_mode === 'MANUAL' ? 'MANUAL' : 'AUTO_TASKS',
      progress_pct: Math.min(100, Math.max(0, Math.round(num(payload.progress_pct, 0)))),
      github_repo: repo,
      color: /^#[0-9a-f]{6}$/i.test(payload.color || '') ? payload.color : '#3b82f6',
      tags: cleanStr(payload.tags),
      attachments_json: window.PATPRS.Files ? window.PATPRS.Files.normalizeMetaJson(payload.attachments_json) : (cleanStr(payload.attachments_json) || '[]'),
    };
    const saved = payload.id ? DB.update('projects', payload.id, data) : DB.insert('projects', data);
    if (data.progress_mode === 'AUTO_TASKS') recalcProjectProgress(saved.id);
    return saved;
  }

  function deleteProject(id) {
    return DB.archive('projects', id);
  }

  // ---------- 6. Goal Manager ----------
  function listGoals() {
    const checkins = DB.list('goal_checkins');
    return DB.list('goals').map((g) => {
      const target = Math.max(1, num(g.target_value, 1));
      const cur = num(g.current_value, 0);
      const pct = Math.min(100, Math.round((cur / target) * 100));
      const history = checkins
        .filter((c) => c.goal_id === g.id)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      return { ...g, pct, checkins: history };
    }).sort((a, b) => (a.status === 'ACHIEVED' ? 1 : 0) - (b.status === 'ACHIEVED' ? 1 : 0));
  }

  function saveGoal(payload) {
    const title = requireText(payload.title, 'Goal title');
    const target = Math.max(1, num(payload.target_value, 10));
    const current = Math.max(0, num(payload.current_value, 0));
    const data = {
      title,
      description: cleanStr(payload.description),
      category_id: payload.category_id || 'cat_plan',
      project_id: cleanStr(payload.project_id),
      horizon: C.ENUMS.goal_horizon.includes(payload.horizon) ? payload.horizon : 'MONTHLY',
      metric_type: C.ENUMS.metric_type.includes(payload.metric_type) ? payload.metric_type : 'COUNT',
      target_value: target,
      current_value: current,
      unit: cleanStr(payload.unit) || 'units',
      start_date: S.isValidYmd(payload.start_date) ? payload.start_date : S.todayIst(),
      target_date: S.isValidYmd(payload.target_date) ? payload.target_date : '',
      status: C.ENUMS.goal_status.includes(payload.status) ? payload.status : (current >= target ? 'ACHIEVED' : 'ACTIVE'),
    };
    return payload.id ? DB.update('goals', payload.id, data) : DB.insert('goals', data);
  }

  function logGoalCheckin(goalId, delta, note) {
    const g = DB.getById('goals', goalId);
    if (!g) throw new Error('Goal not found.');
    const d = num(delta, 0);
    if (d === 0) throw new Error('Check-in delta must be non-zero.');
    const nextVal = Math.max(0, Math.round((num(g.current_value, 0) + d) * 100) / 100);
    const nextStatus = nextVal >= num(g.target_value, 1) ? 'ACHIEVED' : g.status;
    DB.update('goals', goalId, { current_value: nextVal, status: nextStatus });
    return DB.insert('goal_checkins', {
      goal_id: goalId,
      date: S.todayIst(),
      delta: d,
      value_after: nextVal,
      note: cleanStr(note),
    });
  }

  function deleteGoal(id) {
    return DB.archive('goals', id);
  }

  // ---------- 7. Learning Tracker ----------
  function listLearning() {
    return DB.list('learning_items').map((l) => {
      const total = Math.max(1, num(l.total_units, 1));
      const done = Math.min(total, Math.max(0, num(l.completed_units, 0)));
      return { ...l, pct: Math.round((done / total) * 100) };
    }).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  }

  function saveLearning(payload) {
    const title = requireText(payload.title, 'Resource title');
    const total = Math.max(1, Math.round(num(payload.total_units, 1)));
    const done = Math.min(total, Math.max(0, Math.round(num(payload.completed_units, 0))));
    const status = done >= total ? 'COMPLETED' : (C.ENUMS.learning_status.includes(payload.status) ? payload.status : (done > 0 ? 'IN_PROGRESS' : 'PLANNED'));
    const data = {
      title,
      resource_type: C.ENUMS.resource_type.includes(payload.resource_type) ? payload.resource_type : 'COURSE',
      provider: cleanStr(payload.provider),
      url: validateUrl(payload.url),
      category_id: payload.category_id || 'cat_learn',
      project_id: cleanStr(payload.project_id),
      skill_id: cleanStr(payload.skill_id),
      total_units: total,
      completed_units: done,
      status,
      rating: payload.rating ? Math.min(5, Math.max(1, Math.round(num(payload.rating)))) : 0,
      notes: cleanStr(payload.notes),
      completed_at: status === 'COMPLETED' ? (payload.completed_at || S.nowIstIso()) : '',
    };
    return payload.id ? DB.update('learning_items', payload.id, data) : DB.insert('learning_items', data);
  }

  function incrementLearningUnit(id, delta) {
    const item = DB.getById('learning_items', id);
    if (!item) throw new Error('Learning item not found.');
    const total = Math.max(1, num(item.total_units, 1));
    const next = Math.min(total, Math.max(0, num(item.completed_units, 0) + num(delta, 1)));
    const status = next >= total ? 'COMPLETED' : (next > 0 ? 'IN_PROGRESS' : 'PLANNED');
    return DB.update('learning_items', id, {
      completed_units: next,
      status,
      completed_at: status === 'COMPLETED' ? S.nowIstIso() : '',
    });
  }

  function deleteLearning(id) {
    return DB.archive('learning_items', id);
  }

  // ---------- 8. Skill Development Tracker ----------
  function skillBand(level) {
    const n = num(level, 0);
    if (n >= 80) return { label: 'Expert', cls: 'badge-green' };
    if (n >= 60) return { label: 'Advanced', cls: 'badge-cyan' };
    if (n >= 35) return { label: 'Intermediate', cls: 'badge-blue' };
    return { label: 'Beginner', cls: 'badge-warn' };
  }

  function listSkills() {
    return DB.list('skills').map((s) => ({ ...s, band: skillBand(s.current_level) }))
      .sort((a, b) => num(b.current_level) - num(a.current_level));
  }

  function saveSkill(payload) {
    const name = requireText(payload.name, 'Skill name');
    const data = {
      name,
      category_id: payload.category_id || 'cat_learn',
      domain: cleanStr(payload.domain) || 'General',
      current_level: Math.min(100, Math.max(0, Math.round(num(payload.current_level, 20)))),
      target_level: Math.min(100, Math.max(0, Math.round(num(payload.target_level, 80)))),
      practice_hours: Math.max(0, Math.round(num(payload.practice_hours, 0) * 10) / 10),
      last_practiced_date: S.isValidYmd(payload.last_practiced_date) ? payload.last_practiced_date : '',
      notes: cleanStr(payload.notes),
    };
    return payload.id ? DB.update('skills', payload.id, data) : DB.insert('skills', data);
  }

  function addSkillPractice(id, hours) {
    const s = DB.getById('skills', id);
    if (!s) throw new Error('Skill not found.');
    const add = Math.max(0.25, num(hours, 1));
    const nextHours = Math.round((num(s.practice_hours, 0) + add) * 10) / 10;
    const nextLevel = Math.min(100, Math.round(num(s.current_level, 0) + (add >= 1 ? 1 : 0)));
    return DB.update('skills', id, {
      practice_hours: nextHours,
      current_level: nextLevel,
      last_practiced_date: S.todayIst(),
    });
  }

  function deleteSkill(id) {
    return DB.archive('skills', id);
  }

  // ---------- 9. Personal Knowledge Base (Notion-style) ----------
  function listNotes(filters) {
    const f = filters || {};
    let rows = DB.list('knowledge_notes');
    if (f.note_type) rows = rows.filter((n) => n.note_type === f.note_type);
    if (f.pinned_only) rows = rows.filter((n) => n.pinned === true);
    if (f.q) {
      const q = f.q.toLowerCase();
      rows = rows.filter((n) =>
        (n.title || '').toLowerCase().includes(q) ||
        (n.tags || '').toLowerCase().includes(q) ||
        (n.content_md || '').toLowerCase().includes(q)
      );
    }
    return rows.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated_at || '').localeCompare(a.updated_at || ''));
  }

  function saveNote(payload) {
    const title = requireText(payload.title, 'Note title');
    const data = {
      title,
      note_type: C.ENUMS.note_type.includes(payload.note_type) ? payload.note_type : 'NOTE',
      category_id: payload.category_id || 'cat_write',
      project_id: cleanStr(payload.project_id),
      tags: cleanStr(payload.tags),
      content_md: String(payload.content_md == null ? '' : payload.content_md),
      source_url: validateUrl(payload.source_url),
      pinned: Boolean(payload.pinned),
    };
    return payload.id ? DB.update('knowledge_notes', payload.id, data) : DB.insert('knowledge_notes', data);
  }

  function duplicateNote(id) {
    const src = DB.getById('knowledge_notes', id);
    if (!src) throw new Error('Note not found.');
    return DB.insert('knowledge_notes', {
      title: src.title + ' (Copy)',
      note_type: src.note_type,
      category_id: src.category_id,
      project_id: src.project_id,
      tags: src.tags,
      content_md: src.content_md,
      source_url: src.source_url,
      pinned: false,
    });
  }

  function toggleNotePin(id) {
    const n = DB.getById('knowledge_notes', id);
    if (!n) throw new Error('Note not found.');
    return DB.update('knowledge_notes', id, { pinned: !n.pinned });
  }

  function toggleNoteCheckbox(noteId, lineIndex) {
    const n = DB.getById('knowledge_notes', noteId);
    if (!n) throw new Error('Note not found.');
    const lines = String(n.content_md || '').split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return n;
    if (/^(\s*[-*]\s+)\[ \](\s.*)?$/.test(line)) {
      lines[lineIndex] = line.replace('[ ]', '[x]');
    } else if (/^(\s*[-*]\s+)\[[xX]\](\s.*)?$/.test(line)) {
      lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
    } else {
      return n;
    }
    return DB.update('knowledge_notes', noteId, { content_md: lines.join('\n') });
  }

  function findBacklinks(title) {
    if (!title) return [];
    const target = '[[' + title.toLowerCase() + ']]';
    return DB.list('knowledge_notes').filter((n) =>
      String(n.content_md || '').toLowerCase().includes(target)
    );
  }

  function deleteNote(id) {
    return DB.archive('knowledge_notes', id);
  }

  // ---------- 10. Achievement Timeline ----------
  function listAchievements() {
    return DB.list('achievements').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
  }

  function saveAchievement(payload) {
    const title = requireText(payload.title, 'Achievement title');
    const data = {
      title,
      description: cleanStr(payload.description),
      date: S.isValidYmd(payload.date) ? payload.date : S.todayIst(),
      category_id: payload.category_id || 'cat_misc',
      project_id: cleanStr(payload.project_id),
      impact_level: C.ENUMS.impact_level.includes(payload.impact_level) ? payload.impact_level : 'MEDIUM',
      evidence_url: validateUrl(payload.evidence_url),
      source: cleanStr(payload.source) || 'MANUAL',
    };
    return payload.id ? DB.update('achievements', payload.id, data) : DB.insert('achievements', data);
  }

  function deleteAchievement(id) {
    return DB.archive('achievements', id);
  }

  // ---------- 1. Overview Dashboard & 11. Analytics ----------
  function buildHeatmapDays(numDays) {
    const count = numDays || 365;
    const today = S.todayIst();
    const start = S.addDays(today, -(count - 1));
    const bucket = {};
    DB.list('activities').forEach((a) => {
      if (!a.date || a.date < start || a.date > today) return;
      if (!bucket[a.date]) bucket[a.date] = { minutes: 0, count: 0 };
      bucket[a.date].minutes += num(a.duration_minutes);
      bucket[a.date].count += 1;
    });
    const days = [];
    for (let i = 0; i < count; i++) {
      const d = S.addDays(start, i);
      const b = bucket[d] || { minutes: 0, count: 0 };
      days.push({ date: d, minutes: b.minutes, count: b.count });
    }
    return days;
  }

  function buildActivityYearData() {
    const byDate = {};
    const curYear = Number(S.todayIst().slice(0, 4)) || 2026;
    const savedStart = Number(DB.getSetting('first_login_year', ''));
    const user = window.PATPRS.Auth && window.PATPRS.Auth.getUser ? window.PATPRS.Auth.getUser() : null;
    const sessionYear = user && user.signedInAt
      ? (isNaN(new Date(user.signedInAt).getTime()) ? curYear : Number(S.istParts(new Date(user.signedInAt)).year) || curYear)
      : curYear;
    let startYear = (savedStart >= 2000 && savedStart <= curYear)
      ? savedStart
      : (sessionYear >= 2000 && sessionYear <= curYear ? sessionYear : curYear);

    DB.list('activities').forEach((a) => {
      if (!a.date || !S.isValidYmd(a.date)) return;
      if (!byDate[a.date]) byDate[a.date] = { minutes: 0, count: 0 };
      byDate[a.date].minutes += num(a.duration_minutes);
      byDate[a.date].count += 1;
      const y = Number(a.date.slice(0, 4));
      if (y >= 2000 && y < startYear) startYear = y;
    });

    const years = [];
    for (let y = curYear; y >= startYear; y--) years.push(y);
    return { activityByDate: byDate, activityYears: years };
  }

  function computeStreaks() {
    const activeDates = new Set(DB.list('activities').map((a) => a.date).filter(S.isValidYmd));
    const today = S.todayIst();
    let current = 0;
    let cursor = activeDates.has(today) ? today : S.addDays(today, -1);
    while (activeDates.has(cursor)) {
      current++;
      cursor = S.addDays(cursor, -1);
    }
    const sorted = Array.from(activeDates).sort();
    let best = 0;
    let run = 0;
    let prev = null;
    sorted.forEach((d) => {
      if (prev && S.addDays(prev, 1) === d) run++;
      else run = 1;
      if (run > best) best = run;
      prev = d;
    });
    return { current, best, totalDays: activeDates.size };
  }

  function getDashboardData() {
    const today = S.todayIst();
    const week = S.weekRangeMonday(today);
    const acts = DB.list('activities');
    const tasks = listTasks();
    const cats = catMap();

    const todayActs = acts.filter((a) => a.date === today);
    const weekActs = acts.filter((a) => a.date >= week.start && a.date <= week.end);
    const todayMinutes = todayActs.reduce((s, a) => s + num(a.duration_minutes), 0);
    const weekMinutes = weekActs.reduce((s, a) => s + num(a.duration_minutes), 0);
    const dailyTarget = Math.max(15, num(DB.getSetting('daily_focus_target_min', 180), 180));
    const weeklyTarget = Math.max(60, num(DB.getSetting('weekly_focus_target_min', 1260), 1260));
    const focusAvg = weekActs.length
      ? Math.round((weekActs.reduce((s, a) => s + num(a.focus_score, 0), 0) / weekActs.length) * 10) / 10
      : 0;

    // 7-day trend
    const trend = [];
    for (let i = 6; i >= 0; i--) {
      const d = S.addDays(today, -i);
      const m = acts.filter((a) => a.date === d).reduce((s, a) => s + num(a.duration_minutes), 0);
      trend.push({ date: d, label: d.slice(5), minutes: m });
    }

    // Category breakdown (week)
    const catTotals = {};
    weekActs.forEach((a) => {
      catTotals[a.category_id] = (catTotals[a.category_id] || 0) + num(a.duration_minutes);
    });
    const catBreakdown = Object.keys(catTotals).map((cid) => ({
      category_id: cid,
      name: (cats[cid] && cats[cid].name) || 'Other',
      color: (cats[cid] && cats[cid].color) || '#64748b',
      minutes: catTotals[cid],
    })).sort((a, b) => b.minutes - a.minutes);

    return {
      today,
      week,
      todayMinutes,
      dailyTarget,
      weekMinutes,
      weeklyTarget,
      focusAvg,
      openTasks: tasks.filter((t) => t.status !== 'DONE').length,
      overdueTasks: tasks.filter((t) => t.is_overdue).length,
      doneTasks: tasks.filter((t) => t.status === 'DONE').length,
      activeProjects: DB.list('projects').filter((p) => p.status === 'ACTIVE').length,
      streaks: computeStreaks(),
      trend,
      catBreakdown,
      heatmap: buildHeatmapDays(365),
      ...buildActivityYearData(),
      recentActivities: listActivities().slice(0, 6),
      upcomingTasks: tasks.filter((t) => t.status !== 'DONE').slice(0, 5),
      hasAnyData: DB.recordCount() > C.DEFAULT_CATEGORIES.length + C.DEFAULT_SETTINGS.length,
    };
  }

  function getAnalytics(rangeDays) {
    const days = [7, 30, 90].includes(Number(rangeDays)) ? Number(rangeDays) : 30;
    const today = S.todayIst();
    const start = S.addDays(today, -(days - 1));
    const acts = DB.list('activities').filter((a) => a.date >= start && a.date <= today);
    const cats = catMap();

    const dailyMap = {};
    for (let i = 0; i < days; i++) dailyMap[S.addDays(start, i)] = 0;
    const catTotals = {};
    const typeTotals = {};
    let codingMin = 0;
    let studyMin = 0;
    let totalFocus = 0;

    acts.forEach((a) => {
      const m = num(a.duration_minutes);
      dailyMap[a.date] = (dailyMap[a.date] || 0) + m;
      catTotals[a.category_id] = (catTotals[a.category_id] || 0) + m;
      typeTotals[a.activity_type] = (typeTotals[a.activity_type] || 0) + m;
      if (a.activity_type === 'CODING' || a.category_id === 'cat_dev') codingMin += m;
      if (a.activity_type === 'STUDY' || a.category_id === 'cat_learn') studyMin += m;
      totalFocus += num(a.focus_score, 0);
    });

    const daily = Object.keys(dailyMap).sort().map((d) => ({ date: d, label: d.slice(5), minutes: dailyMap[d] }));
    const byCategory = Object.keys(catTotals).map((cid) => ({
      category_id: cid,
      name: (cats[cid] && cats[cid].name) || 'Other',
      color: (cats[cid] && cats[cid].color) || '#64748b',
      minutes: catTotals[cid],
    })).sort((a, b) => b.minutes - a.minutes);
    const byType = Object.keys(typeTotals).map((t) => ({ type: t, minutes: typeTotals[t] })).sort((a, b) => b.minutes - a.minutes);
    const totalMinutes = acts.reduce((s, a) => s + num(a.duration_minutes), 0);

    return {
      days,
      start,
      end: today,
      totalMinutes,
      activityCount: acts.length,
      avgDaily: Math.round(totalMinutes / days),
      avgFocus: acts.length ? Math.round((totalFocus / acts.length) * 10) / 10 : 0,
      codingMin,
      studyMin,
      daily,
      byCategory,
      byType,
      heatmap: buildHeatmapDays(365),
      ...buildActivityYearData(),
    };
  }

  // ---------- 12. Detailed Reports (Daily / Weekly / Monthly / Custom) ----------
  function monthBounds(year, month1) {
    const pad = (n) => String(n).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month1, 0)).getUTCDate();
    return {
      start: `${year}-${pad(month1)}-01`,
      end: `${year}-${pad(month1)}-${pad(lastDay)}`,
      days: lastDay,
    };
  }

  function diffDaysInclusive(startYmd, endYmd) {
    const parse = (s) => {
      const [y, m, d] = String(s).split('-').map(Number);
      return Date.UTC(y, (m || 1) - 1, d || 1);
    };
    return Math.max(1, Math.round((parse(endYmd) - parse(startYmd)) / 86400000) + 1);
  }

  function resolveReportRange(mode, customRange) {
    const today = S.todayIst();
    const curWeek = S.weekRangeMonday(today);
    const [curY, curM] = today.split('-').map(Number);
    if (mode === 'today') {
      return { mode: 'today', type: 'DAILY', isDaily: true, start: today, end: today, label: 'Daily Report — Today' };
    }
    if (mode === 'yesterday') {
      const y = S.addDays(today, -1);
      return { mode: 'yesterday', type: 'DAILY', isDaily: true, start: y, end: y, label: 'Daily Report — Yesterday' };
    }
    if (mode === 'prev_week') {
      return {
        mode: 'prev_week', type: 'WEEKLY', isDaily: false,
        start: S.addDays(curWeek.start, -7), end: S.addDays(curWeek.start, -1),
        label: 'Weekly Report — Previous Week (Mon–Sun)',
      };
    }
    if (mode === 'month') {
      const mb = monthBounds(curY, curM);
      return { mode: 'month', type: 'MONTHLY', isDaily: false, start: mb.start, end: mb.end, label: `Monthly Report — ${mb.start.slice(0, 7)}` };
    }
    if (mode === 'prev_month') {
      const pm = curM === 1 ? { y: curY - 1, m: 12 } : { y: curY, m: curM - 1 };
      const mb = monthBounds(pm.y, pm.m);
      return { mode: 'prev_month', type: 'MONTHLY', isDaily: false, start: mb.start, end: mb.end, label: `Monthly Report — ${mb.start.slice(0, 7)}` };
    }
    if (mode === 'custom' && customRange && S.isValidYmd(customRange.start) && S.isValidYmd(customRange.end)) {
      let start = customRange.start;
      let end = customRange.end;
      if (start > end) { const tmp = start; start = end; end = tmp; }
      const days = diffDaysInclusive(start, end);
      return {
        mode: 'custom', type: days === 1 ? 'DAILY' : 'CUSTOM', isDaily: days === 1,
        start, end,
        label: days === 1 ? `Custom Report — ${start}` : `Custom Report — ${start} to ${end}`,
      };
    }
    return {
      mode: 'rolling', type: 'WEEKLY', isDaily: false,
      start: S.addDays(today, -6), end: today,
      label: 'Weekly Report — Last 7 Days',
    };
  }

  function buildReport(mode, customRange) {
    const range = resolveReportRange(mode, customRange);
    const daysCount = diffDaysInclusive(range.start, range.end);
    const prevEnd = S.addDays(range.start, -1);
    const prevStart = S.addDays(range.start, -daysCount);

    const cats = catMap();
    const prjs = {};
    DB.list('projects').forEach((p) => { prjs[p.id] = p; });

    const allActs = DB.list('activities');
    const allTasks = DB.list('tasks');

    const acts = allActs
      .filter((a) => a.date >= range.start && a.date <= range.end)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
    const completedTasksList = allTasks
      .filter((t) => t.status === 'DONE' && t.completed_at && t.completed_at.slice(0, 10) >= range.start && t.completed_at.slice(0, 10) <= range.end)
      .sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''));

    const prevActs = allActs.filter((a) => a.date >= prevStart && a.date <= prevEnd);
    const prevTasksDone = allTasks.filter((t) => t.status === 'DONE' && t.completed_at && t.completed_at.slice(0, 10) >= prevStart && t.completed_at.slice(0, 10) <= prevEnd).length;

    const tasksDone = completedTasksList.length;
    const overdue = listTasks({ overdue_only: true }).length;
    const totalMin = acts.reduce((s, a) => s + num(a.duration_minutes), 0);
    const prevTotalMin = prevActs.reduce((s, a) => s + num(a.duration_minutes), 0);

    const focusAvg = acts.length ? Math.round((acts.reduce((s, a) => s + num(a.focus_score, 0), 0) / acts.length) * 10) / 10 : 0;
    const prevFocusAvg = prevActs.length ? Math.round((prevActs.reduce((s, a) => s + num(a.focus_score, 0), 0) / prevActs.length) * 10) / 10 : 0;
    const moodAvg = acts.length ? Math.round((acts.reduce((s, a) => s + num(a.mood_score, 0), 0) / acts.length) * 10) / 10 : 0;

    const dailyTarget = Math.max(15, num(DB.getSetting('daily_focus_target_min', 180), 180));
    const weeklyTarget = Math.max(60, num(DB.getSetting('weekly_focus_target_min', 1260), 1260));
    const targetMin = range.isDaily
      ? dailyTarget
      : (range.type === 'WEEKLY' ? weeklyTarget : dailyTarget * daysCount);
    const targetPct = targetMin > 0 ? Math.round((totalMin / targetMin) * 100) : 0;

    const prevDelta = {
      prev_start: prevStart,
      prev_end: prevEnd,
      minutes_delta: totalMin - prevTotalMin,
      minutes_pct_change: prevTotalMin > 0 ? Math.round(((totalMin - prevTotalMin) / prevTotalMin) * 100) : (totalMin > 0 ? 100 : 0),
      activities_delta: acts.length - prevActs.length,
      tasks_delta: tasksDone - prevTasksDone,
      focus_delta: Math.round((focusAvg - prevFocusAvg) * 10) / 10,
      has_prev_data: prevActs.length > 0 || prevTasksDone > 0,
    };

    const catTotals = {};
    const typeTotals = {};
    const prjTotals = {};
    const dayTotals = {};
    const focusDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    acts.forEach((a) => {
      const mins = num(a.duration_minutes);
      const cid = a.category_id || 'cat_misc';
      const cname = (cats[cid] && cats[cid].name) || 'General';
      const ccolor = (cats[cid] && cats[cid].color) || '#64748b';
      if (!catTotals[cid]) catTotals[cid] = { category_id: cid, name: cname, color: ccolor, minutes: 0, count: 0 };
      catTotals[cid].minutes += mins;
      catTotals[cid].count += 1;

      const tkey = a.activity_type || 'OTHER';
      if (!typeTotals[tkey]) typeTotals[tkey] = { type: tkey, minutes: 0, count: 0 };
      typeTotals[tkey].minutes += mins;
      typeTotals[tkey].count += 1;

      const pid = a.project_id || '_none';
      const pname = pid === '_none' ? 'Unassigned' : ((prjs[pid] && prjs[pid].name) || 'Project');
      const pcolor = pid === '_none' ? '#64748b' : ((prjs[pid] && prjs[pid].color) || '#3b82f6');
      if (!prjTotals[pid]) prjTotals[pid] = { project_id: pid === '_none' ? '' : pid, name: pname, color: pcolor, minutes: 0, count: 0 };
      prjTotals[pid].minutes += mins;
      prjTotals[pid].count += 1;

      const dkey = a.date;
      if (!dayTotals[dkey]) dayTotals[dkey] = { date: dkey, minutes: 0, count: 0, focusSum: 0 };
      dayTotals[dkey].minutes += mins;
      dayTotals[dkey].count += 1;
      dayTotals[dkey].focusSum += num(a.focus_score, 0);

      const fs = Math.min(5, Math.max(1, Math.round(num(a.focus_score, 4))));
      focusDist[fs] += 1;
    });

    const withPct = (arr) => arr
      .sort((a, b) => b.minutes - a.minutes)
      .map((item) => ({ ...item, pct: totalMin > 0 ? Math.round((item.minutes / totalMin) * 100) : 0 }));

    const topCategories = withPct(Object.values(catTotals));
    const typeBreakdown = withPct(Object.values(typeTotals));
    const projectBreakdown = withPct(Object.values(prjTotals));

    const dailyBreakdown = [];
    const maxSeriesDays = Math.min(daysCount, 90);
    for (let i = 0; i < maxSeriesDays; i++) {
      const dt = S.addDays(range.start, i);
      const entry = dayTotals[dt];
      dailyBreakdown.push({
        date: dt,
        label: daysCount <= 7 ? dt.slice(5) : dt.slice(8),
        minutes: entry ? entry.minutes : 0,
        count: entry ? entry.count : 0,
        focus_avg: entry && entry.count ? Math.round((entry.focusSum / entry.count) * 10) / 10 : 0,
      });
    }

    const activeDays = Object.keys(dayTotals).length;
    const avgDailyMinutes = activeDays > 0 ? Math.round(totalMin / (range.isDaily ? 1 : daysCount)) : 0;
    const bestDayEntry = Object.values(dayTotals).sort((a, b) => b.minutes - a.minutes)[0] || null;
    const bestDay = bestDayEntry ? { date: bestDayEntry.date, minutes: bestDayEntry.minutes, count: bestDayEntry.count } : null;

    const activitiesList = acts.slice(0, 100).map((a) => ({
      id: a.id,
      title: a.title,
      date: a.date,
      category_name: (cats[a.category_id] && cats[a.category_id].name) || 'General',
      category_color: (cats[a.category_id] && cats[a.category_id].color) || '#64748b',
      activity_type: a.activity_type || 'OTHER',
      duration_minutes: num(a.duration_minutes),
      focus_score: num(a.focus_score, 0),
      mood_score: num(a.mood_score, 0),
      project_name: a.project_id && prjs[a.project_id] ? prjs[a.project_id].name : '',
      attachment_count: window.PATPRS.Files ? window.PATPRS.Files.parseMeta(a.attachments_json).length : 0,
    }));

    const tasksSummaryList = completedTasksList.slice(0, 100).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority || 'MEDIUM',
      completed_date: (t.completed_at || '').slice(0, 10),
      project_name: t.project_id && prjs[t.project_id] ? prjs[t.project_id].name : '',
      estimated_minutes: num(t.estimated_minutes, 0),
      actual_minutes: num(t.actual_minutes, 0),
    }));

    const suggestions = [];
    if (acts.length === 0) {
      suggestions.push('No activities logged in this period yet. Start with one focused 25-minute timer session today.');
    } else {
      if (totalMin < targetMin) {
        const gap = targetMin - totalMin;
        suggestions.push(`You are ${Math.round(gap / 60 * 10) / 10}h below your target of ${Math.round(targetMin / 60 * 10) / 10}h (${targetPct}% reached). Try scheduling one focused block.`);
      } else {
        suggestions.push(`Strong consistency! You achieved ${targetPct}% of your target (${Math.round(totalMin / 60 * 10) / 10}h / ${Math.round(targetMin / 60 * 10) / 10}h).`);
      }
      if (prevDelta.has_prev_data && prevDelta.minutes_delta !== 0) {
        const dir = prevDelta.minutes_delta > 0 ? 'up' : 'down';
        suggestions.push(`Focus time is ${dir} ${Math.abs(prevDelta.minutes_pct_change)}% (${Math.round(Math.abs(prevDelta.minutes_delta) / 60 * 10) / 10}h) compared to the previous ${daysCount}-day period.`);
      }
      if (topCategories.length && topCategories[0].pct >= 55 && topCategories.length > 1) {
        suggestions.push(`${topCategories[0].name} takes ${topCategories[0].pct}% of your time — check if other goals need attention.`);
      }
      if (bestDay && !range.isDaily) {
        suggestions.push(`Peak day: ${bestDay.date} with ${Math.round(bestDay.minutes / 60 * 10) / 10}h across ${bestDay.count} session(s).`);
      }
      if (focusAvg > 0 && focusAvg < 3.5) {
        suggestions.push(`Average focus rating is ${focusAvg}/5. Consider shorter Pomodoro blocks and reducing context switches.`);
      }
      if (moodAvg > 0 && moodAvg < 3.0) {
        suggestions.push(`Average energy/mood is ${moodAvg}/5. Plan lighter blocks or extra recovery breaks.`);
      }
      if (overdue > 0) {
        suggestions.push(`You have ${overdue} overdue task(s). Triage or reschedule them before starting new work.`);
      }
    }

    const periodText = range.isDaily ? range.start : `${range.start} to ${range.end}`;
    const summary = `${range.label} (${periodText}): ${Math.round(totalMin / 60 * 10) / 10}h logged (${targetPct}% of target) across ${acts.length} activities & ${activeDays}/${daysCount} active day(s), ${tasksDone} task(s) completed, avg focus ${focusAvg}/5, mood ${moodAvg}/5.`;
    return {
      mode: range.mode,
      report_type: range.type,
      is_daily: range.isDaily,
      days_count: daysCount,
      week_start: range.start,
      week_end: range.end,
      period_label: range.label,
      total_minutes: totalMin,
      target_minutes: targetMin,
      target_pct: targetPct,
      active_days: activeDays,
      avg_daily_minutes: avgDailyMinutes,
      activity_count: acts.length,
      tasks_completed: tasksDone,
      focus_avg: focusAvg,
      mood_avg: moodAvg,
      best_day: bestDay,
      prev_delta: prevDelta,
      top_categories: topCategories,
      type_breakdown: typeBreakdown,
      project_breakdown: projectBreakdown,
      daily_breakdown: dailyBreakdown,
      focus_distribution: focusDist,
      activities_list: activitiesList,
      completed_tasks_list: tasksSummaryList,
      summary_text: summary,
      suggestions,
    };
  }

  function isValidEmail(addr) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(addr || '').trim());
  }

  function getReportEmails() {
    const Auth = window.PATPRS.Auth;
    const user = Auth && Auth.getUser ? Auth.getUser() : null;
    const fallbackPrimary = user && user.mode === 'google' && isValidEmail(user.email) ? user.email : '';
    const primary = cleanStr(DB.getSetting('report_primary_email', '')) || fallbackPrimary;
    const alt = cleanStr(DB.getSetting('report_alt_email', ''));
    return { primary, alt };
  }

  function saveReportEmails(primary, alt) {
    const p = cleanStr(primary);
    const a = cleanStr(alt);
    if (p && !isValidEmail(p)) throw new Error('Primary email address is invalid.');
    if (a && !isValidEmail(a)) throw new Error('Alternative email address is invalid.');
    DB.setSetting('report_primary_email', p, 'string', 'reports', 'Primary email for daily and weekly reports');
    DB.setSetting('report_alt_email', a, 'string', 'reports', 'Alternative CC email for daily and weekly reports');
    return { primary: p, alt: a };
  }

  function formatReportEmail(report) {
    const r = report || buildReport('today');
    const hrs = (m) => {
      const n = Math.max(0, Math.round(Number(m) || 0));
      const h = Math.floor(n / 60);
      const rem = n % 60;
      if (h === 0) return `${rem}m`;
      if (rem === 0) return `${h}h`;
      return `${h}h ${rem}m`;
    };
    const dateRange = r.is_daily ? r.week_start : `${r.week_start} to ${r.week_end}`;
    const subject = `PATPRS ${r.period_label} (${dateRange})`;
    const lines = [
      `PATPRS — ${r.period_label}`,
      `Period: ${dateRange} (${r.days_count || 1} day(s))`,
      '----------------------------------------',
      `Focus Time:       ${hrs(r.total_minutes)} (${r.target_pct || 0}% of ${hrs(r.target_minutes || 0)} target)`,
      `Activities:       ${r.activity_count} (${r.active_days || 0} active day(s))`,
      `Tasks Completed:  ${r.tasks_completed}`,
      `Avg Focus Rating: ${r.focus_avg}/5`,
      `Avg Mood Rating:  ${r.mood_avg || 0}/5`,
    ];
    if (r.prev_delta && r.prev_delta.has_prev_data) {
      const sign = r.prev_delta.minutes_delta > 0 ? '+' : r.prev_delta.minutes_delta < 0 ? '-' : '';
      lines.push(`vs Previous:      ${sign}${hrs(Math.abs(r.prev_delta.minutes_delta))} (${r.prev_delta.minutes_pct_change > 0 ? '+' : ''}${r.prev_delta.minutes_pct_change}%)`);
    }
    if (r.best_day && !r.is_daily) {
      lines.push(`Peak Day:         ${r.best_day.date} (${hrs(r.best_day.minutes)})`);
    }
    lines.push('');
    if (Array.isArray(r.top_categories) && r.top_categories.length) {
      lines.push('Categories:');
      r.top_categories.slice(0, 6).forEach((c) => lines.push(`  • ${c.name}: ${hrs(c.minutes)} (${c.pct || 0}%)`));
      lines.push('');
    }
    if (Array.isArray(r.type_breakdown) && r.type_breakdown.length) {
      lines.push('Activity Types:');
      r.type_breakdown.slice(0, 6).forEach((t) => lines.push(`  • ${t.type.replace(/_/g, ' ')}: ${hrs(t.minutes)} (${t.pct || 0}%)`));
      lines.push('');
    }
    if (Array.isArray(r.suggestions) && r.suggestions.length) {
      lines.push('Actionable Insights:');
      r.suggestions.forEach((s) => lines.push(`  - ${s}`));
      lines.push('');
    }
    lines.push('— Sent from PATPRS (Built by HackerG)');
    return { subject, body: lines.join('\n') };
  }

  function buildReportMailtoUrl(report, primaryEmail, altEmail) {
    const p = cleanStr(primaryEmail);
    const a = cleanStr(altEmail);
    if (!isValidEmail(p)) throw new Error('Enter a valid primary email address first.');
    if (a && !isValidEmail(a)) throw new Error('Alternative email address is invalid.');
    const msg = formatReportEmail(report);
    const params = [];
    if (a) params.push('cc=' + encodeURIComponent(a));
    params.push('subject=' + encodeURIComponent(msg.subject));
    params.push('body=' + encodeURIComponent(msg.body));
    return `mailto:${encodeURIComponent(p)}?${params.join('&')}`;
  }

  function utf8ToBase64(str) {
    if (typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }

  function toBase64Url(str) {
    return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function encodeMimeHeader(value) {
    const s = String(value || '');
    if (/^[\x20-\x7e]*$/.test(s)) return s;
    return `=?UTF-8?B?${utf8ToBase64(s)}?=`;
  }

  async function sendReportViaGmail(report, primaryEmail, altEmail, opts) {
    const Auth = window.PATPRS.Auth;
    if (!Auth || !Auth.isGoogleMode()) {
      throw new Error('Sign in with Google to send reports directly via Gmail (or use "Send via Email App").');
    }
    const p = cleanStr(primaryEmail);
    const a = cleanStr(altEmail);
    if (!isValidEmail(p)) throw new Error('Enter a valid primary email address first.');
    if (a && !isValidEmail(a)) throw new Error('Alternative email address is invalid.');
    saveReportEmails(p, a);

    let token = Auth.getGmailSendToken();
    if (!token) token = await Auth.requestGmailSendToken(false);

    const includePdf = !(opts && opts.attachPdf === false) && Boolean(window.PATPRS.ReportPdf);
    const msg = formatReportEmail(report);
    let rawMime = '';

    if (includePdf) {
      const pdfName = window.PATPRS.ReportPdf.filenameFor(report);
      const pdfB64 = window.PATPRS.ReportPdf.generateBase64(report);
      const wrappedPdfB64 = (pdfB64.match(/.{1,76}/g) || [pdfB64]).join('\r\n');
      const boundary = 'patprs_' + S.makeId('rpt').slice(0, 20);
      const headers = [
        `To: ${p}`,
        a ? `Cc: ${a}` : null,
        `Subject: ${encodeMimeHeader(msg.subject)}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ].filter(Boolean);
      rawMime = headers.join('\r\n') + '\r\n\r\n'
        + `--${boundary}\r\n`
        + 'Content-Type: text/plain; charset="UTF-8"\r\n'
        + 'Content-Transfer-Encoding: base64\r\n\r\n'
        + (utf8ToBase64(msg.body).match(/.{1,76}/g) || ['']).join('\r\n') + '\r\n\r\n'
        + `--${boundary}\r\n`
        + `Content-Type: application/pdf; name="${pdfName}"\r\n`
        + `Content-Disposition: attachment; filename="${pdfName}"\r\n`
        + 'Content-Transfer-Encoding: base64\r\n\r\n'
        + wrappedPdfB64 + '\r\n\r\n'
        + `--${boundary}--\r\n`;
    } else {
      const headers = [
        `To: ${p}`,
        a ? `Cc: ${a}` : null,
        `Subject: ${encodeMimeHeader(msg.subject)}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
      ].filter(Boolean);
      rawMime = headers.join('\r\n') + '\r\n\r\n' + msg.body;
    }

    const raw = toBase64Url(rawMime);

    const sendReq = (tok) => fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + tok,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    let res = await sendReq(token);
    if (res.status === 401) {
      Auth.clearGmailSendToken();
      token = await Auth.requestGmailSendToken(false);
      res = await sendReq(token);
    }
    if (res.status === 403) {
      Auth.clearGmailSendToken();
      throw new Error('Enable "Gmail API" and add scope `gmail.send` in Cloud Console, or use "Send via Email App".');
    }
    if (!res.ok) {
      throw new Error('Gmail send failed (HTTP ' + res.status + ').');
    }
    return { sent: true, to: p, cc: a, subject: msg.subject, pdfAttached: includePdf };
  }

  function saveReportSnapshot(mode, customRange) {
    const r = buildReport(mode, customRange);
    return DB.insert('weekly_reports', {
      week_start: r.week_start,
      week_end: r.week_end,
      period_label: r.period_label,
      total_minutes: r.total_minutes,
      activity_count: r.activity_count,
      tasks_completed: r.tasks_completed,
      focus_avg: r.focus_avg,
      summary_text: r.summary_text,
      suggestions_json: JSON.stringify(r.suggestions),
      snapshot_json: JSON.stringify(r),
    });
  }

  function deleteReportSnapshot(id) {
    return DB.archive('weekly_reports', id);
  }

  function exportReportCsv(report) {
    const r = report || buildReport('today');
    const headers = ['Date', 'Title', 'Category', 'Type', 'Project', 'Duration_Minutes', 'Focus_Score', 'Mood_Score', 'Attachments'];
    const rows = (r.activities_list || []).map((a) => ({
      Date: a.date,
      Title: a.title,
      Category: a.category_name,
      Type: a.activity_type,
      Project: a.project_name,
      Duration_Minutes: a.duration_minutes,
      Focus_Score: a.focus_score,
      Mood_Score: a.mood_score,
      Attachments: a.attachment_count,
    }));
    return S.toCsv(headers, rows);
  }

  function listReports() {
    return DB.list('weekly_reports').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }

  function normalizeHm(raw) {
    const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(raw || '').trim());
    if (!m) return '09:00';
    return `${String(m[1]).padStart(2, '0')}:${m[2]}`;
  }

  function getAutoWeeklyReportConfig() {
    const enabled = DB.getSetting('report_auto_weekly_enabled', 'false') === 'true';
    const rawDay = Number(DB.getSetting('report_auto_weekly_day', '1'));
    const dayOfWeek = Number.isFinite(rawDay) && rawDay >= 0 && rawDay <= 6 ? Math.round(rawDay) : 1;
    const sendTime = normalizeHm(DB.getSetting('report_auto_weekly_time', '09:00'));
    const lastSentWeek = String(DB.getSetting('report_auto_weekly_last_sent_week', '') || '');
    return { enabled, dayOfWeek, sendTime, lastSentWeek };
  }

  function saveAutoWeeklyReportConfig(enabled, dayOfWeek, sendTime) {
    const safeDay = Math.max(0, Math.min(6, Math.round(Number(dayOfWeek) || 0)));
    const safeTime = normalizeHm(sendTime);
    DB.setSetting('report_auto_weekly_enabled', enabled ? 'true' : 'false', 'boolean', 'reports', 'Automatically send weekly summary report');
    DB.setSetting('report_auto_weekly_day', String(safeDay), 'number', 'reports', 'Day of week for auto weekly report (0=Sun..6=Sat)');
    DB.setSetting('report_auto_weekly_time', safeTime, 'string', 'reports', 'Time of day (IST HH:MM) for auto weekly report');
    return { enabled: Boolean(enabled), dayOfWeek: safeDay, sendTime: safeTime, lastSentWeek: getAutoWeeklyReportConfig().lastSentWeek };
  }

  function getIstDayOfWeek() {
    const ymd = S.todayIst();
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  }

  async function maybeRunAutoWeeklyReport() {
    const cfg = getAutoWeeklyReportConfig();
    if (!cfg.enabled) return { skipped: true, reason: 'disabled' };
    const report = buildReport('prev_week');
    if (!report || !report.week_start) return { skipped: true, reason: 'no_report' };
    if (cfg.lastSentWeek === report.week_start) return { skipped: true, reason: 'already_sent' };

    const todayDow = getIstDayOfWeek();
    // Monday-based comparison so Sunday (0) sits at end of week cleanly
    const rank = (d) => (d === 0 ? 7 : d);
    if (rank(todayDow) < rank(cfg.dayOfWeek)) {
      return { skipped: true, reason: 'not_due_yet' };
    }
    if (rank(todayDow) === rank(cfg.dayOfWeek)) {
      const p = S.istParts(new Date());
      if (`${p.hour}:${p.minute}` < cfg.sendTime) {
        return { skipped: true, reason: 'not_due_time' };
      }
    }

    const emails = getReportEmails();
    const Auth = window.PATPRS.Auth;
    if (Auth && Auth.isGoogleMode() && Auth.hasGmailSendToken() && emails.primary) {
      try {
        const res = await sendReportViaGmail(report, emails.primary, emails.alt);
        saveReportSnapshot('prev_week');
        DB.setSetting('report_auto_weekly_last_sent_week', report.week_start, 'string', 'reports', 'Last week_start automatically reported');
        DB.log('INFO', 'reports', 'auto_weekly_send', `Auto-sent weekly report (${report.week_start}) to ${res.to}`);
        return { sent: true, week: report.week_start, to: res.to, cc: res.cc };
      } catch (err) {
        DB.log('WARN', 'reports', 'auto_weekly_fail', err.message);
        return { skipped: true, reason: 'send_failed', error: err.message };
      }
    }

    // Fallback when direct Gmail token isn't active: auto-save snapshot once and notify
    const alreadySaved = listReports().some((x) => x.week_start === report.week_start && x.week_end === report.week_end);
    if (!alreadySaved) {
      saveReportSnapshot('prev_week');
    }
    return { pendingManual: true, week: report.week_start, reason: emails.primary ? 'gmail_not_ready' : 'missing_email' };
  }

  // ---------- 13. Google & 14. GitHub Integrations (Read-Only, On-Demand) ----------
  function getIntegration(provider) {
    return DB.getById('integrations', provider) || {
      provider,
      enabled: false,
      account_label: '',
      scopes: '',
      last_sync_at: '',
      last_status: 'NOT_CONNECTED',
      last_summary: '',
      config_json: '{}',
    };
  }

  async function connectGitHubAccount(username, pat) {
    const cleanUser = cleanStr(username).replace(/^@+/, '');
    const cleanPat = cleanStr(pat);
    if (!cleanUser && !cleanPat) {
      throw new Error('Enter your GitHub username or paste a read-only token.');
    }
    if (pat !== undefined && cleanPat) DB.setLocalSecret('github_pat', cleanPat);
    const activePat = cleanPat || DB.getLocalSecret('github_pat');
    const headers = { Accept: 'application/vnd.github+json' };
    if (activePat) headers.Authorization = 'Bearer ' + activePat;

    const profileUrl = activePat && !cleanUser
      ? 'https://api.github.com/user'
      : `https://api.github.com/users/${encodeURIComponent(cleanUser)}`;
    const profRes = await fetch(profileUrl, { headers });
    if (!profRes.ok) {
      if (profRes.status === 404) throw new Error(`GitHub user "@${cleanUser}" was not found.`);
      if (profRes.status === 401) throw new Error('Invalid or expired GitHub token.');
      throw new Error('GitHub API returned HTTP ' + profRes.status + '. Check username or token.');
    }
    const prof = await profRes.json();
    const resolvedUser = cleanStr(prof && prof.login) || cleanUser;
    if (!resolvedUser) throw new Error('Could not resolve GitHub username.');

    const safeAvatar = prof && prof.avatar_url && S.isSafeHttpUrl(prof.avatar_url) ? String(prof.avatar_url) : '';
    const syncRes = await syncGitHubRepos(resolvedUser, undefined, {
      display_name: cleanStr(prof && prof.name) || resolvedUser,
      avatar_url: safeAvatar,
      public_repos: Number((prof && prof.public_repos) || 0),
    });
    return { username: resolvedUser, display_name: cleanStr(prof && prof.name) || resolvedUser, ...syncRes };
  }

  function disconnectGitHub() {
    DB.setLocalSecret('github_pat', '');
    DB.upsert('integrations', {
      provider: 'github',
      enabled: false,
      account_label: '',
      scopes: 'public_events (read-only)',
      last_status: 'DISCONNECTED',
      last_summary: 'GitHub disconnected.',
      config_json: JSON.stringify({ username: '', has_pat: false }),
    });
    DB.log('INFO', 'github', 'disconnect', 'Disconnected GitHub account.');
  }

  async function syncGitHubRepos(username, pat, profileMeta) {
    const cleanUser = cleanStr(username).replace(/^@+/, '');
    if (!cleanUser) throw new Error('GitHub username is required.');
    if (pat !== undefined) DB.setLocalSecret('github_pat', pat);
    const savedPat = DB.getLocalSecret('github_pat');

    const headers = { Accept: 'application/vnd.github+json' };
    if (savedPat) headers.Authorization = 'Bearer ' + savedPat;

    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}/events/public?per_page=15`, { headers });
    if (!res.ok) throw new Error('GitHub API returned HTTP ' + res.status + '. Check username or token.');
    const events = await res.json();
    let imported = 0;
    const existingRefs = new Set(DB.list('activities').map((a) => a.external_ref).filter(Boolean));
    (Array.isArray(events) ? events : []).forEach((ev) => {
      if (ev.type !== 'PushEvent' && ev.type !== 'PullRequestEvent') return;
      const ref = 'gh_' + ev.id;
      if (existingRefs.has(ref)) return;
      const repoName = (ev.repo && ev.repo.name) || 'repo';
      const date = (ev.created_at || S.todayIst()).slice(0, 10);
      saveActivity({
        title: ev.type === 'PushEvent' ? `GitHub Push: ${repoName}` : `GitHub PR: ${repoName}`,
        category_id: 'cat_dev',
        activity_type: 'CODING',
        date: S.isValidYmd(date) ? date : S.todayIst(),
        duration_minutes: 30,
        focus_score: 4,
        mood_score: 4,
        notes: 'Synced read-only from GitHub event ' + ev.id,
        source: 'GITHUB',
        external_ref: ref,
      });
      existingRefs.add(ref);
      imported++;
    });

    const existing = getIntegration('github');
    let prevCfg = {};
    try { prevCfg = JSON.parse(existing.config_json || '{}') || {}; } catch (_) {}
    const meta = profileMeta || {};
    const summary = `Checked ${(events || []).length} recent public events for @${cleanUser}; imported ${imported} new coding log(s).`;
    DB.upsert('integrations', {
      provider: 'github',
      enabled: true,
      account_label: '@' + cleanUser,
      scopes: savedPat ? 'read:user, public_repo (local token)' : 'public_events (no key required)',
      last_sync_at: S.nowIstIso(),
      last_status: 'OK',
      last_summary: summary,
      config_json: JSON.stringify({
        username: cleanUser,
        display_name: meta.display_name || prevCfg.display_name || '',
        avatar_url: meta.avatar_url || prevCfg.avatar_url || '',
        public_repos: meta.public_repos != null ? meta.public_repos : (prevCfg.public_repos || 0),
        has_pat: Boolean(savedPat),
      }),
    });
    DB.log('INFO', 'github', 'sync', summary);
    return { imported, summary };
  }

  // ---------- 15. Backup & Restore ----------
  function createBackup(label, reason) {
    const snap = DB.exportSnapshot({ excludeBackups: true });
    const json = JSON.stringify(snap);
    let count = 0;
    Object.keys(snap.tables).forEach((t) => {
      if (t !== 'system_logs') count += snap.tables[t].length;
    });
    const rec = DB.insert('backups', {
      label: cleanStr(label) || ('Backup ' + S.todayIst()),
      reason: cleanStr(reason) || 'MANUAL',
      record_count: count,
      size_bytes: json.length,
      payload_json: json,
    });
    DB.log('INFO', 'backup', 'create', `Created backup "${rec.label}" (${count} records)`);
    return rec;
  }

  function listBackups() {
    return DB.list('backups').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }

  function previewRestore(jsonObj) {
    if (!jsonObj || typeof jsonObj !== 'object' || !jsonObj.tables) {
      throw new Error('Invalid backup format. Missing "tables" object.');
    }
    const diffs = [];
    Object.keys(C.TABLES).forEach((t) => {
      if (t === 'backups' || t === 'system_logs') return;
      const cur = DB.list(t, { includeArchived: true }).length;
      const inc = Array.isArray(jsonObj.tables[t]) ? jsonObj.tables[t].length : 0;
      if (cur !== inc || inc > 0) diffs.push({ table: t, current: cur, incoming: inc });
    });
    return diffs;
  }

  function restoreFromSnapshot(jsonObj, label) {
    previewRestore(jsonObj);
    createBackup('Pre-Restore Safety (' + (label || S.todayIst()) + ')', 'AUTO_PRE_RESTORE');
    DB.replaceAllTables(jsonObj);
    DB.log('WARN', 'backup', 'restore', 'Restored user workspace from snapshot.');
    return true;
  }

  // ---------- 16. Import & Export (Formula-Safe CSV/JSON) ----------
  const IMPORTABLE_TABLES = ['activities', 'tasks', 'projects', 'goals', 'learning_items', 'skills', 'knowledge_notes', 'achievements', 'categories'];

  function exportTableCsv(table) {
    if (!C.TABLES[table]) throw new Error('Unknown table: ' + table);
    const cols = C.TABLES[table].columns;
    const rows = DB.list(table);
    return S.toCsv(cols, rows);
  }

  function importCsv(table, csvText, strategy) {
    if (!IMPORTABLE_TABLES.includes(table)) throw new Error('Table not importable: ' + table);
    const parsed = S.parseCsv(csvText);
    if (!parsed.headers.length) throw new Error('CSV appears to be empty.');
    const def = C.TABLES[table];
    const mode = strategy === 'update' ? 'update' : 'skip';
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const errors = [];

    parsed.records.forEach((row, idx) => {
      try {
        const lineNo = idx + 2;
        if (table === 'activities' && !cleanStr(row.title)) throw new Error(`Row ${lineNo}: missing title`);
        if (table === 'tasks' && !cleanStr(row.title)) throw new Error(`Row ${lineNo}: missing title`);
        if (table === 'projects' && !cleanStr(row.name)) throw new Error(`Row ${lineNo}: missing name`);
        if (table === 'activities' && row.duration_minutes !== undefined && (isNaN(Number(row.duration_minutes)) || Number(row.duration_minutes) <= 0)) {
          throw new Error(`Row ${lineNo}: invalid duration_minutes`);
        }

        const clean = {};
        def.columns.forEach((col) => {
          if (row[col] === undefined || row[col] === '') return;
          if (['duration_minutes', 'focus_score', 'mood_score', 'estimated_minutes', 'actual_minutes', 'progress_pct', 'target_value', 'current_value', 'total_units', 'completed_units', 'current_level', 'target_level', 'practice_hours', 'rating', 'sort_order'].includes(col)) {
            clean[col] = Number(row[col]);
          } else if (['archived', 'pinned', 'is_system'].includes(col)) {
            clean[col] = String(row[col]).toLowerCase() === 'true';
          } else {
            clean[col] = row[col];
          }
        });

        const pkVal = clean[def.pk];
        if (pkVal && DB.getById(table, pkVal)) {
          if (mode === 'update') {
            DB.update(table, pkVal, clean);
            updated++;
          } else {
            skipped++;
          }
        } else {
          DB.insert(table, clean);
          inserted++;
        }
      } catch (err) {
        errors.push(err.message);
      }
    });

    return { inserted, updated, skipped, errors };
  }

  // ---------- 18. Global Search ----------
  function globalSearch(query) {
    const q = cleanStr(query).toLowerCase();
    if (!q) return [];
    const results = [];
    const push = (module, route, id, title, subtitle) => {
      results.push({ module, route, id, title, subtitle: subtitle || '' });
    };

    DB.list('activities').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q)) {
        push('Activity', 'activities', r.id, r.title, `${r.date} · ${r.duration_minutes}m`);
      }
    });
    DB.list('tasks').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)) {
        push('Task', 'tasks', r.id, r.title, `${r.status} · ${r.priority}`);
      }
    });
    DB.list('projects').forEach((r) => {
      if ((r.name || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)) {
        push('Project', 'projects', r.id, r.name, `${r.status} · ${r.progress_pct}%`);
      }
    });
    DB.list('goals').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)) {
        push('Goal', 'goals', r.id, r.title, `${r.current_value}/${r.target_value} ${r.unit}`);
      }
    });
    DB.list('learning_items').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.provider || '').toLowerCase().includes(q)) {
        push('Learning', 'learning', r.id, r.title, `${r.completed_units}/${r.total_units} units`);
      }
    });
    DB.list('skills').forEach((r) => {
      if ((r.name || '').toLowerCase().includes(q) || (r.domain || '').toLowerCase().includes(q)) {
        push('Skill', 'skills', r.id, r.name, `Level ${r.current_level}% · ${r.practice_hours}h`);
      }
    });
    DB.list('knowledge_notes').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.content_md || '').toLowerCase().includes(q) || (r.tags || '').toLowerCase().includes(q)) {
        push('Knowledge', 'knowledge', r.id, r.title, r.note_type);
      }
    });
    DB.list('achievements').forEach((r) => {
      if ((r.title || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)) {
        push('Achievement', 'achievements', r.id, r.title, r.date);
      }
    });

    return results.slice(0, 60);
  }

  // ---------- 19. Settings & Logs ----------
  function listSettings() {
    return DB.list('settings').filter((s) => !C.SECRET_SETTING_KEYS.includes(s.key));
  }

  function listLogs() {
    return DB.list('system_logs').slice().reverse().slice(0, 100);
  }

  return {
    catMap,
    listCategories, saveCategory, deleteCategory,
    listActivities, saveActivity, deleteActivity,
    listTimeSessions, completeTimerSession,
    listTasks, saveTask, setTaskStatus, deleteTask,
    listProjects, saveProject, deleteProject,
    listGoals, saveGoal, logGoalCheckin, deleteGoal,
    listLearning, saveLearning, incrementLearningUnit, deleteLearning,
    listSkills, saveSkill, addSkillPractice, deleteSkill, skillBand,
    listNotes, saveNote, duplicateNote, toggleNotePin, toggleNoteCheckbox, findBacklinks, deleteNote,
    listAchievements, saveAchievement, deleteAchievement,
    buildHeatmapDays, computeStreaks, getDashboardData, getAnalytics,
    buildReport, saveReportSnapshot, deleteReportSnapshot, exportReportCsv, listReports,
    getReportEmails, saveReportEmails, formatReportEmail, buildReportMailtoUrl, sendReportViaGmail,
    getAutoWeeklyReportConfig, saveAutoWeeklyReportConfig, maybeRunAutoWeeklyReport,
    getIntegration, syncGitHubRepos, connectGitHubAccount, disconnectGitHub,
    createBackup, listBackups, previewRestore, restoreFromSnapshot,
    IMPORTABLE_TABLES, exportTableCsv, importCsv,
    globalSearch,
    listSettings, listLogs,
  };
})();
