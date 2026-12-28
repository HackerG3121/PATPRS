/**
 * PATPRS 2.0 — Central API Router (Single RPC Entry Point)
 *
 * Frontend calls `google.script.run.apiDispatch(action, payload)`.
 * Every response uses a consistent envelope:
 *   Success: { ok: true, data: ..., meta: { action, ts } }
 *   Failure: { ok: false, error: { code, message, details }, meta: { action, ts } }
 */

function apiDispatch(action, payload) {
  return Router.dispatch(action, payload);
}

const Router = {
  getRoutes: function () {
    return {
      // System & bootstrap
      'system.ping': function () {
        return {
          app: Constants.APP_NAME,
          version: Constants.APP_VERSION,
          schema_version: Constants.SCHEMA_VERSION,
          env: Env.getEnvName(),
          timezone: Constants.TIMEZONE,
          now: Validator.nowIsoIst(),
          configured: Boolean(Env.getSpreadsheetId()),
        };
      },
      'system.status': function () {
        return SettingsService.getSystemStatus();
      },
      'system.bootstrap': function () {
        return Bootstrap.run();
      },

      // Module 1: Overview Dashboard
      'dashboard.getOverview': function () { return DashboardService.getOverview(); },

      // Module 11: Analytics
      'analytics.getReport': function (p) { return AnalyticsService.getReport(p); },

      // Module 2: Activity Manager
      'activities.list': function (p) {
        return ActivityService.list(p);
      },
      'activities.create': function (p) {
        return ActivityService.create(p);
      },
      'activities.update': function (p) {
        return ActivityService.update(p);
      },
      'activities.toggleArchive': function (p) {
        return ActivityService.toggleArchive(p);
      },

      // Module 3: Time Tracker
      'timer.getState': function (p) {
        return TimeTrackerService.getState(p);
      },
      'timer.start': function (p) {
        return TimeTrackerService.start(p);
      },
      'timer.pause': function (p) {
        return TimeTrackerService.pause(p);
      },
      'timer.resume': function (p) {
        return TimeTrackerService.resume(p);
      },
      'timer.complete': function (p) {
        return TimeTrackerService.complete(p);
      },
      'timer.discard': function (p) {
        return TimeTrackerService.discard(p);
      },
      'timer.logManual': function (p) {
        return TimeTrackerService.logManual(p);
      },

      // Module 4: Task Manager
      'tasks.list': function (p) {
        return TaskService.list(p);
      },
      'tasks.create': function (p) {
        return TaskService.create(p);
      },
      'tasks.update': function (p) {
        return TaskService.update(p);
      },
      'tasks.toggleArchive': function (p) {
        return TaskService.toggleArchive(p);
      },

      // Module 5: Project Manager
      'projects.list': function (p) { return ProjectService.list(p); },
      'projects.create': function (p) { return ProjectService.create(p); },
      'projects.update': function (p) { return ProjectService.update(p); },
      'projects.toggleArchive': function (p) { return ProjectService.toggleArchive(p); },

      // Module 6: Goal Manager & Check-Ins
      'goals.list': function (p) { return GoalService.list(p); },
      'goals.create': function (p) { return GoalService.create(p); },
      'goals.update': function (p) { return GoalService.update(p); },
      'goals.checkIn': function (p) { return GoalService.checkIn(p); },
      'goals.listCheckIns': function (p) { return GoalService.listCheckIns(p); },
      'goals.toggleArchive': function (p) { return GoalService.toggleArchive(p); },

      // Module 7: Learning Tracker
      'learning.list': function (p) { return LearningService.list(p); },
      'learning.create': function (p) { return LearningService.create(p); },
      'learning.update': function (p) { return LearningService.update(p); },
      'learning.toggleArchive': function (p) { return LearningService.toggleArchive(p); },

      // Module 8: Skill Development Tracker
      'skills.list': function (p) { return SkillService.list(p); },
      'skills.create': function (p) { return SkillService.create(p); },
      'skills.update': function (p) { return SkillService.update(p); },
      'skills.logPractice': function (p) { return SkillService.logPractice(p); },
      'skills.toggleArchive': function (p) { return SkillService.toggleArchive(p); },

      // Module 9: Personal Knowledge Base
      'knowledge.list': function (p) { return KnowledgeService.list(p); },
      'knowledge.create': function (p) { return KnowledgeService.create(p); },
      'knowledge.update': function (p) { return KnowledgeService.update(p); },
      'knowledge.toggleArchive': function (p) { return KnowledgeService.toggleArchive(p); },

      // Module 10: Achievement Timeline
      'achievements.list': function (p) { return AchievementService.list(p); },
      'achievements.create': function (p) { return AchievementService.create(p); },
      'achievements.update': function (p) { return AchievementService.update(p); },
      'achievements.toggleArchive': function (p) { return AchievementService.toggleArchive(p); },

      // Module 12: Weekly Reports & Single Monday 8:00 AM IST Automation
      'reports.preview': function (p) { return ReportService.buildReportData(p.mode); },
      'reports.sendNow': function (p) { return ReportService.sendWeeklyReport(p); },
      'reports.history': function () { return ReportService.listHistory(); },
      'automation.audit': function () { return WeeklyReportTrigger.audit(); },
      'automation.enableWeekly': function () { return WeeklyReportTrigger.install(); },
      'automation.disableWeekly': function () { return WeeklyReportTrigger.remove(); },

      // Modules 13 & 14: On-Demand Read-Only Google & GitHub Integrations
      'integrations.overview': function () { return GithubSyncService.getOverview(); },
      'integrations.googleCalendarSync': function (p) { return GoogleSyncService.syncCalendar(p); },
      'integrations.googleTasksSync': function () { return GoogleSyncService.syncTasks(); },
      'integrations.githubSaveToken': function (p) { return GithubSyncService.saveToken(p); },
      'integrations.githubDisconnect': function () { return GithubSyncService.disconnect(); },
      'integrations.githubSyncNow': function () { return GithubSyncService.syncNow(); },

      // Modules 15 & 16: Backup, Restore, Import & Export
      'backup.overview': function () { return BackupService.getOverview(); },
      'backup.create': function () { return BackupService.createBackup(); },
      'backup.previewRestore': function (p) { return BackupService.previewRestore(p); },
      'backup.executeRestore': function (p) { return BackupService.executeRestore(p); },
      'data.export': function (p) { return BackupService.exportTable(p); },
      'data.import': function (p) { return BackupService.importTable(p); },

      // Module 18: Global Search
      'search.query': function (p) { return SearchService.search(p); },

      // Module 17: Custom Categories
      'categories.list': function (p) {
        return CategoryService.list(p);
      },
      'categories.create': function (p) {
        return CategoryService.create(p);
      },
      'categories.update': function (p) {
        return CategoryService.update(p);
      },
      'categories.toggleActive': function (p) {
        return CategoryService.toggleActive(p);
      },

      // Module 19: Settings & Operational Logs
      'settings.getAll': function () {
        return SettingsService.getAll();
      },
      'settings.saveBatch': function (p) {
        return SettingsService.saveBatch(p);
      },
      'logs.list': function (p) {
        return SettingsService.listAppLogs(p);
      },
    };
  },

  dispatch: function (action, payload) {
    const safeAction = String(action || '').trim();
    const meta = {
      action: safeAction,
      ts: Validator.nowIsoIst(),
    };

    try {
      if (!safeAction) {
        throw AppErrors.validation('API action name is required.');
      }
      const routes = this.getRoutes();
      const handler = routes[safeAction];
      if (typeof handler !== 'function') {
        throw AppErrors.notImplemented('Action "' + safeAction + '" is scheduled for a later phase.');
      }

      const cleanPayload = Validator.ensureObject(payload);
      const result = handler(cleanPayload);

      return {
        ok: true,
        data: result,
        meta: meta,
      };
    } catch (err) {
      const code = err && err.code ? err.code : Constants.ERROR_CODES.INTERNAL_ERROR;
      const safeMessage = Security.redactText(
        err && err.message ? err.message : 'An unexpected error occurred.'
      );
      const details = err && err.details ? Security.redactObject(err.details) : null;

      if (code === Constants.ERROR_CODES.INTERNAL_ERROR || code === Constants.ERROR_CODES.CONFIG_ERROR) {
        LoggerService.error('router', safeAction || 'unknown', safeMessage, details);
      } else {
        LoggerService.warn('router', safeAction || 'unknown', safeMessage, { code: code });
      }

      return {
        ok: false,
        error: {
          code: code,
          message: safeMessage,
          details: details,
        },
        meta: meta,
      };
    }
  },
};
