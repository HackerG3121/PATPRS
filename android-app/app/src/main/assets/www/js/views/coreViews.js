/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Core Views: Overview Dashboard, Activity Manager, Time Tracker, Task Manager
 * Strictly DOM-safe (zero HTML string injection).
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;
  const DB = window.PATPRS.DB;
  const D = window.PATPRS.Domain;
  const UI = window.PATPRS.UI;
  const Charts = window.PATPRS.Charts;
  const el = UI.el;

  function openActivityModal(existing, onSaved) {
    const a = existing || {};
    const cats = D.listCategories();
    const projs = D.listProjects();
    const tasks = D.listTasks();

    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., Built auth sync engine', value: a.title || '' });
    const dateIn = el('input', { className: 'input', type: 'date', value: a.date || S.todayIst() });
    const durIn = el('input', { className: 'input', type: 'number', min: '1', max: '1440', value: String(a.duration_minutes || 45) });
    const catSel = UI.selectInput(cats.map((c) => ({ value: c.id, label: c.name })), a.category_id || (cats[0] && cats[0].id) || 'cat_dev');
    const typeSel = UI.selectInput(C.ENUMS.activity_type, a.activity_type || 'DEEP_WORK');
    const projSel = UI.selectInput([{ value: '', label: 'None' }].concat(projs.map((p) => ({ value: p.id, label: p.name }))), a.project_id || '');
    const taskSel = UI.selectInput([{ value: '', label: 'None' }].concat(tasks.map((t) => ({ value: t.id, label: t.title }))), a.task_id || '');
    const notesIn = el('textarea', { className: 'textarea', placeholder: 'Optional notes...' });
    notesIn.value = a.notes || '';
    const Files = window.PATPRS.Files;
    const uploader = Files ? Files.createUploaderWidget(a.attachments_json) : null;
    const canSaveCal = Boolean(window.PATPRS.Auth && window.PATPRS.Auth.isGoogleMode && window.PATPRS.Auth.isGoogleMode() && window.PATPRS.CalendarSync);
    const saveToCalChk = el('input', { type: 'checkbox', checked: Boolean(!a.id && a.activity_type === 'MEETING' && canSaveCal && window.PATPRS.CalendarSync.isConnected()) });
    const startTimeIn = el('input', { className: 'input', type: 'time', value: a.start_time || (S.istParts(new Date()).hour + ':' + S.istParts(new Date()).minute) });
    if (canSaveCal && !a.id) {
      typeSel.addEventListener('change', () => {
        if (typeSel.value === 'MEETING') saveToCalChk.checked = true;
      });
    }

    let focusScore = Number(a.focus_score) || 4;
    let moodScore = Number(a.mood_score) || 4;
    const makeRating = (init, onPick) => {
      const grp = el('div', { className: 'rating-group' });
      const btns = [];
      for (let i = 1; i <= 5; i++) {
        const b = el('button', {
          type: 'button',
          className: 'rating-btn' + (i === init ? ' active' : ''),
          text: String(i),
          onClick: () => {
            btns.forEach((x) => x.classList.remove('active'));
            b.classList.add('active');
            onPick(i);
          },
        });
        btns.push(b);
        grp.appendChild(b);
      }
      return grp;
    };

    const form = el('div', { className: 'form-grid' }, [
      UI.field('Title', titleIn, null, true),
      UI.field('Date', dateIn),
      UI.field('Duration (minutes)', durIn),
      UI.field('Category', catSel),
      UI.field('Activity Type', typeSel),
      UI.field('Project', projSel),
      UI.field('Linked Task', taskSel),
      UI.field('Focus Rating (1–5)', makeRating(focusScore, (v) => { focusScore = v; })),
      UI.field('Mood / Energy (1–5)', makeRating(moodScore, (v) => { moodScore = v; })),
      UI.field('Notes', notesIn, null, true),
      uploader ? UI.field('Attachments (PDF / Image / Files · max 5 MB)', uploader.node, null, true) : null,
      canSaveCal && !a.id
        ? UI.field('Start Time (for Calendar)', startTimeIn)
        : null,
      canSaveCal && !a.id
        ? UI.field('Google Calendar', el('label', { style: 'display:inline-flex;align-items:center;gap:8px;min-height:38px;cursor:pointer;' }, [saveToCalChk, 'Also save to Google Calendar']))
        : null,
    ]);

    let modal = null;
    const saveBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: a.id ? 'Save Changes' : 'Log Activity',
      onClick: async () => {
        try {
          const payload = {
            id: a.id,
            title: titleIn.value,
            date: dateIn.value,
            start_time: canSaveCal && !a.id && saveToCalChk.checked ? startTimeIn.value : (a.start_time || ''),
            duration_minutes: Number(durIn.value),
            category_id: catSel.value,
            activity_type: typeSel.value,
            project_id: projSel.value,
            task_id: taskSel.value,
            focus_score: focusScore,
            mood_score: moodScore,
            notes: notesIn.value,
            attachments_json: uploader ? uploader.getAttachmentsJson() : (a.attachments_json || '[]'),
          };
          const savedAct = D.saveActivity(payload);
          if (uploader) uploader.commitPending();
          modal.close();
          if (canSaveCal && !a.id && saveToCalChk.checked) {
            try {
              const ev = await window.PATPRS.CalendarSync.createEvent({
                title: payload.title,
                date: payload.date,
                start_time: startTimeIn.value,
                duration_minutes: payload.duration_minutes,
                description: payload.notes,
              });
              if (ev && ev.id && savedAct && savedAct.id) {
                D.saveActivity({ ...savedAct, source: 'GCAL', external_ref: String(ev.id) });
              }
              UI.toast('Saved to Activities & Google Calendar!', 'success');
            } catch (calErr) {
              UI.toast('Activity saved! Calendar error: ' + calErr.message, 'warn');
            }
          } else {
            UI.toast(a.id ? 'Activity updated.' : 'Activity logged!', 'success');
          }
          if (onSaved) onSaved();
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      },
    });
    modal = UI.openModal({
      title: a.id ? 'Edit Activity' : 'Log Activity',
      body: form,
      onClose: () => { if (uploader) uploader.cleanupUnsaved(); },
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        saveBtn,
      ],
    });
  }

  // ---------- 1. Overview Dashboard ----------
  function renderDashboard(root, app) {
    const data = D.getDashboardData();
    const cats = D.catMap();
    const user = window.PATPRS.Auth.getUser();
    const displayName = DB.getSetting('display_name', '') || (user && user.name) || 'there';

    const wrap = el('div', { className: 'stack' });

    const reportTypeSel = UI.selectInput([
      { value: 'today', label: 'Today (Daily)' },
      { value: 'yesterday', label: 'Yesterday (Daily)' },
      { value: 'rolling', label: 'Current Week (7d)' },
      { value: 'prev_week', label: 'Previous Week' },
      { value: 'month', label: 'This Month' },
    ], 'today', { style: 'width:auto;min-width:148px;', 'aria-label': 'Report period' });

    const quickSendBtn = el('button', {
      type: 'button',
      className: 'btn',
      onClick: async () => {
        const mode = reportTypeSel.value || 'today';
        const emails = D.getReportEmails();
        const isGoogle = Boolean(window.PATPRS.Auth && window.PATPRS.Auth.isGoogleMode());
        quickSendBtn.disabled = true;
        try {
          const rep = D.buildReport(mode);
          if (isGoogle) {
            if (!emails.primary) {
              UI.toast('Add your email address in Reports first.', 'warn');
              app.navigate('reports');
              return;
            }
            const res = await D.sendReportViaGmail(rep, emails.primary, emails.alt, { attachPdf: true });
            UI.toast(`${rep.period_label} (PDF + text) sent to ${res.to}${res.cc ? ' (CC: ' + res.cc + ')' : ''}!`, 'success');
            return;
          }
          const Rpdf = window.PATPRS.ReportPdf;
          const msg = D.formatReportEmail(rep);
          const pdfName = Rpdf.filenameFor(rep);
          if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.shareEmailWithPdf === 'function') {
            window.PATPRS_NATIVE.shareEmailWithPdf(emails.primary || '', emails.alt || '', msg.subject, msg.body, pdfName, Rpdf.generateBase64(rep));
            UI.toast(`Opening mail app with ${rep.period_label}...`, 'success');
            return;
          }
          const pdfBlob = Rpdf.generateBlob(rep);
          const pdfFile = typeof File === 'function' ? new File([pdfBlob], pdfName, { type: 'application/pdf' }) : null;
          if (pdfFile && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({ title: msg.subject, text: msg.body, files: [pdfFile] });
            UI.toast('Shared PDF + classic text report!', 'success');
            return;
          }
          Rpdf.downloadPdf(rep);
          if (emails.primary) {
            window.location.href = D.buildReportMailtoUrl(rep, emails.primary, emails.alt);
            UI.toast('PDF downloaded! Attach it to the opened email draft.', 'info');
          } else {
            UI.toast('PDF downloaded! Add an email in Reports to pre-fill drafts.', 'success');
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          UI.toast(err.message, 'error');
        } finally {
          quickSendBtn.disabled = false;
        }
      },
    }, [UI.icon('report', 15), 'Send Report']);

    const hero = el('div', { className: 'card', style: 'display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;' }, [
      el('div', {}, [
        el('h2', { style: 'margin:0 0 4px;font-size:18px;', text: `Welcome back, ${displayName}` }),
        el('p', { className: 'card-subtitle', text: `${data.today} · Your personal workspace synced to ${user && user.mode === 'google' ? user.email : 'this device'}.` }),
      ]),
      el('div', { className: 'toolbar-group' }, [
        el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openActivityModal(null, () => app.rerender()) }, [UI.icon('plus', 15), 'Log Activity']),
        el('button', { type: 'button', className: 'btn', onClick: () => app.navigate('timer') }, [UI.icon('clock', 15), 'Start Timer']),
        reportTypeSel,
        quickSendBtn,
      ]),
    ]);
    wrap.appendChild(hero);

    // First-time-only notification setup card on Home page
    const Rem = window.PATPRS.Reminders;
    if (Rem && !Rem.isSetupDone()) {
      const curMin = Rem.getIntervalMinutes();
      const intervalSel = UI.selectInput([
        { value: '30', label: 'Every 30 minutes' },
        { value: '60', label: 'Every 1 hour' },
        { value: '120', label: 'Every 2 hours' },
        { value: '180', label: 'Every 3 hours (Default)' },
        { value: '240', label: 'Every 4 hours' },
        { value: '360', label: 'Every 6 hours' },
      ], [30, 60, 120, 180, 240, 360].includes(curMin) ? String(curMin) : '180', { style: 'width:auto;min-width:190px;' });

      const setupCard = el('div', { className: 'card stack', style: 'border:1px solid rgba(34,211,238,0.4);gap:10px;' }, [
        el('div', { className: 'card-header', style: 'margin-bottom:0;' }, [
          el('div', {}, [
            el('h3', { className: 'card-title', text: 'Set up activity check-in notifications' }),
            el('p', { className: 'card-subtitle', text: 'Shown once — after setup, reminders arrive automatically on your timer. You can change this anytime in Settings.' }),
          ]),
          el('span', { className: 'badge badge-cyan', text: 'ONE-TIME SETUP' }),
        ]),
        el('div', { className: 'toolbar-group' }, [
          intervalSel,
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Enable Reminders',
            onClick: () => {
              const res = Rem.setConfig(true, Number(intervalSel.value));
              UI.toast(`Reminders enabled: every ${Rem.formatInterval(res.intervalMin)}.`, 'success');
              app.rerender();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-ghost',
            text: 'Not now',
            onClick: () => {
              Rem.setConfig(false, Number(intervalSel.value));
              UI.toast('Reminders off. You can turn them on anytime in Settings.', 'info');
              app.rerender();
            },
          }),
        ]),
      ]);
      wrap.appendChild(setupCard);
    }

    // Thumb-friendly 1-tap mobile quick actions strip
    wrap.appendChild(el('div', { className: 'mobile-quick-actions' }, [
      el('button', { type: 'button', className: 'mqa-btn green', onClick: () => openActivityModal(null, () => app.rerender()) }, [UI.icon('plus', 18), 'Log']),
      el('button', { type: 'button', className: 'mqa-btn cyan', onClick: () => app.navigate('timer') }, [UI.icon('clock', 18), 'Timer']),
      el('button', { type: 'button', className: 'mqa-btn blue', onClick: () => app.navigate('tasks') }, [UI.icon('check', 18), 'Tasks']),
      el('button', { type: 'button', className: 'mqa-btn', onClick: () => app.navigate('knowledge') }, [UI.icon('file', 18), 'Notes']),
    ]));

    const kpis = el('div', { className: 'kpi-strip' }, [
      el('div', { className: 'kpi-tile green' }, [
        el('span', { className: 'stat-label', text: 'Today Focus' }),
        el('span', { className: 'stat-value', text: UI.formatMinutes(data.todayMinutes) }),
        el('span', { className: 'form-hint', text: `Target ${UI.formatMinutes(data.dailyTarget)}` }),
      ]),
      el('div', { className: 'kpi-tile cyan' }, [
        el('span', { className: 'stat-label', text: 'This Week' }),
        el('span', { className: 'stat-value', text: UI.formatMinutes(data.weekMinutes) }),
        el('span', { className: 'form-hint', text: `Avg focus ${data.focusAvg}/5` }),
      ]),
      el('div', { className: 'kpi-tile blue' }, [
        el('span', { className: 'stat-label', text: 'Active Streak' }),
        el('span', { className: 'stat-value', text: `${data.streaks.current}d` }),
        el('span', { className: 'form-hint', text: `Best ${data.streaks.best}d · ${data.activeProjects} projects` }),
      ]),
      el('div', { className: 'kpi-tile ' + (data.overdueTasks > 0 ? 'danger' : 'warn') }, [
        el('span', { className: 'stat-label', text: 'Open Tasks' }),
        el('span', { className: 'stat-value', text: String(data.openTasks) }),
        el('span', { className: 'form-hint', text: data.overdueTasks > 0 ? `${data.overdueTasks} overdue` : `${data.doneTasks} completed` }),
      ]),
    ]);
    wrap.appendChild(kpis);

    // Charts row
    const trendWrap = el('div', { className: 'chart-canvas-wrap' });
    const catWrap = el('div', { className: 'chart-canvas-wrap' });
    const chartsRow = el('div', { className: 'grid-2' }, [
      el('div', { className: 'card chart-card' }, [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title', text: '7-Day Focus Trend' }),
          el('span', { className: 'badge badge-cyan', text: 'Click bar to inspect' }),
        ]),
        trendWrap,
      ]),
      el('div', { className: 'card chart-card' }, [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title', text: 'Weekly Time by Category' }),
          el('span', { className: 'badge badge-green', text: 'This week' }),
        ]),
        catWrap,
      ]),
    ]);
    wrap.appendChild(chartsRow);

    // Heatmap card
    wrap.appendChild(el('div', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', text: 'Focus Consistency Heatmap' }),
        el('span', { className: 'badge badge-blue', text: `${data.streaks.totalDays} active days` }),
      ]),
      UI.renderHeatmap(data.heatmap, (date) => app.navigate('activities', { exact_date: date }), { byDateAll: data.activityByDate, years: data.activityYears }),
    ]));

    // Recent activities + upcoming tasks
    const bottomRow = el('div', { className: 'grid-2' }, [
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title', text: 'Recent Activities' }),
          el('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: 'View All →', onClick: () => app.navigate('activities') }),
        ]),
        data.recentActivities.length
          ? el('div', { className: 'item-list' }, data.recentActivities.map((a) => {
            const cat = cats[a.category_id];
            return el('div', { className: 'checkin-row' }, [
              el('div', {}, [
                el('div', { style: 'font-weight:600;font-size:13px;', text: a.title }),
                el('div', { className: 'form-hint', text: `${a.date} · ${(cat && cat.name) || 'General'} · Focus ${a.focus_score}/5` }),
              ]),
              el('span', { className: 'badge badge-green', text: UI.formatMinutes(a.duration_minutes) }),
            ]);
          }))
          : UI.emptyState('activity', 'No activities yet', 'Log your first real activity or start a focus timer.', 'Log First Activity', () => openActivityModal(null, () => app.rerender())),
      ]),
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title', text: 'Upcoming Tasks' }),
          el('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: 'Open Tasks →', onClick: () => app.navigate('tasks') }),
        ]),
        data.upcomingTasks.length
          ? el('div', { className: 'item-list' }, data.upcomingTasks.map((t) =>
            el('div', { className: 'checkin-row' }, [
              el('div', { style: 'display:flex;align-items:center;gap:8px;min-width:0;' }, [
                el('button', {
                  type: 'button',
                  className: 'check-circle',
                  title: 'Mark done',
                  onClick: () => { D.setTaskStatus(t.id, 'DONE'); UI.toast('Task completed!', 'success'); app.rerender(); },
                }, UI.icon('check', 12)),
                el('div', { style: 'min-width:0;' }, [
                  el('div', { style: 'font-weight:600;font-size:13px;', text: t.title }),
                  el('div', { className: 'form-hint', text: t.due_date ? (t.is_overdue ? `Overdue · ${t.due_date}` : `Due ${t.due_date}`) : t.priority }),
                ]),
              ]),
              el('span', { className: 'badge ' + (t.is_overdue ? 'badge-danger' : 'badge-cyan'), text: t.priority }),
            ])
          ))
          : UI.emptyState('check', 'All clear', 'Add tasks to stay organized and automatically track project progress.', 'Go to Tasks', () => app.navigate('tasks')),
      ]),
    ]);
    wrap.appendChild(bottomRow);

    // Upcoming Google Calendar Events & Meetings card
    const CalSync = window.PATPRS.CalendarSync;
    const calConnected = Boolean(CalSync && CalSync.isConnected());
    const upcomingEvents = calConnected ? CalSync.getUpcomingEvents(5) : [];
    const calCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', text: 'Upcoming Events & Meetings' }),
        el('div', { className: 'toolbar-group' }, [
          window.PATPRS.Auth && window.PATPRS.Auth.isGoogleMode() && window.PATPRS.Views.openEventModal
            ? el('button', { type: 'button', className: 'btn btn-sm btn-primary', onClick: () => window.PATPRS.Views.openEventModal(() => app.rerender()) }, [UI.icon('plus', 13), 'Add'])
            : null,
          el('button', {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            text: calConnected ? 'Open Calendar →' : 'Connect →',
            onClick: () => app.navigate('calendar'),
          }),
        ]),
      ]),
      calConnected
        ? (upcomingEvents.length
          ? el('div', { className: 'item-list' }, upcomingEvents.map((ev) => {
            const already = CalSync.isEventLogged(ev.id);
            return el('div', { className: 'checkin-row' }, [
              el('div', { style: 'min-width:0;' }, [
                el('div', { style: 'font-weight:600;font-size:13px;', text: ev.title }),
                el('div', { className: 'form-hint', text: `${ev.date} · ${CalSync.formatEventTime(ev)}` + (ev.is_meeting ? ' · Meeting' : '') }),
              ]),
              el('div', { className: 'toolbar-group', style: 'flex-shrink:0;' }, [
                ev.meet_link ? UI.safeExternalAnchor(ev.meet_link, 'Join', 'badge badge-cyan') : null,
                el('button', {
                  type: 'button',
                  className: 'btn btn-sm' + (already ? '' : ' btn-primary'),
                  disabled: already,
                  text: already ? 'Logged' : 'Log',
                  onClick: () => {
                    const r = CalSync.logEventAsActivity(ev);
                    if (r.logged) { UI.toast('Event logged to Activities!', 'success'); app.rerender(); }
                  },
                }),
              ]),
            ]);
          }))
          : el('div', { className: 'form-hint', text: 'No upcoming events or meetings scheduled.' }))
        : UI.emptyState('calendar', 'Google Calendar not connected', 'Connect your signed-in Google account to view upcoming events and meetings here.', 'Connect Calendar', () => app.navigate('calendar')),
    ]);
    wrap.appendChild(calCard);

    root.appendChild(wrap);

    // Render charts after attach
    Charts.barChart(
      'dash-trend',
      trendWrap,
      data.trend.map((t) => t.label),
      data.trend.map((t) => t.minutes),
      {
        label: 'Minutes',
        onSelect: (idx) => {
          const d = data.trend[idx];
          if (d) app.navigate('activities', { exact_date: d.date });
        },
      }
    );
    if (data.catBreakdown.length) {
      Charts.doughnutChart(
        'dash-cat',
        catWrap,
        data.catBreakdown.map((c) => c.name),
        data.catBreakdown.map((c) => c.minutes),
        data.catBreakdown.map((c) => c.color),
        {
          onSelect: (idx) => {
            const c = data.catBreakdown[idx];
            if (c) app.navigate('activities', { category_id: c.category_id });
          },
        }
      );
    } else {
      catWrap.appendChild(el('div', { className: 'empty-state', style: 'margin-top:16px;', text: 'Log an activity this week to see your category breakdown.' }));
    }
  }

  // ---------- 2. Activity Manager ----------
  function renderActivities(root, app, params) {
    const filter = { ...(params || {}) };
    const cats = D.catMap();
    const wrap = el('div', { className: 'stack' });
    const listArea = el('div', { className: 'item-list' });
    const bannerArea = el('div');

    const qIn = el('input', { className: 'input', type: 'search', placeholder: 'Search activities...', value: filter.q || '', style: 'max-width:240px;' });
    const catSel = UI.selectInput([{ value: '', label: 'All categories' }].concat(D.listCategories().map((c) => ({ value: c.id, label: c.name }))), filter.category_id || '', { style: 'width:auto;' });
    const typeSel = UI.selectInput([{ value: '', label: 'All types' }].concat(C.ENUMS.activity_type), filter.activity_type || '', { style: 'width:auto;' });

    function draw() {
      filter.q = qIn.value;
      filter.category_id = catSel.value;
      filter.activity_type = typeSel.value;
      const rows = D.listActivities(filter);

      UI.clear(bannerArea);
      if (filter.exact_date || filter.category_id || filter.activity_type) {
        const parts = [];
        if (filter.exact_date) parts.push('Date: ' + filter.exact_date);
        if (filter.category_id) parts.push('Category: ' + ((cats[filter.category_id] && cats[filter.category_id].name) || filter.category_id));
        if (filter.activity_type) parts.push('Type: ' + filter.activity_type);
        bannerArea.appendChild(el('div', { className: 'drilldown-banner' }, [
          el('span', { text: 'Filtered · ' + parts.join(' · ') }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Clear filters',
            onClick: () => {
              delete filter.exact_date;
              delete filter.category_id;
              delete filter.activity_type;
              catSel.value = '';
              typeSel.value = '';
              qIn.value = '';
              draw();
            },
          }),
        ]));
      }

      UI.clear(listArea);
      if (!rows.length) {
        listArea.appendChild(UI.emptyState('activity', 'No activities match', 'Log a new activity or clear active filters.', 'Log Activity', () => openActivityModal(null, draw)));
        return;
      }
      rows.forEach((a) => {
        const cat = cats[a.category_id];
        listArea.appendChild(el('div', { className: 'item-card' }, [
          el('div', { className: 'item-card-top' }, [
            el('div', {}, [
              el('h4', { className: 'item-card-title', text: a.title }),
              a.notes ? el('p', { className: 'item-card-desc', text: a.notes }) : null,
            ]),
            el('span', { className: 'badge badge-green', text: UI.formatMinutes(a.duration_minutes) }),
          ]),
          el('div', { className: 'item-card-meta' }, [
            el('span', { className: 'badge', text: a.date }),
            el('span', { className: 'badge badge-cyan' }, [el('span', { className: 'swatch-dot', style: 'background:' + ((cat && cat.color) || '#64748b') }), (cat && cat.name) || 'General']),
            el('span', { className: 'badge badge-blue', text: a.activity_type }),
            el('span', { className: 'badge', text: `Focus ${a.focus_score}/5` }),
            a.source && a.source !== 'MANUAL' ? el('span', { className: 'badge badge-warn', text: a.source }) : null,
          ]),
          window.PATPRS.Files ? window.PATPRS.Files.renderAttachmentChips(a.attachments_json) : null,
          el('div', { className: 'item-card-actions' }, [
            el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openActivityModal(a, draw) }, [UI.icon('edit', 13), 'Edit']),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-danger',
              onClick: () => UI.confirmDialog('Delete Activity', `Remove "${a.title}"?`, 'Delete', () => { D.deleteActivity(a.id); draw(); }),
            }, [UI.icon('trash', 13), 'Delete']),
          ]),
        ]));
      });
    }

    qIn.addEventListener('input', draw);
    catSel.addEventListener('change', draw);
    typeSel.addEventListener('change', draw);

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'toolbar-group' }, [qIn, catSel, typeSel]),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openActivityModal(null, draw) }, [UI.icon('plus', 15), 'Log Activity']),
    ]));
    wrap.appendChild(bannerArea);
    wrap.appendChild(listArea);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 3. Time Tracker (Persisted Pomodoro & Stopwatch) ----------
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function renderTimer(root, app, params) {
    const cats = D.listCategories();
    const projs = D.listProjects();
    const saved = DB.getActiveTimer() || {
      mode: 'pomodoro',
      running: false,
      elapsedSec: 0,
      plannedMin: Number(DB.getSetting('pomodoro_minutes', 25)) || 25,
      startedAt: null,
      lastTickAt: null,
      title: '',
      category_id: 'cat_dev',
      project_id: '',
      task_id: '',
    };
    if (params && params.forceReverse) {
      saved.mode = 'pomodoro';
      DB.setActiveTimer(saved);
    }
    const tasks = D.listTasks().filter((t) => t.status !== 'DONE');

    function liveElapsed() {
      if (!saved.running || !saved.lastTickAt) return saved.elapsedSec || 0;
      return (saved.elapsedSec || 0) + Math.max(0, (Date.now() - saved.lastTickAt) / 1000);
    }

    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'What are you focusing on?', value: saved.title || '' });
    const catSel = UI.selectInput(cats.map((c) => ({ value: c.id, label: c.name })), saved.category_id || 'cat_dev');
    const projSel = UI.selectInput([{ value: '', label: 'None' }].concat(projs.map((p) => ({ value: p.id, label: p.name }))), saved.project_id || '');
    const taskSel = UI.selectInput([{ value: '', label: 'None' }].concat(tasks.map((t) => ({ value: t.id, label: t.title }))), saved.task_id || '');

    const digits = el('div', { className: 'timer-digits', text: '25:00' });
    const subLbl = el('div', { className: 'timer-sub', text: 'READY' });
    const CIRC = 2 * Math.PI * 96;
    const progressCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    progressCircle.setAttribute('class', 'timer-ring-progress pomodoro');
    progressCircle.setAttribute('cx', '110');
    progressCircle.setAttribute('cy', '110');
    progressCircle.setAttribute('r', '96');
    progressCircle.setAttribute('stroke-dasharray', String(CIRC));
    progressCircle.setAttribute('stroke-dashoffset', '0');

    const trackCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    trackCircle.setAttribute('class', 'timer-ring-track');
    trackCircle.setAttribute('cx', '110');
    trackCircle.setAttribute('cy', '110');
    trackCircle.setAttribute('r', '96');

    const ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ringSvg.setAttribute('class', 'timer-ring-svg');
    ringSvg.setAttribute('viewBox', '0 0 220 220');
    ringSvg.appendChild(trackCircle);
    ringSvg.appendChild(progressCircle);

    const startPauseBtn = el('button', { type: 'button', className: 'btn btn-primary', text: saved.running ? 'Pause' : 'Start Focus' });
    const saveStopBtn = el('button', { type: 'button', className: 'btn', text: 'Complete & Log' });
    const resetBtn = el('button', { type: 'button', className: 'btn btn-ghost', text: 'Reset' });

    const modePomo = el('button', { type: 'button', className: 'seg-btn' + (saved.mode === 'pomodoro' ? ' active' : ''), text: 'Reverse Timer' });
    const modeStop = el('button', { type: 'button', className: 'seg-btn' + (saved.mode === 'stopwatch' ? ' active' : ''), text: 'Stopwatch' });

    const presetRow = el('div', { className: 'chip-row', style: 'justify-content:center;' }, [15, 25, 45, 60].map((m) =>
      el('button', {
        type: 'button',
        className: 'chip' + (saved.plannedMin === m ? ' active' : ''),
        text: m + 'm',
        onClick: () => {
          saved.mode = 'pomodoro';
          saved.plannedMin = m;
          if (!saved.running) saved.elapsedSec = 0;
          persistTimer();
          presetRow.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.textContent === m + 'm'));
          paint();
        },
      })
    ));

    function persistTimer() {
      saved.title = titleIn.value;
      saved.category_id = catSel.value;
      saved.project_id = projSel.value;
      saved.task_id = taskSel.value;
      DB.setActiveTimer(saved);
      if (app.updateMiniTimer) app.updateMiniTimer();
    }

    function paint() {
      const elSec = liveElapsed();
      modePomo.classList.toggle('active', saved.mode === 'pomodoro');
      modeStop.classList.toggle('active', saved.mode === 'stopwatch');
      progressCircle.setAttribute('class', 'timer-ring-progress ' + (saved.running ? (saved.mode === 'pomodoro' ? 'pomodoro' : '') : 'paused'));
      if (saved.mode === 'pomodoro') {
        const total = (saved.plannedMin || 25) * 60;
        const rem = Math.max(0, total - elSec);
        digits.textContent = formatClock(rem);
        progressCircle.setAttribute('stroke-dashoffset', String(CIRC * Math.min(1, elSec / Math.max(1, total))));
        subLbl.textContent = saved.running ? 'POMODORO ACTIVE' : (elSec > 0 ? 'PAUSED' : 'READY');
      } else {
        digits.textContent = formatClock(elSec);
        progressCircle.setAttribute('stroke-dashoffset', String(CIRC * (1 - ((elSec % 60) / 60))));
        subLbl.textContent = saved.running ? 'STOPWATCH ACTIVE' : (elSec > 0 ? 'PAUSED' : 'READY');
      }
      startPauseBtn.textContent = saved.running ? 'Pause' : (elSec > 0 ? 'Resume' : 'Start Focus');
    }

    modePomo.addEventListener('click', () => { saved.mode = 'pomodoro'; persistTimer(); paint(); });
    modeStop.addEventListener('click', () => { saved.mode = 'stopwatch'; persistTimer(); paint(); });
    startPauseBtn.addEventListener('click', () => {
      if (saved.running) {
        saved.elapsedSec = liveElapsed();
        saved.running = false;
        saved.lastTickAt = null;
      } else {
        saved.startedAt = saved.startedAt || S.nowIstIso();
        saved.running = true;
        saved.lastTickAt = Date.now();
      }
      persistTimer();
      paint();
    });
    saveStopBtn.addEventListener('click', () => {
      const mins = Math.max(1, Math.round(liveElapsed() / 60));
      D.completeTimerSession({
        title: titleIn.value || 'Focus Session',
        mode: saved.mode,
        category_id: catSel.value,
        project_id: projSel.value,
        task_id: taskSel.value,
        planned_minutes: saved.plannedMin,
        actual_minutes: mins,
        started_at: saved.startedAt,
        auto_log: true,
      });
      DB.setActiveTimer(null);
      if (app.updateMiniTimer) app.updateMiniTimer();
      UI.toast(`Logged ${mins}m session to Activities!`, 'success');
      app.rerender();
    });
    resetBtn.addEventListener('click', () => {
      saved.running = false;
      saved.elapsedSec = 0;
      saved.lastTickAt = null;
      saved.startedAt = null;
      DB.setActiveTimer(null);
      if (app.updateMiniTimer) app.updateMiniTimer();
      paint();
    });

    [titleIn, catSel, projSel, taskSel].forEach((n) => n.addEventListener('change', persistTimer));

    // Interactive To-Do List panel (sits right beside reverse timer in landscape!)
    const todoInput = el('input', { className: 'input', type: 'text', placeholder: 'Add a quick to-do task...' });
    const todoList = el('div', { className: 'timer-todo-list' });
    const todoCountBadge = el('span', { className: 'badge badge-cyan', text: '0' });

    function drawTodoPanel() {
      const openTasks = D.listTasks().filter((t) => t.status !== 'DONE');
      todoCountBadge.textContent = String(openTasks.length);
      UI.clear(todoList);
      if (!openTasks.length) {
        todoList.appendChild(el('div', { className: 'empty-state', style: 'padding:16px 10px;', text: 'All caught up! Add a task above.' }));
        return;
      }
      openTasks.forEach((t) => {
        const isFocused = saved.task_id === t.id;
        todoList.appendChild(el('div', { className: 'timer-todo-row' + (isFocused ? ' active-task' : '') }, [
          el('button', {
            type: 'button',
            className: 'check-circle',
            title: 'Mark done',
            onClick: () => {
              D.setTaskStatus(t.id, 'DONE');
              UI.toast('Task completed!', 'success');
              drawTodoPanel();
            },
          }, UI.icon('check', 12)),
          el('button', {
            type: 'button',
            className: 'timer-todo-title',
            title: 'Tap to focus timer on this task',
            onClick: () => {
              titleIn.value = t.title;
              taskSel.value = t.id;
              saved.title = t.title;
              saved.task_id = t.id;
              persistTimer();
              UI.toast('Timer linked to: ' + t.title, 'info');
              drawTodoPanel();
            },
          }, [
            el('span', { text: t.title }),
            t.due_date ? el('span', { className: 'form-hint', text: t.is_overdue ? `Overdue · ${t.due_date}` : t.due_date }) : null,
          ]),
          el('span', { className: 'badge ' + (t.is_overdue ? 'badge-danger' : isFocused ? 'badge-green' : ''), text: isFocused ? 'FOCUS' : t.priority }),
        ]));
      });
    }

    function addQuickTodo() {
      const val = todoInput.value.trim();
      if (!val) return;
      D.saveTask({ title: val, status: 'TODO', priority: 'MEDIUM' });
      todoInput.value = '';
      UI.toast('Task added!', 'success');
      drawTodoPanel();
    }

    const addTodoBtn = el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+', onClick: addQuickTodo });
    todoInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addQuickTodo(); });

    const todoPanel = el('div', { className: 'card timer-todo-panel' }, [
      el('div', { className: 'card-header', style: 'margin-bottom:8px;' }, [
        el('h3', { className: 'card-title', text: 'To-Do List' }),
        todoCountBadge,
      ]),
      el('div', { className: 'timer-todo-add' }, [todoInput, addTodoBtn]),
      todoList,
    ]);

    const sessionCard = el('div', { className: 'card timer-session-card' }, [
      el('div', { className: 'card-header', style: 'margin-bottom:6px;' }, [
        el('h3', { className: 'card-title', text: 'Session Label' }),
      ]),
      titleIn,
      el('div', { className: 'form-grid timer-meta-grid', style: 'margin-top:8px;gap:8px;' }, [
        UI.field('Category', catSel),
        UI.field('Project', projSel),
        UI.field('Linked Task', taskSel, null, true),
      ]),
    ]);

    const timerCard = el('div', { className: 'card timer-hero' }, [
      el('div', { className: 'segmented timer-mode-switch' }, [modePomo, modeStop]),
      el('div', { className: 'timer-ring-wrap' }, [
        ringSvg,
        el('div', { className: 'timer-display' }, [digits, subLbl]),
      ]),
      presetRow,
      el('div', { className: 'toolbar-group', style: 'justify-content:center;' }, [startPauseBtn, saveStopBtn, resetBtn]),
    ]);

    const rightCol = el('div', { className: 'timer-right-col' }, [sessionCard, todoPanel]);

    const sessions = D.listTimeSessions().slice(0, 12);
    const wrap = el('div', { className: 'stack' }, [
      el('div', { className: 'timer-focus-split' }, [timerCard, rightCol]),
      el('div', { className: 'card timer-history-card' }, [
        el('div', { className: 'card-header' }, [el('h3', { className: 'card-title', text: 'Recent Timer Sessions' })]),
        UI.dataTable([
          { label: 'Title', key: 'title' },
          { label: 'Mode', render: (r) => el('span', { className: 'badge badge-cyan', text: r.mode }) },
          { label: 'Duration', render: (r) => UI.formatMinutes(r.actual_minutes) },
          { label: 'Ended', render: (r) => (r.ended_at || '').slice(0, 16).replace('T', ' ') },
        ], sessions, 'No completed timer sessions yet.'),
      ]),
    ]);

    root.appendChild(wrap);
    drawTodoPanel();
    paint();
    const iv = setInterval(() => {
      if (!document.body.contains(digits)) { clearInterval(iv); return; }
      paint();
    }, 500);
  }

  // ---------- 4. Task Manager (List + Swipeable Kanban) ----------
  function openTaskModal(existing, onSaved) {
    const t = existing || {};
    const projs = D.listProjects();
    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., Ship v3 sync tests', value: t.title || '' });
    const descIn = el('textarea', { className: 'textarea', placeholder: 'Details...' });
    descIn.value = t.description || '';
    const statusSel = UI.selectInput(C.ENUMS.task_status, t.status || 'TODO');
    const priSel = UI.selectInput(C.ENUMS.priority, t.priority || 'MEDIUM');
    const projSel = UI.selectInput([{ value: '', label: 'None' }].concat(projs.map((p) => ({ value: p.id, label: p.name }))), t.project_id || '');
    const dueIn = el('input', { className: 'input', type: 'date', value: t.due_date || '' });
    const estIn = el('input', { className: 'input', type: 'number', min: '0', value: String(t.estimated_minutes || 0) });

    let modal = null;
    modal = UI.openModal({
      title: t.id ? 'Edit Task' : 'New Task',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Task Title', titleIn, null, true),
        UI.field('Status', statusSel),
        UI.field('Priority', priSel),
        UI.field('Project', projSel),
        UI.field('Due Date', dueIn),
        UI.field('Est. Minutes', estIn),
        UI.field('Description', descIn, null, true),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: t.id ? 'Save Task' : 'Create Task',
          onClick: () => {
            try {
              D.saveTask({
                id: t.id,
                title: titleIn.value,
                description: descIn.value,
                status: statusSel.value,
                priority: priSel.value,
                project_id: projSel.value,
                due_date: dueIn.value,
                estimated_minutes: Number(estIn.value),
              });
              modal.close();
              UI.toast(t.id ? 'Task updated.' : 'Task created!', 'success');
              if (onSaved) onSaved();
            } catch (err) {
              UI.toast(err.message, 'error');
            }
          },
        }),
      ],
    });
  }

  function renderTasks(root) {
    let viewMode = 'list';
    const wrap = el('div', { className: 'stack' });
    const area = el('div');
    const btnList = el('button', { type: 'button', className: 'seg-btn active', text: 'List' });
    const btnBoard = el('button', { type: 'button', className: 'seg-btn', text: 'Kanban' });

    function draw() {
      const tasks = D.listTasks();
      const projs = {};
      D.listProjects().forEach((p) => { projs[p.id] = p.name; });
      btnList.classList.toggle('active', viewMode === 'list');
      btnBoard.classList.toggle('active', viewMode === 'kanban');
      UI.clear(area);

      if (!tasks.length) {
        area.appendChild(UI.emptyState('check', 'No tasks yet', 'Create tasks to organize your priorities and auto-update project progress.', 'New Task', () => openTaskModal(null, draw)));
        return;
      }

      if (viewMode === 'kanban') {
        const board = el('div', { className: 'kanban-board' });
        C.ENUMS.task_status.forEach((st) => {
          const colTasks = tasks.filter((t) => t.status === st);
          const col = el('div', { className: 'kanban-col' }, [
            el('div', { className: 'kanban-col-head' }, [
              el('span', { text: st.replace('_', ' ') }),
              el('span', { className: 'badge', text: String(colTasks.length) }),
            ]),
            ...colTasks.map((t) => el('div', { className: 'item-card' }, [
              el('h4', { className: 'item-card-title', text: t.title }),
              el('div', { className: 'item-card-meta' }, [
                el('span', { className: 'badge ' + (t.is_overdue ? 'badge-danger' : 'badge-cyan'), text: t.priority }),
                t.due_date ? el('span', { className: 'badge', text: t.due_date }) : null,
              ]),
              UI.selectInput(C.ENUMS.task_status, t.status, {
                onChange: (e) => { D.setTaskStatus(t.id, e.target.value); draw(); },
              }),
            ])),
          ]);
          board.appendChild(col);
        });
        area.appendChild(board);
      } else {
        const list = el('div', { className: 'item-list' }, tasks.map((t) =>
          el('div', { className: 'item-card' + (t.is_overdue ? ' overdue' : '') + (t.status === 'DONE' ? ' done' : '') }, [
            el('div', { className: 'item-card-top' }, [
              el('div', { style: 'display:flex;align-items:flex-start;gap:10px;min-width:0;' }, [
                el('button', {
                  type: 'button',
                  className: 'check-circle' + (t.status === 'DONE' ? ' checked' : ''),
                  title: t.status === 'DONE' ? 'Reopen task' : 'Mark complete',
                  onClick: () => { D.setTaskStatus(t.id, t.status === 'DONE' ? 'TODO' : 'DONE'); draw(); },
                }, UI.icon('check', 13)),
                el('div', {}, [
                  el('h4', { className: 'item-card-title', text: t.title }),
                  t.description ? el('p', { className: 'item-card-desc', text: t.description }) : null,
                ]),
              ]),
              el('span', { className: 'badge ' + (t.status === 'DONE' ? 'badge-green' : t.is_overdue ? 'badge-danger' : 'badge-blue'), text: t.is_overdue ? 'OVERDUE' : t.status }),
            ]),
            el('div', { className: 'item-card-meta' }, [
              el('span', { className: 'badge badge-cyan', text: t.priority }),
              t.project_id && projs[t.project_id] ? el('span', { className: 'badge', text: projs[t.project_id] }) : null,
              t.due_date ? el('span', { className: 'badge', text: `Due ${t.due_date}` }) : null,
              t.actual_minutes > 0 ? el('span', { className: 'badge badge-green', text: `Logged ${UI.formatMinutes(t.actual_minutes)}` }) : null,
            ]),
            el('div', { className: 'item-card-actions' }, [
              el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openTaskModal(t, draw) }, [UI.icon('edit', 13), 'Edit']),
              el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Task', `Remove "${t.title}"?`, 'Delete', () => { D.deleteTask(t.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
            ]),
          ])
        ));
        area.appendChild(list);
      }
    }

    btnList.addEventListener('click', () => { viewMode = 'list'; draw(); });
    btnBoard.addEventListener('click', () => { viewMode = 'kanban'; draw(); });

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'segmented' }, [btnList, btnBoard]),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openTaskModal(null, draw) }, [UI.icon('plus', 15), 'New Task']),
    ]));
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  window.PATPRS.Views.openActivityModal = openActivityModal;
  window.PATPRS.Views.dashboard = renderDashboard;
  window.PATPRS.Views.activities = renderActivities;
  window.PATPRS.Views.timer = renderTimer;
  window.PATPRS.Views.tasks = renderTasks;
})();
