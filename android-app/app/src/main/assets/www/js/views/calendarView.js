/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS — Google Calendar View (Events & Meetings)
 * Read-only sync from the same signed-in Google account (`calendar.readonly`).
 * Strictly DOM-safe (zero HTML string injection).
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const S = window.PATPRS.Security;
  const UI = window.PATPRS.UI;
  const Auth = window.PATPRS.Auth;
  const CalSync = window.PATPRS.CalendarSync;
  const el = UI.el;

  function openEventModal(onSaved) {
    const today = S.todayIst();
    const nowP = S.istParts(new Date());
    const startH = String((Number(nowP.hour) + 1) % 24).padStart(2, '0');
    const endH = String((Number(nowP.hour) + 2) % 24).padStart(2, '0');

    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., Team Sync / Project Review' });
    const dateIn = el('input', { className: 'input', type: 'date', value: today });
    const allDayChk = el('input', { type: 'checkbox' });
    const startIn = el('input', { className: 'input', type: 'time', value: `${startH}:00` });
    const endIn = el('input', { className: 'input', type: 'time', value: `${endH}:00` });
    const locIn = el('input', { className: 'input', type: 'text', placeholder: 'Optional location or Google Meet link' });
    const descIn = el('textarea', { className: 'textarea', placeholder: 'Optional agenda or notes...' });

    allDayChk.addEventListener('change', () => {
      startIn.disabled = allDayChk.checked;
      endIn.disabled = allDayChk.checked;
    });

    const form = el('div', { className: 'form-grid' }, [
      UI.field('Event / Meeting Title', titleIn, null, true),
      UI.field('Date', dateIn),
      UI.field('All-day event', el('label', { style: 'display:inline-flex;align-items:center;gap:8px;min-height:38px;cursor:pointer;' }, [allDayChk, 'No specific time'])),
      UI.field('Start Time (IST)', startIn),
      UI.field('End Time (IST)', endIn),
      UI.field('Location / Link', locIn, null, true),
      UI.field('Description / Notes', descIn, null, true),
    ]);

    let modal = null;
    const saveBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Save to Google Calendar',
      onClick: async () => {
        if (!Auth.isGoogleMode()) {
          UI.toast('Sign in with Google first to save events to Google Calendar.', 'warn');
          return;
        }
        saveBtn.disabled = true;
        try {
          const ev = await CalSync.createEvent({
            title: titleIn.value,
            date: dateIn.value,
            start_time: startIn.value,
            end_time: endIn.value,
            is_all_day: allDayChk.checked,
            location: locIn.value,
            description: descIn.value,
          });
          modal.close();
          UI.toast(`Saved "${(ev && ev.title) || titleIn.value.trim()}" to Google Calendar!`, 'success');
          if (onSaved) onSaved(ev);
        } catch (err) {
          UI.toast(err.message, 'error');
        } finally {
          saveBtn.disabled = false;
        }
      },
    });

    modal = UI.openModal({
      title: 'New Event / Meeting',
      body: form,
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        saveBtn,
      ],
    });
  }

  function renderCalendar(root, app) {
    const user = Auth.getUser();
    const googleMode = Auth.isGoogleMode();
    const connected = Boolean(CalSync && CalSync.isConnected());
    const rec = CalSync ? CalSync.getRecord() : { last_status: '', last_summary: '' };
    const today = S.todayIst();
    const allUpcoming = connected ? CalSync.getUpcomingEvents(100) : [];
    const todayEvents = allUpcoming.filter((e) => e.date === today);
    const pastEvents = connected ? CalSync.getPastEvents(7) : [];
    const meetingCount = allUpcoming.filter((e) => e.is_meeting).length;

    let activeTab = 'upcoming';
    const listArea = el('div', { className: 'item-list' });

    const syncBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: connected ? 'Sync Now' : 'Connect Google Calendar',
      onClick: async () => {
        if (!googleMode) {
          UI.toast('Sign in with Google first to connect Calendar.', 'warn');
          return;
        }
        syncBtn.disabled = true;
        try {
          const res = await CalSync.sync({ silent: false });
          UI.toast(res.summary, 'success');
          app.rerender();
        } catch (err) {
          UI.toast(err.message, 'error');
        } finally {
          syncBtn.disabled = false;
        }
      },
    });

    const hero = el('div', { className: 'card', style: 'display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;' }, [
      el('div', {}, [
        el('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
          el('h2', { style: 'margin:0;font-size:18px;', text: 'Google Calendar' }),
          el('span', { className: 'badge ' + (connected ? 'badge-green' : googleMode ? 'badge-cyan' : 'badge-warn'), text: connected ? 'CONNECTED' : googleMode ? 'READY' : 'LOCAL MODE' }),
        ]),
        el('p', { className: 'card-subtitle', text: googleMode
          ? (connected ? `Synced two-way with ${user.email} (last 7 days + next 30 days · Birthdays & Holidays excluded).` : `Connect Google Calendar for ${user.email} to view and create events and meetings.`)
          : 'Sign in with Google to view and create events and meetings in your Google Calendar.' }),
      ]),
      el('div', { className: 'toolbar-group' }, [
        googleMode
          ? el('button', {
            type: 'button',
            className: 'btn btn-primary',
            onClick: () => openEventModal(() => app.rerender()),
          }, [UI.icon('plus', 15), 'Add Event'])
          : null,
        syncBtn,
        connected
          ? el('button', {
            type: 'button',
            className: 'btn',
            text: 'Import Past Meetings',
            onClick: () => {
              const r = CalSync.importPastMeetings(7);
              UI.toast(`Imported ${r.imported} meeting${r.imported === 1 ? '' : 's'} (${r.skipped} already logged).`, 'success');
              app.rerender();
            },
          })
          : null,
        connected
          ? el('button', {
            type: 'button',
            className: 'btn btn-danger btn-sm',
            text: 'Disconnect',
            onClick: () => {
              CalSync.disconnect();
              UI.toast('Google Calendar disconnected.', 'info');
              app.rerender();
            },
          })
          : null,
      ]),
    ]);

    const kpis = el('div', { className: 'kpi-strip' }, [
      el('div', { className: 'kpi-tile green' }, [
        el('span', { className: 'stat-label', text: 'Today' }),
        el('span', { className: 'stat-value', text: String(todayEvents.length) }),
        el('span', { className: 'form-hint', text: today }),
      ]),
      el('div', { className: 'kpi-tile cyan' }, [
        el('span', { className: 'stat-label', text: 'Upcoming (30d)' }),
        el('span', { className: 'stat-value', text: String(allUpcoming.length) }),
        el('span', { className: 'form-hint', text: 'Events & meetings' }),
      ]),
      el('div', { className: 'kpi-tile blue' }, [
        el('span', { className: 'stat-label', text: 'Meetings' }),
        el('span', { className: 'stat-value', text: String(meetingCount) }),
        el('span', { className: 'form-hint', text: 'With link or guests' }),
      ]),
      el('div', { className: 'kpi-tile warn' }, [
        el('span', { className: 'stat-label', text: 'Past (7d)' }),
        el('span', { className: 'stat-value', text: String(pastEvents.length) }),
        el('span', { className: 'form-hint', text: 'Ready to log' }),
      ]),
    ]);

    function renderEventCard(ev) {
      const already = CalSync.isEventLogged(ev.id);
      return el('div', { className: 'item-card' }, [
        el('div', { className: 'item-card-top' }, [
          el('div', { style: 'min-width:0;' }, [
            el('h4', { className: 'item-card-title', text: ev.title }),
            ev.location ? el('p', { className: 'item-card-desc', text: ev.location }) : null,
          ]),
          el('span', { className: 'badge ' + (ev.is_meeting ? 'badge-cyan' : 'badge-green'), text: ev.is_all_day ? 'ALL DAY' : UI.formatMinutes(ev.duration_minutes) }),
        ]),
        el('div', { className: 'item-card-meta' }, [
          el('span', { className: 'badge', text: ev.date }),
          el('span', { className: 'badge badge-blue', text: CalSync.formatEventTime(ev) }),
          !ev.calendar_primary && ev.calendar_name ? el('span', { className: 'badge', text: ev.calendar_name }) : null,
          ev.is_meeting ? el('span', { className: 'badge badge-cyan', text: 'Meeting' }) : null,
          ev.attendees_count > 1 ? el('span', { className: 'badge', text: `${ev.attendees_count} attendees` }) : null,
        ]),
        el('div', { className: 'item-card-actions' }, [
          ev.meet_link ? UI.safeExternalAnchor(ev.meet_link, 'Join Meet', 'btn btn-sm') : null,
          ev.html_link ? UI.safeExternalAnchor(ev.html_link, 'Open in Calendar', 'btn btn-sm') : null,
          el('button', {
            type: 'button',
            className: 'btn btn-sm' + (already ? '' : ' btn-primary'),
            disabled: already,
            text: already ? 'Logged' : 'Log as Meeting',
            onClick: () => {
              const r = CalSync.logEventAsActivity(ev);
              if (r.logged) {
                UI.toast('Event logged to Activities!', 'success');
                app.rerender();
              }
            },
          }),
        ]),
      ]);
    }

    function drawList() {
      UI.clear(listArea);
      if (!googleMode) {
        listArea.appendChild(UI.emptyState('calendar', 'Google Account Required', 'Sign in with Google from Settings to sync your events and meetings.', 'Open Settings', () => app.navigate('settings')));
        return;
      }
      if (!connected) {
        listArea.appendChild(UI.emptyState('calendar', 'Connect Google Calendar', 'Read & save events (`calendar.events`) using your same signed-in Google account. Nothing is ever modified or deleted without your action.', 'Connect Google Calendar', () => syncBtn.click()));
        return;
      }
      const rows = activeTab === 'today' ? todayEvents : activeTab === 'past' ? pastEvents : allUpcoming;
      if (!rows.length) {
        const msg = activeTab === 'today'
          ? 'No events or meetings scheduled today.'
          : activeTab === 'past'
            ? 'No completed meetings from the last 7 days.'
            : 'No upcoming events or meetings in the next 30 days.';
        listArea.appendChild(UI.emptyState('calendar', 'Clear schedule', msg, 'Sync Now', () => syncBtn.click()));
        return;
      }
      rows.forEach((ev) => listArea.appendChild(renderEventCard(ev)));
    }

    const tabBtns = [
      { id: 'upcoming', label: `Upcoming (${allUpcoming.length})` },
      { id: 'today', label: `Today (${todayEvents.length})` },
      { id: 'past', label: `Past 7 Days (${pastEvents.length})` },
    ];
    const tabBar = el('div', { className: 'tab-bar' }, tabBtns.map((t) =>
      el('button', {
        type: 'button',
        className: 'tab-btn' + (t.id === activeTab ? ' active' : ''),
        text: t.label,
        onClick: (e) => {
          activeTab = t.id;
          tabBar.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
          e.currentTarget.classList.add('active');
          drawList();
        },
      })
    ));

    const wrap = el('div', { className: 'stack' }, [
      hero,
      rec.last_summary ? el('div', { className: 'form-hint', text: rec.last_summary + (rec.last_sync_at ? ` · Last synced ${rec.last_sync_at.slice(0, 16).replace('T', ' ')}` : '') }) : null,
      kpis,
      tabBar,
      listArea,
    ]);

    root.appendChild(wrap);
    drawList();
  }

  window.PATPRS.Views.calendar = renderCalendar;
  window.PATPRS.Views.openEventModal = openEventModal;
})();
