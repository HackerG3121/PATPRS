/**
 * PATPRS 2.0 — Module 11: Analytics Aggregation Service
 *
 * Computes real time-series trends, category distributions, activity types,
 * focus breakdowns, learning vs coding ratios, and task completion rates.
 */

const AnalyticsService = {
  getReport: function (payload) {
    const rawDays = Number((payload || {}).days) || 30;
    const days = rawDays === 7 || rawDays === 90 ? rawDays : 30;
    const dateKeys = DashboardService.getDateKeys(days);

    const dailyMinutes = {};
    for (let i = 0; i < dateKeys.length; i++) dailyMinutes[dateKeys[i]] = 0;

    const categories = Repository.listAll(Constants.TABLES.CATEGORIES);
    const catMap = {};
    for (let c = 0; c < categories.length; c++) {
      catMap[categories[c].id] = {
        name: String(categories[c].name || 'Uncategorized'),
        color: String(categories[c].color_hex || '#10b981'),
      };
    }

    const activities = Repository.listAll(Constants.TABLES.ACTIVITIES);
    const tasks = Repository.listAll(Constants.TABLES.TASKS);
    const startKey = dateKeys[0];

    let totalMinutes = 0;
    const byCategory = {};
    const byType = {};
    const byFocus = { deep: 0, moderate: 0, shallow: 0, unspecified: 0 };
    let codingMinutes = 0;
    let learningMinutes = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    let activeDaysInRange = 0;

    for (let a = 0; a < activities.length; a++) {
      const act = ActivityService.formatRecord(activities[a]);
      if (act.is_archived) continue;
      const day = act.start_time.slice(0, 10);
      if (day < startKey || day > dateKeys[dateKeys.length - 1]) continue;

      const mins = act.duration_minutes;
      totalMinutes += mins;
      if (dailyMinutes[day] !== undefined) dailyMinutes[day] += mins;

      // Category breakdown (keep category_id for interactive click-through!)
      const cInfo = catMap[act.category_id] || { name: 'Uncategorized', color: '#64748b' };
      const cKey = act.category_id || '__none__';
      if (!byCategory[cKey]) {
        byCategory[cKey] = { id: act.category_id || '', label: cInfo.name, minutes: 0, color: cInfo.color };
      }
      byCategory[cKey].minutes += mins;

      // Type breakdown
      const tKey = act.activity_type || 'other';
      byType[tKey] = (byType[tKey] || 0) + mins;
      if (tKey === 'coding') codingMinutes += mins;
      if (tKey === 'study') learningMinutes += mins;

      // Focus breakdown
      if (act.focus_level === 'deep' || act.focus_level === 'moderate' || act.focus_level === 'shallow') {
        byFocus[act.focus_level] += mins;
      } else {
        byFocus.unspecified += mins;
      }

      if (act.productivity_rating !== null && act.productivity_rating >= 1) {
        ratingSum += act.productivity_rating;
        ratingCount++;
      }
    }

    for (let k = 0; k < dateKeys.length; k++) {
      if (dailyMinutes[dateKeys[k]] > 0) activeDaysInRange++;
    }

    // Task completion rate (active non-archived tasks)
    let tasksTotal = 0;
    let tasksDone = 0;
    for (let t = 0; t < tasks.length; t++) {
      if (Validator.toBoolean(tasks[t].is_archived)) continue;
      tasksTotal++;
      if (tasks[t].status === 'done') tasksDone++;
    }

    const catList = Object.keys(byCategory).map(function (k) { return byCategory[k]; })
      .sort(function (a, b) { return b.minutes - a.minutes; });

    const typeList = Object.keys(byType).map(function (k) {
      return { label: k, minutes: byType[k] };
    }).sort(function (a, b) { return b.minutes - a.minutes; });

    return {
      days: days,
      period_start: startKey,
      period_end: dateKeys[dateKeys.length - 1],
      total_minutes: totalMinutes,
      daily_avg_minutes: Math.round(totalMinutes / days),
      active_days: activeDaysInRange,
      avg_rating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
      task_completion_pct: tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      tasks_done: tasksDone,
      tasks_total: tasksTotal,
      coding_vs_learning: { coding: codingMinutes, learning: learningMinutes },
      streaks: DashboardService.computeStreaks(activities),
      daily_series: dateKeys.map(function (d) {
        return { date: d, label: d.slice(5), minutes: dailyMinutes[d] || 0 };
      }),
      heatmap_series: DashboardService.buildHeatmapSeries(activities, 84),
      by_category: catList,
      by_type: typeList,
      by_focus: [
        { label: 'deep', minutes: byFocus.deep, color: '#10b981' },
        { label: 'moderate', minutes: byFocus.moderate, color: '#06b6d4' },
        { label: 'shallow', minutes: byFocus.shallow, color: '#3b82f6' },
        { label: 'unspecified', minutes: byFocus.unspecified, color: '#64748b' },
      ].filter(function (x) { return x.minutes > 0; }),
    };
  },
};
