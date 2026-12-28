/**
 * PATPRS 2.0 — Module 1: Overview Dashboard Aggregation Service
 *
 * Strictly zero invented data: every metric, streak, chart bar, and percentage
 * is calculated directly from real rows in Google Sheets.
 */

const DashboardService = {
  /**
   * Returns an array of YYYY-MM-DD strings ending today (Asia/Kolkata),
   * oldest first, of length `days`.
   */
  getDateKeys: function (days) {
    const out = [];
    const todayIso = Validator.todayDateIst();
    const baseMs = Date.parse(todayIso + 'T12:00:00' + Constants.IST_OFFSET);
    for (let i = days - 1; i >= 0; i--) {
      out.push(Validator.todayDateIst(new Date(baseMs - i * 86400000)));
    }
    return out;
  },

  /**
   * Computes current consecutive-day streak and longest streak strictly from
   * real logged activity dates with duration_minutes > 0.
   */
  computeStreaks: function (activities) {
    const activeDates = {};
    for (let i = 0; i < activities.length; i++) {
      const a = activities[i];
      if (Validator.toBoolean(a.is_archived)) continue;
      if ((Number(a.duration_minutes) || 0) <= 0) continue;
      const d = String(a.start_time || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) activeDates[d] = true;
    }

    const keys = Object.keys(activeDates).sort();
    if (keys.length === 0) return { current: 0, longest: 0, total_active_days: 0 };

    // Current streak walking backward from today (or yesterday if today has no log yet)
    const todayStr = Validator.todayDateIst();
    const baseMs = Date.parse(todayStr + 'T12:00:00' + Constants.IST_OFFSET);
    let current = 0;
    let cursorOffset = activeDates[todayStr] ? 0 : 1;
    while (true) {
      const dStr = Validator.todayDateIst(new Date(baseMs - cursorOffset * 86400000));
      if (activeDates[dStr]) {
        current++;
        cursorOffset++;
      } else {
        break;
      }
    }

    // Longest historical streak
    let longest = 1;
    let run = 1;
    for (let j = 1; j < keys.length; j++) {
      const prevMs = Date.parse(keys[j - 1] + 'T12:00:00' + Constants.IST_OFFSET);
      const currMs = Date.parse(keys[j] + 'T12:00:00' + Constants.IST_OFFSET);
      const diffDays = Math.round((currMs - prevMs) / 86400000);
      if (diffDays === 1) {
        run++;
        if (run > longest) longest = run;
      } else {
        run = 1;
      }
    }

    return { current: current, longest: longest, total_active_days: keys.length };
  },

  /**
   * Builds an 84-day (12-week) GitHub-style intensity heatmap series from real activities.
   */
  buildHeatmapSeries: function (activities, totalDays) {
    const days = totalDays || 84;
    const keys = this.getDateKeys(days);
    const map = {};
    for (let k = 0; k < keys.length; k++) map[keys[k]] = { minutes: 0, count: 0 };

    for (let i = 0; i < activities.length; i++) {
      const a = activities[i];
      if (Validator.toBoolean(a.is_archived)) continue;
      const day = String(a.start_time || '').slice(0, 10);
      if (map[day]) {
        map[day].minutes += Math.max(0, Number(a.duration_minutes) || 0);
        map[day].count++;
      }
    }

    return keys.map(function (d) {
      const mins = map[d].minutes;
      const level = mins >= 120 ? 4 : (mins >= 60 ? 3 : (mins >= 30 ? 2 : (mins > 0 ? 1 : 0)));
      return { date: d, minutes: mins, count: map[d].count, level: level };
    });
  },

  getOverview: function () {
    const todayStr = Validator.todayDateIst();
    const dateKeys7 = this.getDateKeys(7);
    const dayMap = {};
    for (let k = 0; k < dateKeys7.length; k++) dayMap[dateKeys7[k]] = 0;

    const activities = Repository.listAll(Constants.TABLES.ACTIVITIES);
    const tasksData = TaskService.list({});
    const projectsData = ProjectService.list({});
    const goalsData = GoalService.list({});
    const timerState = TimeTrackerService.getState({ limit: 5 });

    const displayNameRow = Repository.findById(Constants.TABLES.SETTINGS, 'display_name');
    const targetRow = Repository.findById(Constants.TABLES.SETTINGS, 'daily_focus_target_mins');
    const displayName = displayNameRow && displayNameRow.value ? String(displayNameRow.value) : 'Operator';
    const dailyTargetMins = targetRow ? Math.max(15, Number(targetRow.value) || 240) : 240;

    let todayMinutes = 0;
    let weekMinutes = 0;
    const recentActivities = [];

    for (let i = 0; i < activities.length; i++) {
      const a = ActivityService.formatRecord(activities[i]);
      if (a.is_archived) continue;
      const dayKey = a.start_time.slice(0, 10);
      if (dayKey === todayStr) todayMinutes += a.duration_minutes;
      if (dayMap[dayKey] !== undefined) {
        dayMap[dayKey] += a.duration_minutes;
        weekMinutes += a.duration_minutes;
      }
      recentActivities.push(a);
    }

    recentActivities.sort(function (a, b) {
      return String(b.start_time || b.created_at).localeCompare(String(a.start_time || a.created_at));
    });

    const streaks = this.computeStreaks(activities);
    const openTasks = (tasksData.items || []).filter(function (t) { return t.status !== 'done'; }).slice(0, 5);
    const activeGoals = (goalsData.items || []).filter(function (g) { return g.status !== 'completed' && g.status !== 'cancelled'; }).slice(0, 4);

    return {
      display_name: displayName,
      today_date: todayStr,
      daily_target_mins: dailyTargetMins,
      today_minutes: todayMinutes,
      today_target_pct: Math.min(100, Math.round((todayMinutes / dailyTargetMins) * 100)),
      week_minutes: weekMinutes,
      streaks: streaks,
      tasks_counts: tasksData.counts,
      projects_counts: projectsData.counts,
      active_timer: timerState.active_session,
      weekly_series: dateKeys7.map(function (d) {
        return { date: d, label: d.slice(5), minutes: dayMap[d] || 0 };
      }),
      heatmap_series: this.buildHeatmapSeries(activities, 84),
      recent_activities: recentActivities.slice(0, 5),
      open_tasks: openTasks,
      active_goals: activeGoals,
    };
  },
};
