/**
 * PATPRS 2.0 — SINGLE ALLOWED SCHEDULED AUTOMATION
 *
 * Strictly enforces the single-automation policy:
 *   ONLY ONE trigger allowed: Weekly Report, Every Monday, 8:00 AM, Asia/Kolkata.
 *   Daily reports, monthly reports, reminders, and auto-sync MUST remain disabled.
 */

/**
 * Top-level handler invoked ONLY by Google's Monday 8:00 AM IST time-driven trigger.
 */
function runWeeklyReportTrigger() {
  try {
    const enabledRow = Repository.findById(Constants.TABLES.SETTINGS, 'weekly_report_enabled');
    const isEnabled = enabledRow ? Validator.toBoolean(enabledRow.value) : false;
    if (!isEnabled) {
      LoggerService.info('weeklyReportTrigger', 'run', 'Skipped: weekly_report_enabled is false.');
      return { skipped: true };
    }
    return ReportService.sendWeeklyReport({
      report_type: 'weekly_scheduled',
      mode: 'last_week',
    });
  } catch (err) {
    LoggerService.error('weeklyReportTrigger', 'run', err && err.message ? err.message : String(err));
    return { ok: false };
  }
}

const WeeklyReportTrigger = {
  HANDLER: 'runWeeklyReportTrigger',

  /**
   * Lists all installed project triggers so Settings & Reports can audit them.
   */
  audit: function () {
    if (typeof ScriptApp === 'undefined') {
      return {
        runtime_available: false,
        total_triggers: 0,
        weekly_report_installed: false,
        unexpected_triggers: [],
        policy: Constants.AUTOMATION_POLICY,
      };
    }

    const triggers = ScriptApp.getProjectTriggers();
    let weeklyCount = 0;
    const unexpected = [];

    for (let i = 0; i < triggers.length; i++) {
      const fn = triggers[i].getHandlerFunction();
      if (fn === this.HANDLER) {
        weeklyCount++;
      } else {
        unexpected.push({ handler: fn, source: String(triggers[i].getTriggerSource()) });
      }
    }

    return {
      runtime_available: true,
      total_triggers: triggers.length,
      weekly_report_installed: weeklyCount === 1,
      weekly_trigger_count: weeklyCount,
      unexpected_triggers: unexpected,
      policy: Constants.AUTOMATION_POLICY,
    };
  },

  /**
   * Removes any duplicate weekly triggers and installs EXACTLY ONE trigger:
   * Every Monday, 8:00 AM, Asia/Kolkata.
   */
  install: function () {
    if (typeof ScriptApp === 'undefined') {
      throw AppErrors.config('Trigger management is only available inside Google Apps Script.');
    }

    const emailRow = Repository.findById(Constants.TABLES.SETTINGS, 'weekly_report_email');
    if (emailRow && !String(emailRow.value || '').trim()) {
      Repository.updateById(Constants.TABLES.SETTINGS, 'weekly_report_email', {
        value: 'giriarumugam3121@gmail.com',
        updated_at: Validator.nowIsoIst(),
      });
    }

    // Clear existing copies of our weekly handler first (prevents duplicates!)
    const existing = ScriptApp.getProjectTriggers();
    for (let i = 0; i < existing.length; i++) {
      if (existing[i].getHandlerFunction() === this.HANDLER) {
        ScriptApp.deleteTrigger(existing[i]);
      }
    }

    ScriptApp.newTrigger(this.HANDLER)
      .timeBased()
      .onWeekDay(ScriptApp.WeekDay.MONDAY)
      .atHour(Constants.AUTOMATION_POLICY.HOUR_IST)
      .nearMinute(0)
      .inTimezone(Constants.AUTOMATION_POLICY.TIMEZONE)
      .create();

    Repository.updateById(Constants.TABLES.SETTINGS, 'weekly_report_enabled', {
      value: 'true',
      updated_at: Validator.nowIsoIst(),
    });

    LoggerService.info('weeklyReportTrigger', 'install', 'Installed single Monday 8:00 AM Asia/Kolkata trigger.');
    return this.audit();
  },

  remove: function () {
    if (typeof ScriptApp !== 'undefined') {
      const existing = ScriptApp.getProjectTriggers();
      for (let i = 0; i < existing.length; i++) {
        if (existing[i].getHandlerFunction() === this.HANDLER) {
          ScriptApp.deleteTrigger(existing[i]);
        }
      }
    }

    Repository.updateById(Constants.TABLES.SETTINGS, 'weekly_report_enabled', {
      value: 'false',
      updated_at: Validator.nowIsoIst(),
    });

    LoggerService.info('weeklyReportTrigger', 'remove', 'Removed weekly report trigger.');
    return this.audit();
  },
};
