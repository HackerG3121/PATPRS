/**
 * PATPRS 2.0 — Module 12: Weekly Report Engine
 *
 * - Builds real weekly metrics + honest week-over-week deltas (zero invented data).
 * - Generates deterministic, rule-based improvement suggestions.
 * - Renders native Google Apps Script PNG charts embedded inline (cid:) so Gmail
 *   displays real charts WITHOUT sending user data to any external image API.
 * - Delivers via send-only MailApp (script.send_mail scope).
 */

const ReportService = {
  /**
   * Computes Mon–Sun YYYY-MM-DD range for either:
   * - 'last_week': the most recently completed Monday–Sunday window (used by Monday 8 AM trigger)
   * - 'rolling_7d': the past 7 days including today (handy for live previews)
   */
  getPeriodRange: function (mode) {
    const todayStr = Validator.todayDateIst();
    const todayMs = Date.parse(todayStr + 'T12:00:00' + Constants.IST_OFFSET);
    const d = new Date(todayMs);

    let endMs;
    if (mode === 'last_week') {
      // Shift to previous Sunday in IST (0 = Sun, 1 = Mon, ... 6 = Sat)
      const istDate = new Date(todayMs + 330 * 60 * 1000);
      const dayOfWeek = istDate.getUTCDay();
      const daysSinceLastSunday = dayOfWeek === 0 ? 7 : dayOfWeek;
      endMs = todayMs - daysSinceLastSunday * 86400000;
    } else {
      endMs = todayMs;
    }

    const startMs = endMs - 6 * 86400000;
    const prevEndMs = startMs - 86400000;
    const prevStartMs = prevEndMs - 6 * 86400000;

    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(Validator.todayDateIst(new Date(startMs + i * 86400000)));
    }

    return {
      mode: mode === 'last_week' ? 'last_week' : 'rolling_7d',
      start: Validator.todayDateIst(new Date(startMs)),
      end: Validator.todayDateIst(new Date(endMs)),
      prev_start: Validator.todayDateIst(new Date(prevStartMs)),
      prev_end: Validator.todayDateIst(new Date(prevEndMs)),
      dates: dates,
    };
  },

  /**
   * Generates honest, deterministic improvement suggestions strictly from real data.
   */
  generateSuggestions: function (metrics) {
    const tips = [];

    if (metrics.total_minutes === 0) {
      tips.push({
        severity: 'info',
        title: 'No focus time logged this period',
        detail: 'Start with even one 25-minute Pomodoro session each day next week to build baseline momentum and unlock trend insights.',
      });
      return tips;
    }

    // 1. Week-over-week delta
    if (metrics.prev_total_minutes > 0) {
      const pctChange = Math.round(((metrics.total_minutes - metrics.prev_total_minutes) / metrics.prev_total_minutes) * 100);
      if (pctChange <= -15) {
        tips.push({
          severity: 'warn',
          title: 'Focus time dipped ' + Math.abs(pctChange) + '% vs prior week',
          detail: 'Logged ' + metrics.total_minutes + 'm vs ' + metrics.prev_total_minutes + 'm previously. Schedule 2 protected morning blocks early in the week.',
        });
      } else if (pctChange >= 15) {
        tips.push({
          severity: 'ok',
          title: 'Momentum up +' + pctChange + '% vs prior week',
          detail: 'You logged ' + metrics.total_minutes + 'm compared to ' + metrics.prev_total_minutes + 'm last week. Protect the routine that drove this gain.',
        });
      }
    }

    // 2. Overdue tasks
    if (metrics.overdue_tasks > 0) {
      tips.push({
        severity: 'warn',
        title: metrics.overdue_tasks + ' overdue task' + (metrics.overdue_tasks > 1 ? 's' : '') + ' need attention',
        detail: 'Review overdue items in Task Manager: complete quick wins, re-date realistic ones, or archive stale tasks.',
      });
    }

    // 3. Stale active goals (no check-in in 7+ days)
    if (metrics.stale_goals > 0) {
      tips.push({
        severity: 'info',
        title: metrics.stale_goals + ' active goal' + (metrics.stale_goals > 1 ? 's' : '') + ' missed a check-in (7+ days)',
        detail: 'Logging a quick weekly check-in keeps goals measurable and makes progress trends accurate.',
      });
    }

    // 4. Deep focus share
    if (metrics.total_minutes >= 60) {
      const deepShare = Math.round((metrics.deep_minutes / metrics.total_minutes) * 100);
      if (deepShare < 30) {
        tips.push({
          severity: 'info',
          title: 'Deep-focus share is ' + deepShare + '%',
          detail: 'Consider tagging uninterrupted sessions as "deep" and grouping shallow admin tasks into one short afternoon block.',
        });
      }
    }

    // 5. Category balance
    if (metrics.by_category.length > 1) {
      const top = metrics.by_category[0];
      const topShare = Math.round((top.minutes / metrics.total_minutes) * 100);
      if (topShare >= 75) {
        tips.push({
          severity: 'info',
          title: top.label + ' accounted for ' + topShare + '% of logged time',
          detail: 'Great focus — just verify other priorities (learning, health, or planning) are not being crowded out.',
        });
      }
    }

    if (tips.length === 0) {
      tips.push({
        severity: 'ok',
        title: 'Balanced, consistent week',
        detail: 'No overdue bottlenecks or imbalance detected. Keep logging consistently and maintain your streak.',
      });
    }

    return tips;
  },

  buildReportData: function (mode) {
    const period = this.getPeriodRange(mode || 'last_week');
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
    const goals = GoalService.list({}).items || [];
    const achievements = AchievementService.list({}).items || [];

    const dayMap = {};
    for (let d = 0; d < period.dates.length; d++) dayMap[period.dates[d]] = 0;

    let totalMinutes = 0;
    let prevTotalMinutes = 0;
    let deepMinutes = 0;
    let sessionsCount = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    const byCategoryMap = {};

    for (let i = 0; i < activities.length; i++) {
      const a = ActivityService.formatRecord(activities[i]);
      if (a.is_archived) continue;
      const day = a.start_time.slice(0, 10);

      if (day >= period.start && day <= period.end) {
        totalMinutes += a.duration_minutes;
        sessionsCount++;
        if (dayMap[day] !== undefined) dayMap[day] += a.duration_minutes;
        if (a.focus_level === 'deep') deepMinutes += a.duration_minutes;
        if (a.productivity_rating !== null && a.productivity_rating >= 1) {
          ratingSum += a.productivity_rating;
          ratingCount++;
        }
        const cInfo = catMap[a.category_id] || { name: 'Uncategorized', color: '#64748b' };
        if (!byCategoryMap[cInfo.name]) byCategoryMap[cInfo.name] = { label: cInfo.name, minutes: 0, color: cInfo.color };
        byCategoryMap[cInfo.name].minutes += a.duration_minutes;
      } else if (day >= period.prev_start && day <= period.prev_end) {
        prevTotalMinutes += a.duration_minutes;
      }
    }

    const todayStr = Validator.todayDateIst();
    let tasksCompletedInPeriod = 0;
    let overdueTasks = 0;
    for (let t = 0; t < tasks.length; t++) {
      const task = tasks[t];
      if (Validator.toBoolean(task.is_archived)) continue;
      if (task.status === 'done') {
        const doneDay = String(task.completed_at || '').slice(0, 10);
        if (doneDay >= period.start && doneDay <= period.end) tasksCompletedInPeriod++;
      } else if (task.due_date && String(task.due_date) < todayStr) {
        overdueTasks++;
      }
    }

    const staleCutoffMs = Date.now() - 7 * 86400000;
    let staleGoals = 0;
    for (let g = 0; g < goals.length; g++) {
      const goal = goals[g];
      if (goal.status === 'completed' || goal.status === 'cancelled' || goal.status === 'paused') continue;
      const lastMs = goal.last_checkin_at ? Date.parse(goal.last_checkin_at) : Date.parse(goal.created_at);
      if (!isNaN(lastMs) && lastMs < staleCutoffMs) staleGoals++;
    }

    const achievementsInPeriod = achievements.filter(function (ach) {
      return ach.achieved_at >= period.start && ach.achieved_at <= period.end;
    });

    const byCategory = Object.keys(byCategoryMap).map(function (k) { return byCategoryMap[k]; })
      .sort(function (a, b) { return b.minutes - a.minutes; });

    const metrics = {
      period_start: period.start,
      period_end: period.end,
      total_minutes: totalMinutes,
      prev_total_minutes: prevTotalMinutes,
      delta_minutes: totalMinutes - prevTotalMinutes,
      sessions_count: sessionsCount,
      deep_minutes: deepMinutes,
      avg_rating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
      tasks_completed: tasksCompletedInPeriod,
      overdue_tasks: overdueTasks,
      stale_goals: staleGoals,
      achievements_count: achievementsInPeriod.length,
      streaks: DashboardService.computeStreaks(activities),
      daily_series: period.dates.map(function (dt) {
        return { date: dt, label: dt.slice(5), minutes: dayMap[dt] || 0 };
      }),
      by_category: byCategory,
    };

    return {
      period: period,
      metrics: metrics,
      achievements: achievementsInPeriod,
      suggestions: this.generateSuggestions(metrics),
      generated_at: Validator.nowIsoIst(),
    };
  },

  /**
   * Builds inline PNG blobs using Google Apps Script's built-in Charts service
   * (zero external chart API calls — data stays inside Google).
   */
  buildNativeChartBlobs: function (metrics) {
    const blobs = {};
    if (typeof Charts === 'undefined') return blobs;

    try {
      const dailyTable = Charts.newDataTable()
        .addColumn(Charts.ColumnType.STRING, 'Day')
        .addColumn(Charts.ColumnType.NUMBER, 'Minutes');
      metrics.daily_series.forEach(function (d) {
        dailyTable.addRow([d.label, d.minutes]);
      });
      const dailyChart = Charts.newColumnChart()
        .setDataTable(dailyTable.build())
        .setTitle('Daily Focus Minutes')
        .setColors(['#10b981'])
        .setOption('backgroundColor', '#10161f')
        .setOption('titleTextStyle', { color: '#e2e8f0', fontSize: 13 })
        .setOption('hAxis', { textStyle: { color: '#94a3b8' } })
        .setOption('vAxis', { textStyle: { color: '#94a3b8' }, gridlines: { color: '#1f2d3d' } })
        .setOption('legend', { position: 'none' })
        .setDimensions(560, 260)
        .build();
      blobs.dailyChart = dailyChart.getAs('image/png').setName('daily_focus.png');
    } catch (_err) {
      // Non-fatal
    }

    if (metrics.by_category.length > 0 && metrics.total_minutes > 0) {
      try {
        const catTable = Charts.newDataTable()
          .addColumn(Charts.ColumnType.STRING, 'Category')
          .addColumn(Charts.ColumnType.NUMBER, 'Minutes');
        metrics.by_category.forEach(function (c) {
          catTable.addRow([c.label, c.minutes]);
        });
        const catChart = Charts.newPieChart()
          .setDataTable(catTable.build())
          .setTitle('Time by Category')
          .setColors(metrics.by_category.map(function (c) { return c.color || '#06b6d4'; }))
          .setOption('pieHole', 0.45)
          .setOption('backgroundColor', '#10161f')
          .setOption('titleTextStyle', { color: '#e2e8f0', fontSize: 13 })
          .setOption('legend', { textStyle: { color: '#94a3b8' } })
          .setDimensions(560, 260)
          .build();
        blobs.categoryChart = catChart.getAs('image/png').setName('category_split.png');
      } catch (_err) {
        // Non-fatal
      }
    }

    return blobs;
  },

  escapeEmailHtml: function (str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  renderEmailHtml: function (report, hasDailyChart, hasCatChart) {
    const m = report.metrics;
    const esc = this.escapeEmailHtml;
    const suggestionsHtml = report.suggestions.map(function (s) {
      const border = s.severity === 'warn' ? '#f59e0b' : (s.severity === 'ok' ? '#10b981' : '#06b6d4');
      return '<tr><td style="padding:10px 14px;background:#161f2c;border-left:3px solid ' + border + ';border-radius:4px;">' +
        '<div style="color:#e2e8f0;font-weight:600;font-size:13px;">' + esc(s.title) + '</div>' +
        '<div style="color:#94a3b8;font-size:12px;margin-top:3px;">' + esc(s.detail) + '</div>' +
        '</td></tr><tr><td style="height:8px;"></td></tr>';
    }).join('');

    const tmpl = HtmlService.createTemplateFromFile('frontend/templates/weeklyReportEmail');
    tmpl.periodLabel = m.period_start + ' to ' + m.period_end;
    tmpl.totalTime = Math.floor(m.total_minutes / 60) + 'h ' + (m.total_minutes % 60) + 'm';
    tmpl.sessionsCount = String(m.sessions_count);
    tmpl.tasksCompleted = String(m.tasks_completed);
    tmpl.streakLabel = m.streaks.current + 'd (best ' + m.streaks.longest + 'd)';
    tmpl.overdueCount = String(m.overdue_tasks);
    tmpl.deltaText = (m.delta_minutes >= 0 ? '+' : '') + m.delta_minutes + 'm vs prior week';
    tmpl.hasDailyChart = hasDailyChart;
    tmpl.hasCatChart = hasCatChart;
    tmpl.suggestionsHtml = suggestionsHtml;
    return tmpl.evaluate().getContent();
  },

  sendWeeklyReport: function (options) {
    const opts = options || {};
    const reportType = opts.report_type === 'weekly_scheduled' ? 'weekly_scheduled' : 'weekly_manual';
    const mode = opts.mode || (reportType === 'weekly_scheduled' ? 'last_week' : 'rolling_7d');

    const emailRow = Repository.findById(Constants.TABLES.SETTINGS, 'weekly_report_email');
    const recipient = Validator.optionalEmail(
      opts.recipient || (emailRow && emailRow.value ? emailRow.value : 'giriarumugam3121@gmail.com'),
      'Weekly report recipient email'
    );
    if (!recipient) {
      throw AppErrors.validation('Set your Gmail address in Settings → General Preferences first.');
    }

    const report = this.buildReportData(mode);
    const maskedRecipient = Security.maskEmail(recipient);

    let status = 'sent';
    let errMessage = '';

    try {
      if (typeof MailApp === 'undefined' || typeof HtmlService === 'undefined') {
        // Local preview mode (no Gmail connected)
        status = 'generated';
        errMessage = 'Preview mode: email delivery runs inside Google Apps Script.';
      } else {
        const inlineImages = this.buildNativeChartBlobs(report.metrics);
        const htmlBody = this.renderEmailHtml(
          report,
          Boolean(inlineImages.dailyChart),
          Boolean(inlineImages.categoryChart)
        );
        MailApp.sendEmail({
          to: recipient,
          subject: 'PATPRS 2.0 Weekly Report (' + report.period.start + ' → ' + report.period.end + ')',
          htmlBody: htmlBody,
          inlineImages: inlineImages,
          name: 'PATPRS 2.0',
        });
      }
    } catch (err) {
      status = 'failed';
      errMessage = Security.redactText(err && err.message ? err.message : String(err));
      LoggerService.error('reportService', 'sendWeeklyReport', errMessage);
    }

    const logEntry = Repository.insert(Constants.TABLES.REPORTS_LOG, {
      report_type: reportType,
      period_start: report.period.start,
      period_end: report.period.end,
      metrics_json: JSON.stringify(report.metrics),
      suggestions_json: JSON.stringify(report.suggestions),
      delivery_channel: status === 'generated' ? 'in_app_preview' : 'email',
      recipient_masked: maskedRecipient,
      status: status,
      error_message: errMessage,
      created_at: Validator.nowIsoIst(),
    });

    LoggerService.info('reportService', 'sendWeeklyReport', 'Report status=' + status + ' for ' + report.period.start + '..' + report.period.end);
    return { log: logEntry, report: report, status: status, note: errMessage };
  },

  listHistory: function () {
    const rows = Repository.listAll(Constants.TABLES.REPORTS_LOG, { useCache: false });
    rows.sort(function (a, b) {
      return String(b.created_at).localeCompare(String(a.created_at));
    });
    return { items: rows.slice(0, 30) };
  },
};
