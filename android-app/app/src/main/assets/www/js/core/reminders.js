/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS — Activity Check-In Reminders (Default: every 3 hours, customizable)
 *          & Android Home-Screen Widget Live Bridge
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Reminders = (function () {
  let timerId = null;
  let widgetSyncTimer = null;

  function isEnabled() {
    return window.PATPRS.DB.getSetting('reminder_enabled', 'true') !== 'false';
  }

  function getIntervalMinutes() {
    const raw = Number(window.PATPRS.DB.getSetting('reminder_interval_min', '180'));
    if (!Number.isFinite(raw) || raw < 15) return 180;
    return Math.min(720, Math.round(raw));
  }

  function formatInterval(min) {
    const m = Number(min) || 180;
    if (m % 60 === 0) return (m / 60) + ' hour' + (m === 60 ? '' : 's');
    return m + ' minutes';
  }

  function showWebNotification(isTest) {
    const min = getIntervalMinutes();
    const title = isTest ? 'PATPRS Reminder (Test)' : 'What are you working on?';
    const body = isTest
      ? `Check-in reminders are active (every ${formatInterval(min)}).`
      : `It's been ${formatInterval(min)} — tap to log your current activity!`;

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        const n = new Notification(title, { body, icon: 'assets/logo.svg' });
        n.onclick = () => {
          window.focus();
          if (window.PATPRS.Views && window.PATPRS.Views.openActivityModal) {
            window.PATPRS.Views.openActivityModal(null, () => {
              if (window.PATPRS.UI) window.PATPRS.UI.toast('Activity logged!', 'success');
            });
          }
          n.close();
        };
        return true;
      } catch (_) {}
    }
    if (window.PATPRS.UI) {
      window.PATPRS.UI.toast(title + ' — ' + body, 'info');
    }
    return false;
  }

  function applySchedule() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    const enabled = isEnabled();
    const intervalMin = getIntervalMinutes();

    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.scheduleReminder === 'function') {
      try { window.PATPRS_NATIVE.scheduleReminder(enabled, intervalMin); } catch (_) {}
    }

    if (enabled) {
      timerId = setInterval(() => showWebNotification(false), intervalMin * 60000);
    }
    syncWidget();
  }

  function isSetupDone() {
    return window.PATPRS.DB.getSetting('reminder_setup_done', 'false') === 'true';
  }

  function markSetupDone() {
    window.PATPRS.DB.setSetting('reminder_setup_done', 'true', 'boolean', 'reminders', 'Completed first-time reminder setup prompt');
  }

  function setConfig(enabled, intervalMinutes) {
    const safeMin = Math.min(720, Math.max(15, Math.round(Number(intervalMinutes) || 180)));
    window.PATPRS.DB.setSetting('reminder_enabled', enabled ? 'true' : 'false', 'boolean', 'reminders', 'Periodic activity check-in notifications');
    window.PATPRS.DB.setSetting('reminder_interval_min', String(safeMin), 'number', 'reminders', 'Check-in reminder interval in minutes');
    markSetupDone();

    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default' && !window.PATPRS_NATIVE) {
      try { Notification.requestPermission().catch(() => {}); } catch (_) {}
    }
    applySchedule();
    return { enabled, intervalMin: safeMin };
  }

  function sendTest() {
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.sendTestNotification === 'function') {
      try { window.PATPRS_NATIVE.sendTestNotification(); return true; } catch (_) {}
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().then(() => showWebNotification(true)).catch(() => showWebNotification(true));
      return true;
    }
    return showWebNotification(true);
  }

  function syncWidget() {
    if (!window.PATPRS_NATIVE || typeof window.PATPRS_NATIVE.updateWidget !== 'function') return;
    if (!window.PATPRS.DB || !window.PATPRS.DB.getActiveSub()) return;
    try {
      const data = window.PATPRS.Domain.getDashboardData();
      const todayTxt = window.PATPRS.UI.formatMinutes(data.todayMinutes);
      const streakTxt = (data.streaks ? data.streaks.current : 0) + 'd';
      const tasksTxt = String(data.openTasks || 0);
      window.PATPRS_NATIVE.updateWidget(todayTxt, streakTxt, tasksTxt);
    } catch (_) {}
  }

  function queueWidgetSync() {
    if (widgetSyncTimer) clearTimeout(widgetSyncTimer);
    widgetSyncTimer = setTimeout(syncWidget, 400);
  }

  function init() {
    if (window.PATPRS.DB && typeof window.PATPRS.DB.onChange === 'function') {
      window.PATPRS.DB.onChange(queueWidgetSync);
    }
    applySchedule();
  }

  return {
    isEnabled,
    isSetupDone,
    markSetupDone,
    getIntervalMinutes,
    formatInterval,
    setConfig,
    applySchedule,
    sendTest,
    syncWidget,
    init,
  };
})();
