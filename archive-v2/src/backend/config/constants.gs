/**
 * PATPRS 2.0 — Global Constants, Table Schemas & Safe Allowlists
 *
 * All Google Apps Script .gs files share one global namespace.
 * Wrapping constants in a single `Constants` object avoids collisions
 * and keeps every table definition in one easy-to-audit place.
 */

const Constants = {
  APP_NAME: 'PATPRS 2.0',
  APP_FULL_NAME: 'Personal Activity Tracking & Progress Reporting System',
  APP_VERSION: '2.2.0',
  SCHEMA_VERSION: 1,
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET: '+05:30',

  // Cache defaults (seconds)
  CACHE_TTL_DEFAULT: 300, // 5 minutes
  CACHE_TTL_SETTINGS: 600, // 10 minutes
  CACHE_CHUNK_SIZE: 90000, // Safely below GAS 100 KB per-key limit
  CACHE_PREFIX: 'patprs_v1_',

  // Security & operational limits
  LOCK_TIMEOUT_MS: 10000,
  MAX_STRING_SHORT: 200,
  MAX_STRING_MEDIUM: 2000,
  MAX_STRING_LONG: 20000,
  MAX_APP_LOGS_DISPLAY: 100,
  MAX_APP_LOGS_RETENTION: 1000,

  // Table names (exact sheet tab names)
  TABLES: {
    ACTIVITIES: 'activities',
    TIME_SESSIONS: 'time_sessions',
    TASKS: 'tasks',
    PROJECTS: 'projects',
    GOALS: 'goals',
    GOAL_CHECKINS: 'goal_checkins',
    LEARNING_ITEMS: 'learning_items',
    SKILLS: 'skills',
    KNOWLEDGE_NOTES: 'knowledge_notes',
    ACHIEVEMENTS: 'achievements',
    CATEGORIES: 'categories',
    REPORTS_LOG: 'reports_log',
    SYNC_LOGS: 'sync_logs',
    APP_LOGS: 'app_logs',
    SETTINGS: 'settings',
    INTEGRATIONS_META: 'integrations_meta',
  },

  // ID prefixes for human-readable primary keys
  ID_PREFIXES: {
    activities: 'act',
    time_sessions: 'tim',
    tasks: 'tsk',
    projects: 'prj',
    goals: 'gol',
    goal_checkins: 'chk',
    learning_items: 'lrn',
    skills: 'skl',
    knowledge_notes: 'knb',
    achievements: 'ach',
    categories: 'cat',
    reports_log: 'rpt',
    sync_logs: 'syn',
    app_logs: 'log',
  },

  // Exact column definitions matching ARCHITECTURE.md (16 tables)
  SCHEMAS: {
    activities: [
      'id', 'title', 'description', 'category_id', 'project_id', 'task_id',
      'goal_id', 'activity_type', 'start_time', 'end_time', 'duration_minutes',
      'productivity_rating', 'focus_level', 'tags', 'source', 'external_id',
      'device_id', 'meta_json', 'is_archived', 'created_at', 'updated_at',
    ],
    time_sessions: [
      'id', 'title', 'mode', 'status', 'project_id', 'task_id', 'category_id',
      'activity_id', 'started_at', 'ended_at', 'paused_seconds',
      'duration_minutes', 'notes', 'created_at', 'updated_at',
    ],
    tasks: [
      'id', 'title', 'description', 'status', 'priority', 'project_id',
      'goal_id', 'category_id', 'due_date', 'estimated_minutes',
      'actual_minutes', 'completed_at', 'tags', 'source', 'external_id',
      'is_archived', 'created_at', 'updated_at',
    ],
    projects: [
      'id', 'name', 'summary', 'status', 'priority', 'category_id', 'goal_id',
      'start_date', 'target_date', 'completed_date', 'progress_pct',
      'progress_mode', 'tech_stack', 'github_repo', 'url', 'is_archived',
      'created_at', 'updated_at',
    ],
    goals: [
      'id', 'title', 'description', 'horizon', 'category_id', 'metric_unit',
      'target_value', 'current_value', 'start_date', 'target_date', 'status',
      'is_archived', 'created_at', 'updated_at',
    ],
    goal_checkins: [
      'id', 'goal_id', 'recorded_value', 'delta_value', 'note', 'recorded_at',
    ],
    learning_items: [
      'id', 'title', 'resource_type', 'provider', 'url', 'category_id',
      'skill_id', 'status', 'total_units', 'completed_units', 'progress_pct',
      'hours_spent', 'rating', 'notes', 'started_at', 'completed_at',
      'is_archived', 'created_at', 'updated_at',
    ],
    skills: [
      'id', 'name', 'category_id', 'current_level', 'target_level',
      'proficiency_band', 'hours_practiced', 'last_practiced_at', 'notes',
      'is_archived', 'created_at', 'updated_at',
    ],
    knowledge_notes: [
      'id', 'title', 'summary', 'content_md', 'note_type', 'category_id',
      'project_id', 'skill_id', 'tags', 'source_url', 'is_pinned',
      'is_archived', 'created_at', 'updated_at',
    ],
    achievements: [
      'id', 'title', 'description', 'achievement_type', 'achieved_at',
      'project_id', 'goal_id', 'skill_id', 'evidence_url', 'is_archived',
      'created_at', 'updated_at',
    ],
    categories: [
      'id', 'name', 'slug', 'scope', 'color_hex', 'icon', 'description',
      'is_default', 'is_active', 'created_at', 'updated_at',
    ],
    reports_log: [
      'id', 'report_type', 'period_start', 'period_end', 'metrics_json',
      'suggestions_json', 'delivery_channel', 'recipient_masked', 'status',
      'error_message', 'created_at',
    ],
    sync_logs: [
      'id', 'operation', 'status', 'records_fetched', 'records_created',
      'records_updated', 'records_skipped', 'duration_ms', 'summary',
      'error_details', 'created_at',
    ],
    app_logs: [
      'id', 'level', 'module', 'action', 'message', 'context_json', 'created_at',
    ],
    settings: [
      'key', 'value', 'value_type', 'description', 'updated_at',
    ],
    integrations_meta: [
      'provider', 'is_enabled', 'account_label', 'scopes_summary',
      'sync_config_json', 'last_sync_at', 'last_status', 'updated_at',
    ],
  },

  // Primary key column name per table
  PRIMARY_KEYS: {
    settings: 'key',
    integrations_meta: 'provider',
  },

  // Columns formatted explicitly as Plain Text ('@') so Sheets never alters ISO dates or IDs
  TEXT_COLUMNS: [
    'id', 'category_id', 'project_id', 'task_id', 'goal_id', 'activity_id',
    'skill_id', 'external_id', 'device_id', 'start_time', 'end_time',
    'started_at', 'ended_at', 'completed_at', 'recorded_at', 'achieved_at',
    'last_practiced_at', 'last_sync_at', 'created_at', 'updated_at',
    'due_date', 'start_date', 'target_date', 'completed_date',
    'period_start', 'period_end', 'key', 'value', 'provider',
  ],

  // Safe enum definitions
  ENUMS: {
    CATEGORY_SCOPES: [
      'global', 'activity', 'task', 'project', 'goal', 'learning', 'skill', 'knowledge',
    ],
    LOG_LEVELS: ['INFO', 'WARN', 'ERROR'],
    VALUE_TYPES: ['string', 'number', 'boolean', 'json'],
    ACTIVITY_TYPES: [
      'work', 'study', 'coding', 'meeting', 'planning', 'review', 'health', 'personal', 'other',
    ],
    ACTIVITY_SOURCES: [
      'manual', 'timer', 'google_calendar', 'google_tasks', 'github',
      'import', 'windows_agent', 'android_agent',
    ],
    FOCUS_LEVELS: ['deep', 'moderate', 'shallow'],
    TASK_STATUSES: ['backlog', 'todo', 'in_progress', 'blocked', 'done'],
    PRIORITIES: ['low', 'medium', 'high', 'critical'],
    PROJECT_STATUSES: ['planned', 'active', 'paused', 'completed', 'archived'],
    GOAL_HORIZONS: ['weekly', 'monthly', 'quarterly', 'yearly', 'long_term'],
  },

  // Allowlisted icon identifiers for Custom Categories (no arbitrary SVG/HTML)
  CATEGORY_ICONS: [
    'code', 'terminal', 'book', 'target', 'briefcase', 'zap',
    'layers', 'cpu', 'database', 'compass', 'award', 'heart',
    'clock', 'folder', 'tag', 'shield',
  ],

  // Structural default categories (taxonomy only — NOT invented activity data)
  DEFAULT_CATEGORIES: [
    {
      name: 'Development',
      slug: 'development',
      scope: 'global',
      color_hex: '#10b981',
      icon: 'code',
      description: 'Software engineering, scripting, debugging, and builds.',
    },
    {
      name: 'Learning',
      slug: 'learning',
      scope: 'global',
      color_hex: '#06b6d4',
      icon: 'book',
      description: 'Courses, documentation, tutorials, reading, and practice.',
    },
    {
      name: 'Planning',
      slug: 'planning',
      scope: 'global',
      color_hex: '#3b82f6',
      icon: 'compass',
      description: 'Roadmaps, task breakdown, reviews, and weekly goals.',
    },
    {
      name: 'Deep Work',
      slug: 'deep-work',
      scope: 'activity',
      color_hex: '#22c55e',
      icon: 'zap',
      description: 'Uninterrupted, high-focus execution blocks.',
    },
    {
      name: 'Research',
      slug: 'research',
      scope: 'knowledge',
      color_hex: '#22d3ee',
      icon: 'terminal',
      description: 'Technical notes, experiments, references, and snippets.',
    },
    {
      name: 'Personal',
      slug: 'personal',
      scope: 'global',
      color_hex: '#60a5fa',
      icon: 'heart',
      description: 'Health, routines, admin, and personal milestones.',
    },
  ],

  // Safe default application settings (NO secrets or tokens allowed here!)
  DEFAULT_SETTINGS: [
    {
      key: 'schema_version',
      value: '1',
      value_type: 'number',
      description: 'Current PATPRS 2.0 spreadsheet schema version.',
    },
    {
      key: 'display_name',
      value: 'HackerG',
      value_type: 'string',
      description: 'Name displayed in the dashboard greeting.',
    },
    {
      key: 'timezone',
      value: 'Asia/Kolkata',
      value_type: 'string',
      description: 'Primary IANA timezone for dates, analytics, and weekly report.',
    },
    {
      key: 'date_format',
      value: 'YYYY-MM-DD',
      value_type: 'string',
      description: 'Preferred display date format.',
    },
    {
      key: 'daily_focus_target_mins',
      value: '240',
      value_type: 'number',
      description: 'Daily focused work target in minutes (used in Phases 2 & 5).',
    },
    {
      key: 'pomodoro_minutes',
      value: '25',
      value_type: 'number',
      description: 'Default Pomodoro focus timer duration in minutes.',
    },
    {
      key: 'weekly_report_enabled',
      value: 'false',
      value_type: 'boolean',
      description: 'Enable ONLY the Monday 8:00 AM IST weekly report (activated in Phase 6).',
    },
    {
      key: 'weekly_report_email',
      value: 'giriarumugam3121@gmail.com',
      value_type: 'string',
      description: 'Recipient Gmail address for the Monday 8:00 AM weekly report.',
    },
  ],

  // Non-secret initial rows for integrations_meta (all disabled until Phase 7)
  DEFAULT_INTEGRATIONS: [
    {
      provider: 'google_calendar',
      is_enabled: false,
      account_label: '',
      scopes_summary: 'read-only (not connected yet)',
      sync_config_json: '{}',
      last_sync_at: '',
      last_status: 'never',
    },
    {
      provider: 'google_tasks',
      is_enabled: false,
      account_label: '',
      scopes_summary: 'read-only (not connected yet)',
      sync_config_json: '{}',
      last_sync_at: '',
      last_status: 'never',
    },
    {
      provider: 'github',
      is_enabled: false,
      account_label: '',
      scopes_summary: 'read-only (not connected yet)',
      sync_config_json: '{}',
      last_sync_at: '',
      last_status: 'never',
    },
  ],

  // Error codes returned inside standardized API responses
  ERROR_CODES: {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    NOT_FOUND: 'NOT_FOUND',
    CONFLICT: 'CONFLICT',
    FORBIDDEN: 'FORBIDDEN',
    CONFIG_ERROR: 'CONFIG_ERROR',
    LOCK_TIMEOUT: 'LOCK_TIMEOUT',
    INTERNAL_ERROR: 'INTERNAL_ERROR',
    NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  },

  // Automation policy guardrails (hard-coded enforcement)
  AUTOMATION_POLICY: {
    ONLY_ALLOWED_HANDLER: 'runWeeklyReportTrigger',
    DAY: 'MONDAY',
    HOUR_IST: 8,
    TIMEZONE: 'Asia/Kolkata',
    DAILY_REPORTS_ALLOWED: false,
    MONTHLY_REPORTS_ALLOWED: false,
    REMINDERS_ALLOWED: false,
    AUTO_SYNC_ALLOWED: false,
  },
};
