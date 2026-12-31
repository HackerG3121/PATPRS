/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Schemas, Enums, Structural Defaults & Navigation Metadata
 * Strictly zero invented activity data.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.CONSTANTS = (function () {
  const APP_VERSION = '3.15.0';
  const TIMEZONE = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.TIMEZONE) || 'Asia/Kolkata';

  const TABLES = {
    activities: {
      prefix: 'act',
      pk: 'id',
      columns: ['id', 'title', 'category_id', 'activity_type', 'date', 'start_time', 'end_time', 'duration_minutes', 'project_id', 'task_id', 'focus_score', 'mood_score', 'notes', 'attachments_json', 'source', 'external_ref', 'created_at', 'updated_at', 'archived'],
    },
    time_sessions: {
      prefix: 'tim',
      pk: 'id',
      columns: ['id', 'title', 'mode', 'category_id', 'project_id', 'task_id', 'planned_minutes', 'actual_minutes', 'started_at', 'ended_at', 'status', 'activity_id', 'notes', 'created_at', 'updated_at', 'archived'],
    },
    tasks: {
      prefix: 'tsk',
      pk: 'id',
      columns: ['id', 'title', 'description', 'status', 'priority', 'category_id', 'project_id', 'due_date', 'estimated_minutes', 'actual_minutes', 'tags', 'completed_at', 'source', 'external_ref', 'created_at', 'updated_at', 'archived'],
    },
    projects: {
      prefix: 'prj',
      pk: 'id',
      columns: ['id', 'name', 'description', 'category_id', 'status', 'priority', 'start_date', 'target_date', 'progress_pct', 'progress_mode', 'github_repo', 'color', 'tags', 'attachments_json', 'created_at', 'updated_at', 'archived'],
    },
    goals: {
      prefix: 'gol',
      pk: 'id',
      columns: ['id', 'title', 'description', 'category_id', 'project_id', 'horizon', 'metric_type', 'target_value', 'current_value', 'unit', 'start_date', 'target_date', 'status', 'created_at', 'updated_at', 'archived'],
    },
    goal_checkins: {
      prefix: 'gck',
      pk: 'id',
      columns: ['id', 'goal_id', 'date', 'delta', 'value_after', 'note', 'created_at', 'updated_at', 'archived'],
    },
    learning_items: {
      prefix: 'lrn',
      pk: 'id',
      columns: ['id', 'title', 'resource_type', 'provider', 'url', 'category_id', 'project_id', 'skill_id', 'total_units', 'completed_units', 'status', 'rating', 'notes', 'completed_at', 'created_at', 'updated_at', 'archived'],
    },
    skills: {
      prefix: 'skl',
      pk: 'id',
      columns: ['id', 'name', 'category_id', 'domain', 'current_level', 'target_level', 'practice_hours', 'last_practiced_date', 'notes', 'created_at', 'updated_at', 'archived'],
    },
    knowledge_notes: {
      prefix: 'nt',
      pk: 'id',
      columns: ['id', 'title', 'note_type', 'category_id', 'project_id', 'tags', 'content_md', 'source_url', 'pinned', 'created_at', 'updated_at', 'archived'],
    },
    achievements: {
      prefix: 'ach',
      pk: 'id',
      columns: ['id', 'title', 'description', 'date', 'category_id', 'project_id', 'impact_level', 'evidence_url', 'source', 'created_at', 'updated_at', 'archived'],
    },
    categories: {
      prefix: 'cat',
      pk: 'id',
      columns: ['id', 'name', 'slug', 'group', 'color', 'icon', 'is_system', 'sort_order', 'created_at', 'updated_at', 'archived'],
    },
    weekly_reports: {
      prefix: 'rpt',
      pk: 'id',
      columns: ['id', 'week_start', 'week_end', 'period_label', 'total_minutes', 'activity_count', 'tasks_completed', 'focus_avg', 'summary_text', 'suggestions_json', 'snapshot_json', 'created_at', 'updated_at', 'archived'],
    },
    integrations: {
      prefix: 'int',
      pk: 'provider',
      columns: ['provider', 'enabled', 'account_label', 'scopes', 'last_sync_at', 'last_status', 'last_summary', 'config_json', 'updated_at'],
    },
    backups: {
      prefix: 'bkp',
      pk: 'id',
      columns: ['id', 'label', 'reason', 'record_count', 'size_bytes', 'payload_json', 'created_at', 'updated_at', 'archived'],
    },
    settings: {
      prefix: 'set',
      pk: 'key',
      columns: ['key', 'value', 'type', 'group', 'description', 'updated_at'],
    },
    system_logs: {
      prefix: 'log',
      pk: 'id',
      columns: ['id', 'timestamp', 'level', 'module', 'action', 'message', 'meta_json', 'updated_at'],
    },
  };

  const DEFAULT_CATEGORIES = [
    { id: 'cat_dev', name: 'Coding & Dev', slug: 'coding-dev', group: 'CORE', color: '#10b981', icon: 'code', is_system: true, sort_order: 1 },
    { id: 'cat_learn', name: 'Learning', slug: 'learning', group: 'CORE', color: '#06b6d4', icon: 'book', is_system: true, sort_order: 2 },
    { id: 'cat_proj', name: 'Projects', slug: 'projects', group: 'CORE', color: '#3b82f6', icon: 'folder', is_system: true, sort_order: 3 },
    { id: 'cat_plan', name: 'Planning & Admin', slug: 'planning-admin', group: 'CORE', color: '#8b5cf6', icon: 'check', is_system: true, sort_order: 4 },
    { id: 'cat_health', name: 'Health & Fitness', slug: 'health-fitness', group: 'CORE', color: '#22c55e', icon: 'heart', is_system: true, sort_order: 5 },
    { id: 'cat_write', name: 'Writing & Docs', slug: 'writing-docs', group: 'CORE', color: '#14b8a6', icon: 'file', is_system: true, sort_order: 6 },
    { id: 'cat_comm', name: 'Meetings & Comms', slug: 'meetings-comms', group: 'CORE', color: '#f59e0b', icon: 'users', is_system: true, sort_order: 7 },
    { id: 'cat_misc', name: 'General', slug: 'general', group: 'CORE', color: '#64748b', icon: 'tag', is_system: true, sort_order: 8 },
  ];

  const DEFAULT_SETTINGS = [
    { key: 'display_name', value: '', type: 'string', group: 'profile', description: 'Your display name' },
    { key: 'timezone', value: TIMEZONE, type: 'string', group: 'profile', description: 'Preferred timezone' },
    { key: 'daily_focus_target_min', value: '180', type: 'number', group: 'targets', description: 'Daily focus target (minutes)' },
    { key: 'weekly_focus_target_min', value: '1260', type: 'number', group: 'targets', description: 'Weekly focus target (minutes)' },
    { key: 'pomodoro_minutes', value: '25', type: 'number', group: 'timer', description: 'Default Pomodoro duration (minutes)' },
    { key: 'short_break_minutes', value: '5', type: 'number', group: 'timer', description: 'Short break duration (minutes)' },
    { key: 'week_starts_on', value: 'monday', type: 'string', group: 'reports', description: 'First day of reporting week' },
    { key: 'drive_auto_sync', value: 'true', type: 'boolean', group: 'sync', description: 'Automatically sync changes to your Google Drive' },
    { key: 'reminder_enabled', value: 'true', type: 'boolean', group: 'reminders', description: 'Enable periodic activity check-in notifications' },
    { key: 'reminder_interval_min', value: '180', type: 'number', group: 'reminders', description: 'Activity reminder interval in minutes (default 3 hours)' },
    { key: 'reminder_setup_done', value: 'false', type: 'boolean', group: 'reminders', description: 'Whether first-time reminder prompt on Home was completed' },
    { key: 'report_primary_email', value: '', type: 'string', group: 'reports', description: 'Primary email for daily and weekly reports' },
    { key: 'report_alt_email', value: '', type: 'string', group: 'reports', description: 'Alternative CC email for daily and weekly reports' },
    { key: 'report_auto_weekly_enabled', value: 'false', type: 'boolean', group: 'reports', description: 'Automatically send weekly summary report' },
    { key: 'report_auto_weekly_day', value: '1', type: 'number', group: 'reports', description: 'Day of week for auto weekly report (0=Sun..6=Sat)' },
    { key: 'report_auto_weekly_time', value: '09:00', type: 'string', group: 'reports', description: 'Time of day (IST HH:MM) for auto weekly report' },
    { key: 'report_auto_weekly_last_sent_week', value: '', type: 'string', group: 'reports', description: 'Last week_start automatically reported' },
  ];

  const ENUMS = {
    activity_type: ['DEEP_WORK', 'CODING', 'STUDY', 'MEETING', 'PLANNING', 'REVIEW', 'EXERCISE', 'ADMIN', 'OTHER'],
    task_status: ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE'],
    priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    project_status: ['PLANNING', 'ACTIVE', 'PAUSED', 'COMPLETED'],
    progress_mode: ['AUTO_TASKS', 'MANUAL'],
    goal_horizon: ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'],
    goal_status: ['ACTIVE', 'ACHIEVED', 'PAUSED', 'DROPPED'],
    metric_type: ['MINUTES', 'COUNT', 'PERCENT', 'HOURS'],
    resource_type: ['COURSE', 'BOOK', 'VIDEO', 'ARTICLE', 'DOCS', 'LAB'],
    learning_status: ['PLANNED', 'IN_PROGRESS', 'COMPLETED'],
    note_type: ['NOTE', 'SNIPPET', 'REFERENCE', 'JOURNAL', 'PLAYBOOK', 'BOOKMARK'],
    impact_level: ['SMALL', 'MEDIUM', 'MAJOR', 'MILESTONE'],
    category_group: ['CORE', 'CUSTOM'],
    category_icons: ['code', 'book', 'folder', 'check', 'heart', 'file', 'users', 'tag', 'cpu', 'zap', 'globe', 'terminal', 'award', 'target'],
  };

  const NAV_SECTIONS = [
    {
      title: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Overview', icon: 'home' },
        { id: 'activities', label: 'Activities', icon: 'activity' },
        { id: 'timer', label: 'Time Tracker', icon: 'clock' },
        { id: 'calendar', label: 'Calendar', icon: 'calendar' },
        { id: 'tasks', label: 'Tasks', icon: 'check' },
      ],
    },
    {
      title: 'Growth',
      items: [
        { id: 'projects', label: 'Projects', icon: 'folder' },
        { id: 'goals', label: 'Goals', icon: 'target' },
        { id: 'learning', label: 'Learning', icon: 'book' },
        { id: 'skills', label: 'Skills', icon: 'zap' },
      ],
    },
    {
      title: 'Insights',
      items: [
        { id: 'knowledge', label: 'Knowledge Base', icon: 'file' },
        { id: 'achievements', label: 'Achievements', icon: 'award' },
        { id: 'analytics', label: 'Analytics', icon: 'chart' },
        { id: 'reports', label: 'Reports', icon: 'report' },
      ],
    },
    {
      title: 'System',
      items: [
        { id: 'integrations', label: 'Integrations', icon: 'link' },
        { id: 'data', label: 'Backup & Data', icon: 'database' },
        { id: 'categories', label: 'Categories', icon: 'tag' },
        { id: 'search', label: 'Search', icon: 'search' },
        { id: 'settings', label: 'Settings', icon: 'settings' },
      ],
    },
  ];

  const SECRET_SETTING_KEYS = ['github_pat', 'oauth_token', 'api_secret'];

  return {
    APP_VERSION,
    TIMEZONE,
    TABLES,
    DEFAULT_CATEGORIES,
    DEFAULT_SETTINGS,
    ENUMS,
    NAV_SECTIONS,
    SECRET_SETTING_KEYS,
  };
})();
