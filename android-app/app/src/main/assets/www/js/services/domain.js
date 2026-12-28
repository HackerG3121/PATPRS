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

  // ---------- Desktop Monitor (Opt-In Active-Window Import & Rules) ----------
  const DEFAULT_DESKTOP_RULES = [
    { keyword: 'code', category_id: 'cat_dev', activity_type: 'CODING' },
    { keyword: 'studio', category_id: 'cat_dev', activity_type: 'CODING' },
    { keyword: 'terminal', category_id: 'cat_dev', activity_type: 'CODING' },
    { keyword: 'powershell', category_id: 'cat_dev', activity_type: 'CODING' },
    { keyword: 'git', category_id: 'cat_dev', activity_type: 'CODING' },
    { keyword: 'chrome', category_id: 'cat_learn', activity_type: 'STUDY' },
    { keyword: 'notion', category_id: 'cat_write', activity_type: 'PLANNING' },
    { keyword: 'teams', category_id: 'cat_comm', activity_type: 'MEETING' },
    { keyword: 'meet', category_id: 'cat_comm', activity_type: 'MEETING' },
  ];
  const DEFAULT_DESKTOP_EXCLUDES = 'password,bitwarden,1password,incognito,inprivate,bank';

  function getDesktopConfig() {
    let rules = DEFAULT_DESKTOP_RULES;
    try {
      const raw = DB.getSetting('desktop_category_rules', '');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) rules = parsed;
      }
    } catch (_) {}
    const excludes = DB.getSetting('desktop_exclude_keywords', DEFAULT_DESKTOP_EXCLUDES);
    return { rules, excludes };
  }

  function saveDesktopConfig(rules, excludes) {
    DB.setSetting('desktop_category_rules', JSON.stringify(rules || []), 'json', 'desktop', 'App keyword to category mapping rules');
    DB.setSetting('desktop_exclude_keywords', cleanStr(excludes), 'string', 'desktop', 'Comma-separated privacy exclusion keywords');
    return getDesktopConfig();
  }

  function matchDesktopRule(app, title, rules) {
    const hay = (cleanStr(app) + ' ' + cleanStr(title)).toLowerCase();
    for (const r of (rules || [])) {
      const kw = cleanStr(r.keyword).toLowerCase();
      if (kw && hay.includes(kw)) return r;
    }
    return { category_id: 'cat_dev', activity_type: 'DEEP_WORK' };
  }

  function importDesktopSessions(payload) {
    const sessions = payload && Array.isArray(payload.sessions) ? payload.sessions : (Array.isArray(payload) ? payload : []);
    if (!sessions.length) return { imported: 0, skipped: 0, excluded: 0 };
    const cfg = getDesktopConfig();
    const excludeList = cfg.excludes.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const existingRefs = new Set(DB.list('activities').map((a) => a.external_ref).filter(Boolean));
    let imported = 0;
    let skipped = 0;
    let excluded = 0;

    sessions.forEach((s) => {
      if (!s || (!s.app && !s.title)) { skipped++; return; }
      const hay = (cleanStr(s.app) + ' ' + cleanStr(s.title)).toLowerCase();
      if (excludeList.some((kw) => hay.includes(kw))) { excluded++; return; }
      const sec = num(s.duration_sec, 0);
      const mins = Math.max(1, Math.round(sec / 60));
      if (sec < 30) { skipped++; return; }
      const ref = 'desk_' + cleanStr(s.id || ((s.date || '') + '_' + (s.app || '') + '_' + (s.started_at || '')));
      if (existingRefs.has(ref)) { skipped++; return; }
      const rule = matchDesktopRule(s.app, s.title, cfg.rules);
      const date = S.isValidYmd(s.date) ? s.date : S.todayIst();
      saveActivity({
        title: `${cleanStr(s.app) || 'App'}: ${cleanStr(s.title).slice(0, 90) || 'Window Session'}`,
        category_id: rule.category_id || 'cat_misc',
        activity_type: rule.activity_type || 'DEEP_WORK',
        date,
        start_time: s.started_at ? String(s.started_at).slice(11, 16) : '',
        end_time: s.ended_at ? String(s.ended_at).slice(11, 16) : '',
        duration_minutes: mins,
        focus_score: 4,
        mood_score: 4,
        notes: `Captured by Desktop Monitor (${Math.round(sec)}s)`,
        source: 'DESKTOP',
        external_ref: ref,
      });
      existingRefs.add(ref);
      imported++;
    });

    if (imported > 0) {
      DB.setSetting('desktop_last_sync', S.nowIstIso(), 'string', 'desktop', 'Last Desktop Monitor import');
      DB.log('INFO', 'desktop', 'import', `Imported ${imported} desktop session(s) (${skipped} skipped, ${excluded} excluded)`);
    }
    return { imported, skipped, excluded };
  }

  function getDesktopSummary() {
    const today = S.todayIst();
    const deskActs = DB.list('activities').filter((a) => a.source === 'DESKTOP');
    const todayActs = deskActs.filter((a) => a.date === today);
    const todayMinutes = todayActs.reduce((s, a) => s + num(a.duration_minutes), 0);
    const totalMinutes = deskActs.reduce((s, a) => s + num(a.duration_minutes), 0);
    const appTotals = {};
    deskActs.forEach((a) => {
      const app = String(a.title || 'App').split(':')[0].trim() || 'Other';
      appTotals[app] = (appTotals[app] || 0) + num(a.duration_minutes);
    });
    const byApp = Object.keys(appTotals).map((app) => ({ app, minutes: appTotals[app] }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 8);
    return {
      todayMinutes,
      totalMinutes,
      sessionCount: deskActs.length,
      todayCount: todayActs.length,
      lastSync: DB.getSetting('desktop_last_sync', ''),
      byApp,
      recent: deskActs.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 12),
    };
  }

  // ---------- 1. Overview Dashboard & 11. Analytics ----------
  function buildHeatmapDays(numDays) {
    const count = numDays || 84;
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
      heatmap: buildHeatmapDays(84),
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
      heatmap: buildHeatmapDays(84),
    };
  }

  // ---------- 12. Weekly Reports ----------
  function buildReport(mode) {
    const today = S.todayIst();
    const curWeek = S.weekRangeMonday(today);
    const range = mode === 'prev_week'
      ? { start: S.addDays(curWeek.start, -7), end: S.addDays(curWeek.start, -1), label: 'Previous Week (Mon–Sun)' }
      : { start: S.addDays(today, -6), end: today, label: 'Rolling Last 7 Days' };

    const acts = DB.list('activities').filter((a) => a.date >= range.start && a.date <= range.end);
    const tasksDone = DB.list('tasks').filter((t) => t.status === 'DONE' && t.completed_at && t.completed_at.slice(0, 10) >= range.start && t.completed_at.slice(0, 10) <= range.end).length;
    const overdue = listTasks({ overdue_only: true }).length;
    const totalMin = acts.reduce((s, a) => s + num(a.duration_minutes), 0);
    const focusAvg = acts.length ? Math.round((acts.reduce((s, a) => s + num(a.focus_score, 0), 0) / acts.length) * 10) / 10 : 0;
    const weeklyTarget = Math.max(60, num(DB.getSetting('weekly_focus_target_min', 1260), 1260));

    const suggestions = [];
    if (acts.length === 0) {
      suggestions.push('No activities logged in this period yet. Start with one focused 25-minute timer session today.');
    } else {
      if (totalMin < weeklyTarget) {
        const gap = weeklyTarget - totalMin;
        suggestions.push(`You are ${Math.round(gap / 60 * 10) / 10}h below your weekly target of ${Math.round(weeklyTarget / 60 * 10) / 10}h. Try scheduling one daily morning block.`);
      } else {
        suggestions.push(`Great consistency! You met your weekly focus target (${Math.round(totalMin / 60 * 10) / 10}h logged).`);
      }
      if (focusAvg > 0 && focusAvg < 3.5) {
        suggestions.push(`Average focus rating is ${focusAvg}/5. Consider shorter Pomodoro blocks and reducing context switches.`);
      }
      if (overdue > 0) {
        suggestions.push(`You have ${overdue} overdue task(s). Triage or reschedule them before starting new work.`);
      }
    }

    const summary = `${range.label} (${range.start} to ${range.end}): ${Math.round(totalMin / 60 * 10) / 10}h logged across ${acts.length} activities, ${tasksDone} task(s) completed, average focus ${focusAvg}/5.`;
    return {
      week_start: range.start,
      week_end: range.end,
      period_label: range.label,
      total_minutes: totalMin,
      activity_count: acts.length,
      tasks_completed: tasksDone,
      focus_avg: focusAvg,
      summary_text: summary,
      suggestions,
    };
  }

  function saveReportSnapshot(mode) {
    const r = buildReport(mode);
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

  function listReports() {
    return DB.list('weekly_reports').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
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

  async function syncGitHubRepos(username, pat) {
    const cleanUser = cleanStr(username);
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

    const summary = `Checked ${(events || []).length} recent public events for @${cleanUser}; imported ${imported} new coding log(s).`;
    DB.upsert('integrations', {
      provider: 'github',
      enabled: true,
      account_label: '@' + cleanUser,
      scopes: 'public_events (read-only)',
      last_sync_at: S.nowIstIso(),
      last_status: 'OK',
      last_summary: summary,
      config_json: JSON.stringify({ username: cleanUser, has_pat: Boolean(savedPat) }),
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
    getDesktopConfig, saveDesktopConfig, importDesktopSessions, getDesktopSummary,
    buildHeatmapDays, computeStreaks, getDashboardData, getAnalytics,
    buildReport, saveReportSnapshot, listReports,
    getIntegration, syncGitHubRepos,
    createBackup, listBackups, previewRestore, restoreFromSnapshot,
    IMPORTABLE_TABLES, exportTableCsv, importCsv,
    globalSearch,
    listSettings, listLogs,
  };
})();
