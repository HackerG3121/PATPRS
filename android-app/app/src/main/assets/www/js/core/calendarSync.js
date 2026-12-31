/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS — Two-Way Google Calendar Sync (Events & Meetings)
 * Uses the SAME signed-in Google account with least-privilege `calendar.events`
 * (read & create events without touching calendar settings or sharing ACLs).
 * Caches events per-user inside `integrations` (`provider: 'google_calendar'`) so they
 * sync across phone & laptop via Google Drive and remain visible offline.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.CalendarSync = (function () {
  const PROVIDER = 'google_calendar';
  const CAL_SCOPE = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.CALENDAR_SCOPE) ||
    'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly';
  const TIMEZONE = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.TIMEZONE) || 'Asia/Kolkata';
  const IST_OFFSET = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.IST_OFFSET) || '+05:30';

  function getS() { return window.PATPRS.Security; }
  function getDB() { return window.PATPRS.DB; }
  function getAuth() { return window.PATPRS.Auth; }
  function getDomain() { return window.PATPRS.Domain; }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function isExcludedCalendar(cal) {
    if (!cal) return true;
    const id = String(cal.id || '').toLowerCase();
    const label = String(cal.summaryOverride || cal.summary || '').toLowerCase();
    if (id.includes('#holiday@group.v.calendar.google.com') || id.includes('holiday@group.v.calendar.google.com')) return true;
    if (id.includes('#contacts@group.v.calendar.google.com') || id.includes('addressbook#contacts@')) return true;
    if (/\b(birthday|birthdays|holiday|holidays)\b/i.test(label)) return true;
    return false;
  }

  function parseEventItem(ev, calendarMeta) {
    if (!ev || ev.status === 'cancelled') return null;
    if (ev.eventType === 'birthday') return null;
    const S = getS();
    const startObj = ev.start || {};
    const endObj = ev.end || {};
    const isAllDay = Boolean(!startObj.dateTime && startObj.date);

    let date = '';
    let startTime = '';
    let endTime = '';
    let durationMin = 0;
    let startIso = '';
    let endIso = '';

    if (isAllDay) {
      date = S.isValidYmd(startObj.date) ? startObj.date : S.todayIst();
      startIso = date + 'T00:00:00+05:30';
      endIso = (endObj.date || date) + 'T23:59:59+05:30';
      durationMin = 0;
    } else if (startObj.dateTime) {
      const sDt = new Date(startObj.dateTime);
      const eDt = endObj.dateTime ? new Date(endObj.dateTime) : new Date(sDt.getTime() + 30 * 60000);
      if (isNaN(sDt.getTime())) return null;
      const sp = S.istParts(sDt);
      const ep = S.istParts(isNaN(eDt.getTime()) ? sDt : eDt);
      date = `${sp.year}-${sp.month}-${sp.day}`;
      startTime = `${sp.hour}:${sp.minute}`;
      endTime = `${ep.hour}:${ep.minute}`;
      durationMin = Math.max(5, Math.round(Math.max(0, eDt.getTime() - sDt.getTime()) / 60000));
      startIso = sDt.toISOString();
      endIso = eDt.toISOString();
    } else {
      return null;
    }

    let meetLink = '';
    if (ev.hangoutLink && S.isSafeHttpUrl(ev.hangoutLink)) {
      meetLink = ev.hangoutLink.trim();
    } else if (ev.conferenceData && Array.isArray(ev.conferenceData.entryPoints)) {
      const video = ev.conferenceData.entryPoints.find((ep) => ep && ep.entryPointType === 'video' && S.isSafeHttpUrl(ep.uri));
      if (video) meetLink = video.uri.trim();
    }

    const htmlLink = ev.htmlLink && S.isSafeHttpUrl(ev.htmlLink) ? ev.htmlLink.trim() : '';
    const attendeesCount = Array.isArray(ev.attendees) ? ev.attendees.length : 0;

    return {
      id: String(ev.id || S.makeId('gcal')),
      title: String(ev.summary || '(No title)').trim().slice(0, 180),
      date,
      start_time: startTime,
      end_time: endTime,
      start_iso: startIso,
      end_iso: endIso,
      duration_minutes: durationMin,
      is_all_day: isAllDay,
      location: String(ev.location || '').trim().slice(0, 160),
      meet_link: meetLink,
      html_link: htmlLink,
      attendees_count: attendeesCount,
      is_meeting: Boolean(meetLink || attendeesCount > 1),
      calendar_name: calendarMeta && calendarMeta.name ? String(calendarMeta.name).slice(0, 60) : '',
      calendar_primary: Boolean(!calendarMeta || calendarMeta.primary),
    };
  }

  function getRecord() {
    const D = getDomain();
    if (!D || !D.getIntegration) return { provider: PROVIDER, enabled: false, config_json: '{}' };
    return D.getIntegration(PROVIDER);
  }

  function getConfig() {
    const rec = getRecord();
    try {
      const parsed = JSON.parse(rec.config_json || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function isConnected() {
    const rec = getRecord();
    return Boolean(getAuth().isGoogleMode() && rec && rec.enabled);
  }

  function getCachedEvents() {
    const cfg = getConfig();
    return Array.isArray(cfg.events) ? cfg.events : [];
  }

  function getUpcomingEvents(limit) {
    const today = getS().todayIst();
    const nowMs = Date.now();
    const list = getCachedEvents().filter((e) => {
      if (!e || !e.date) return false;
      if (e.is_all_day) return e.date >= today;
      const endMs = e.end_iso ? Date.parse(e.end_iso) : 0;
      return endMs ? endMs >= nowMs : e.date >= today;
    }).sort((a, b) => (a.start_iso || a.date).localeCompare(b.start_iso || b.date));
    return limit ? list.slice(0, limit) : list;
  }

  function getPastEvents(daysBack) {
    const S = getS();
    const cutoff = S.addDays(S.todayIst(), -(daysBack || 7));
    const nowMs = Date.now();
    return getCachedEvents().filter((e) => {
      if (!e || e.is_all_day || !e.date || e.date < cutoff) return false;
      const endMs = e.end_iso ? Date.parse(e.end_iso) : 0;
      return endMs ? endMs < nowMs : e.date < S.todayIst();
    }).sort((a, b) => (b.start_iso || b.date).localeCompare(a.start_iso || a.date));
  }

  function saveState(enabled, status, summary, events) {
    const DB = getDB();
    const S = getS();
    const Auth = getAuth();
    const user = Auth.getUser();
    const existingCfg = getConfig();
    const nextCfg = {
      ...existingCfg,
      events: Array.isArray(events) ? events : (existingCfg.events || []),
    };
    DB.upsert('integrations', {
      provider: PROVIDER,
      enabled: Boolean(enabled),
      account_label: (user && user.email) || '',
      scopes: CAL_SCOPE,
      last_sync_at: S.nowIstIso(),
      last_status: status || 'OK',
      last_summary: summary || '',
      config_json: JSON.stringify(nextCfg),
    });
  }

  async function sync(options) {
    const opts = options || {};
    const Auth = getAuth();
    const S = getS();
    if (!Auth.isGoogleMode()) {
      throw new Error('Sign in with Google first to connect Google Calendar.');
    }

    let token = Auth.getCalendarToken();
    if (!token) {
      token = await Auth.requestCalendarToken(Boolean(opts.silent));
    }

    const now = new Date();
    const timeMin = new Date(now.getTime() - 7 * 86400000).toISOString();
    const timeMax = new Date(now.getTime() + 30 * 86400000).toISOString();
    const query = '?singleEvents=true&orderBy=startTime&maxResults=100' +
      '&timeMin=' + encodeURIComponent(timeMin) +
      '&timeMax=' + encodeURIComponent(timeMax);

    // Fetch all user calendars and exclude Birthdays & Holidays (fallback cleanly to primary if calendarList denied)
    let calendars = [{ id: 'primary', name: 'Primary', primary: true }];
    const listRes = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (listRes.status === 401 && !opts.retried) {
      Auth.clearCalendarToken();
      token = await Auth.requestCalendarToken(false);
      return sync({ ...opts, retried: true });
    }
    if (listRes.ok) {
      const listData = await listRes.json();
      const filtered = (Array.isArray(listData.items) ? listData.items : [])
        .filter((c) => !isExcludedCalendar(c))
        .map((c) => ({
          id: String(c.id),
          name: String(c.summaryOverride || c.summary || (c.primary ? 'Primary' : 'Calendar')),
          primary: Boolean(c.primary),
        }));
      if (filtered.length) calendars = filtered;
    }

    const seen = new Set();
    const events = [];
    let primaryStatus = 200;

    await Promise.all(calendars.map(async (cal) => {
      const calUrl = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(cal.id) + '/events' + query;
      const res = await fetch(calUrl, { headers: { Authorization: 'Bearer ' + token } });
      if (cal.primary) primaryStatus = res.status;
      if (!res.ok) return;
      const data = await res.json();
      (Array.isArray(data.items) ? data.items : []).forEach((item) => {
        const parsed = parseEventItem(item, cal);
        if (parsed && !seen.has(parsed.id)) {
          seen.add(parsed.id);
          events.push(parsed);
        }
      });
    }));

    if (primaryStatus === 401 && !opts.retried) {
      Auth.clearCalendarToken();
      token = await Auth.requestCalendarToken(false);
      return sync({ ...opts, retried: true });
    }
    if (primaryStatus === 403 && events.length === 0) {
      Auth.clearCalendarToken();
      const msg = 'Google Calendar API or `calendar.events` scope is not enabled yet. Enable "Google Calendar API" in Cloud Console and reconnect Calendar.';
      saveState(false, 'ERROR', msg);
      throw new Error(msg);
    }
    if (primaryStatus >= 400 && events.length === 0) {
      const msg = 'Google Calendar request failed (HTTP ' + primaryStatus + ').';
      saveState(isConnected(), 'ERROR', msg);
      throw new Error(msg);
    }

    events.sort((a, b) => (a.start_iso || a.date).localeCompare(b.start_iso || b.date));
    const upcomingCount = events.filter((e) => {
      if (e.is_all_day) return e.date >= S.todayIst();
      return (e.end_iso ? Date.parse(e.end_iso) : 0) >= Date.now();
    }).length;
    const summary = `Synced ${events.length} event${events.length === 1 ? '' : 's'} from ${calendars.length} calendar${calendars.length === 1 ? '' : 's'} (${upcomingCount} upcoming · Birthdays & Holidays excluded).`;
    saveState(true, 'OK', summary, events);
    return { events, upcomingCount, calendarCount: calendars.length, summary };
  }

  function buildEventPayload(input) {
    const S = getS();
    const o = input || {};
    const title = String(o.title || '').trim().slice(0, 180);
    if (!title) throw new Error('Event title is required.');
    const date = S.isValidYmd(o.date) ? o.date : S.todayIst();
    const isAllDay = Boolean(o.is_all_day);

    const body = { summary: title };
    if (o.location && String(o.location).trim()) body.location = String(o.location).trim().slice(0, 200);
    if (o.description && String(o.description).trim()) body.description = String(o.description).trim().slice(0, 2000);

    if (isAllDay) {
      body.start = { date };
      body.end = { date: S.addDays(date, 1) };
      return body;
    }

    const startTime = /^\d{2}:\d{2}$/.test(String(o.start_time || '')) ? String(o.start_time) : '09:00';
    let endTime = /^\d{2}:\d{2}$/.test(String(o.end_time || '')) ? String(o.end_time) : '';
    let endDate = date;
    if (!endTime) {
      const mins = Math.max(5, Math.min(1440, Number(o.duration_minutes) || 60));
      const [sh, sm] = startTime.split(':').map(Number);
      const total = sh * 60 + sm + mins;
      const eh = Math.floor(total / 60) % 24;
      const em = total % 60;
      endTime = `${pad2(eh)}:${pad2(em)}`;
      if (total >= 1440) endDate = S.addDays(date, Math.floor(total / 1440));
    } else if (endTime <= startTime) {
      endDate = S.addDays(date, 1);
    }

    body.start = { dateTime: `${date}T${startTime}:00${IST_OFFSET}`, timeZone: TIMEZONE };
    body.end = { dateTime: `${endDate}T${endTime}:00${IST_OFFSET}`, timeZone: TIMEZONE };
    return body;
  }

  async function createEvent(input, options) {
    const opts = options || {};
    const Auth = getAuth();
    if (!Auth.isGoogleMode()) {
      throw new Error('Sign in with Google first to save events to Google Calendar.');
    }
    const body = buildEventPayload(input);
    let token = Auth.getCalendarToken();
    if (!token) {
      token = await Auth.requestCalendarToken(false);
    }

    const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
    const send = (tok) => fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + tok,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    let res = await send(token);
    if (res.status === 401 && !opts.retried) {
      Auth.clearCalendarToken();
      token = await Auth.requestCalendarToken(false);
      res = await send(token);
    }
    if (res.status === 403) {
      Auth.clearCalendarToken();
      throw new Error('Calendar write permission (`calendar.events`) is required. Reconnect Google Calendar in the Calendar tab and allow event access.');
    }
    if (!res.ok) {
      throw new Error('Failed to create Google Calendar event (HTTP ' + res.status + ').');
    }

    const created = await res.json();
    const parsed = parseEventItem(created);
    if (parsed) {
      const existing = getCachedEvents().filter((e) => e && e.id !== parsed.id);
      existing.push(parsed);
      existing.sort((a, b) => (a.start_iso || a.date).localeCompare(b.start_iso || b.date));
      saveState(true, 'OK', `Saved "${parsed.title}" to Google Calendar.`, existing);
    }
    return parsed || created;
  }

  function disconnect() {
    getAuth().clearCalendarToken();
    const DB = getDB();
    DB.upsert('integrations', {
      provider: PROVIDER,
      enabled: false,
      account_label: '',
      scopes: CAL_SCOPE,
      last_status: 'DISCONNECTED',
      last_summary: 'Calendar disconnected.',
      config_json: JSON.stringify({ events: [] }),
    });
  }

  function isEventLogged(eventId) {
    const DB = getDB();
    return DB.list('activities').some((a) => a.source === 'GCAL' && a.external_ref === String(eventId));
  }

  function logEventAsActivity(ev) {
    if (!ev || !ev.id) return { logged: false, skipped: true };
    if (isEventLogged(ev.id)) return { logged: false, skipped: true };
    const D = getDomain();
    const mins = ev.duration_minutes > 0 ? Math.min(1440, ev.duration_minutes) : 30;
    D.saveActivity({
      title: ev.title,
      date: ev.date,
      start_time: ev.start_time || '',
      end_time: ev.end_time || '',
      duration_minutes: mins,
      category_id: 'cat_comm',
      activity_type: 'MEETING',
      focus_score: 4,
      mood_score: 4,
      notes: ev.location ? `Location: ${ev.location}` : (ev.meet_link ? 'Online meeting (Google Calendar)' : 'Google Calendar event'),
      source: 'GCAL',
      external_ref: String(ev.id),
    });
    return { logged: true, skipped: false };
  }

  function importPastMeetings(daysBack) {
    const past = getPastEvents(daysBack || 7);
    let imported = 0;
    let skipped = 0;
    past.forEach((ev) => {
      const r = logEventAsActivity(ev);
      if (r.logged) imported++;
      else skipped++;
    });
    return { imported, skipped };
  }

  function formatEventTime(ev) {
    if (!ev) return '';
    if (ev.is_all_day) return 'All day';
    return `${ev.start_time || ''}${ev.end_time ? ' – ' + ev.end_time : ''}`.trim();
  }

  return {
    PROVIDER,
    CAL_SCOPE,
    isExcludedCalendar,
    parseEventItem,
    buildEventPayload,
    getRecord,
    isConnected,
    getCachedEvents,
    getUpcomingEvents,
    getPastEvents,
    sync,
    createEvent,
    disconnect,
    isEventLogged,
    logEventAsActivity,
    importPastMeetings,
    formatEventTime,
  };
})();
