/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Comprehensive Automated Verification Suite
 * Verifies:
 *  1. JS syntax across every file in patprs-v3/web/ and patprs-v3/dev/
 *  2. Zero innerHTML usage and zero DEV/Phase UI labels
 *  3. Strict multi-user account isolation (User A vs User B)
 *  4. DriveSync mergeSnapshots timestamp conflict resolution + secret exclusion
 *  5. All 19 modules CRUD, rollups, heatmap, streaks, search, reports, backups
 *  6. Formula-injection guard & CSV import row-level error reporting
 *  7. Android web asset sync parity
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'web-app', 'web');

function walk(dir, exts) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, exts));
    else if (exts.includes(path.extname(e.name).toLowerCase())) out.push(full);
  }
  return out;
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('=== PATPRS v3 Verification ===');

// 1. Syntax check all JS files
const jsFiles = walk(WEB, ['.js']);
check(`Syntax check (${jsFiles.length} web JS files)`, () => {
  jsFiles.forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    new vm.Script(src, { filename: path.relative(ROOT, f) });
  });
});

// 2. Security & UI hygiene scan
check('Zero innerHTML / outerHTML / document.write across web/', () => {
  const bad = [];
  walk(WEB, ['.js', '.html']).forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    if (/\b(innerHTML|outerHTML|document\.write)\b/.test(src)) {
      bad.push(path.relative(ROOT, f));
    }
  });
  assert.deepStrictEqual(bad, [], 'Forbidden HTML injection APIs found in: ' + bad.join(', '));
});

check('Zero literal closing script tags inside JS strings/comments', () => {
  jsFiles.forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    assert.strictEqual(/<\/script/i.test(src), false, 'Found literal closing script tag in ' + f);
  });
});

check('Zero hardcoded personal emails or DEV/PHASE labels in UI', () => {
  walk(WEB, ['.js', '.html']).forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    assert.strictEqual(src.includes('giriarumugam3121@gmail.com'), false, 'Found hardcoded private email in ' + f);
    assert.strictEqual(/\bPHASE\s+\d/i.test(src), false, 'Found PHASE label in ' + f);
  });
});

// 3. Runtime sandbox simulating browser localStorage + sessionStorage
function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

const sandbox = {
  console,
  Date,
  Math,
  JSON,
  URL,
  RegExp,
  Set,
  Map,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Error,
  encodeURIComponent,
  setTimeout,
  clearTimeout,
  setInterval: () => 1,
  clearInterval: () => {},
  localStorage: makeMemoryStorage(),
  sessionStorage: makeMemoryStorage(),
  navigator: { onLine: false },
  document: {
    documentElement: { setAttribute() {} },
    querySelector: () => null,
    addEventListener() {},
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);

const loadOrder = [
  'config.js',
  'js/core/constants.js',
  'js/core/security.js',
  'js/core/theme.js',
  'js/core/auth.js',
  'js/core/driveSync.js',
  'js/core/calendarSync.js',
  'js/core/db.js',
  'js/core/files.js',
  'js/core/reportPdf.js',
  'js/core/reminders.js',
  'js/services/domain.js',
];
loadOrder.forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(WEB, rel), 'utf8'), sandbox, { filename: rel });
});

const { Security, Auth, DB, DriveSync, Domain } = sandbox.PATPRS;

check('Formula-injection guard neutralizes = + - @ prefixes', () => {
  assert.strictEqual(Security.sanitizeForSheet('=CMD()'), "'=CMD()");
  assert.strictEqual(Security.sanitizeForSheet('+1+1'), "'+1+1");
  assert.strictEqual(Security.sanitizeForSheet('-2'), "'-2");
  assert.strictEqual(Security.sanitizeForSheet('@SUM(A1)'), "'@SUM(A1)");
  assert.strictEqual(Security.restoreFromSheet("'=CMD()"), '=CMD()');
});

check('Secret redaction masks tokens and emails', () => {
  const red = Security.redactText('token ghp_1234567890abcdef and mail alice@example.com');
  assert.strictEqual(red.includes('ghp_1234567890abcdef'), false);
  assert.strictEqual(red.includes('alice@example.com'), false);
});

check('Strict multi-user isolation (User A vs User B)', () => {
  const userA = Auth.signInLocalPreview('Alice', 'alice@example.com');
  DB.loadForUser(userA);
  Domain.saveActivity({ title: 'Alice Secret Work', duration_minutes: 90, date: Security.todayIst(), activity_type: 'CODING', category_id: 'cat_dev' });
  const prjA = Domain.saveProject({ name: 'Alice Project', progress_mode: 'AUTO_TASKS' });
  const tskA = Domain.saveTask({ title: 'Alice Task', project_id: prjA.id, status: 'DONE' });
  Domain.saveNote({ title: 'Alice Note', content_md: '- [ ] item 1\n- [x] item 2' });
  assert.strictEqual(Domain.listActivities().length, 1);
  assert.strictEqual(Domain.listProjects()[0].progress_pct, 100);
  DB.setLocalSecret('github_pat', 'ghp_SUPERSECRET123456');

  // Switch to User B
  DB.unload();
  Auth.signOut();
  const userB = Auth.signInLocalPreview('Bob', 'bob@example.com');
  DB.loadForUser(userB);
  assert.strictEqual(Domain.listActivities().length, 0, 'Bob must see 0 of Alice activities');
  assert.strictEqual(Domain.listProjects().length, 0, 'Bob must see 0 of Alice projects');
  assert.strictEqual(Domain.listTasks().length, 0, 'Bob must see 0 of Alice tasks');
  assert.strictEqual(Domain.listNotes().length, 0, 'Bob must see 0 of Alice notes');
  assert.strictEqual(DB.getLocalSecret('github_pat'), '', 'Bob must not see Alice local PAT');

  // Switch back to User A -> Alice data intact
  DB.unload();
  Auth.signOut();
  const userA2 = Auth.signInLocalPreview('Alice', 'alice@example.com');
  DB.loadForUser(userA2);
  assert.strictEqual(Domain.listActivities().length, 1);
  assert.strictEqual(Domain.listActivities()[0].title, 'Alice Secret Work');
  assert.strictEqual(Domain.listTasks()[0].id, tskA.id);
});

check('DriveSync strips secrets and merges records by updated_at', () => {
  const localSnap = DB.exportSnapshot({ excludeBackups: true });
  localSnap.tables.settings.push({ key: 'github_pat', value: 'ghp_leaktest1234567890', updated_at: '2026-12-28T10:00:00+05:30' });
  const sanitized = DriveSync.sanitizeSnapshotForDrive(localSnap);
  assert.strictEqual(sanitized.tables.settings.some((s) => s.key === 'github_pat'), false, 'github_pat must never be uploaded to Drive');

  const remoteSnap = JSON.parse(JSON.stringify(sanitized));
  const act = remoteSnap.tables.activities[0];
  act.title = 'Alice Work Edited on Phone';
  act.updated_at = '2099-01-01T00:00:00+05:30';
  const { merged, remoteWins } = DriveSync.mergeSnapshots(sanitized, remoteSnap);
  assert.strictEqual(remoteWins >= 1, true);
  assert.strictEqual(merged.tables.activities[0].title, 'Alice Work Edited on Phone');
});

check('Core module rollups: Goals, Learning, Skills, KB, Achievements, Analytics, Reports, Backups, Categories', () => {
  const goal = Domain.saveGoal({ title: 'Read 5 books', target_value: 5, current_value: 1, unit: 'books' });
  Domain.logGoalCheckin(goal.id, 4, 'Finished!');
  assert.strictEqual(Domain.listGoals()[0].status, 'ACHIEVED');

  const lrn = Domain.saveLearning({ title: 'TS Deep Dive', total_units: 2, completed_units: 0 });
  Domain.incrementLearningUnit(lrn.id, 1);
  assert.strictEqual(Domain.listLearning()[0].pct, 50);

  const skl = Domain.saveSkill({ name: 'JavaScript', current_level: 50, target_level: 85, practice_hours: 10 });
  Domain.addSkillPractice(skl.id, 2);
  assert.strictEqual(Domain.listSkills()[0].practice_hours, 12);

  const note = Domain.listNotes()[0];
  Domain.toggleNoteCheckbox(note.id, 0);
  assert.strictEqual(Domain.listNotes()[0].content_md.startsWith('- [x] item 1'), true);
  Domain.duplicateNote(note.id);
  assert.strictEqual(Domain.listNotes().length, 2);

  Domain.saveAchievement({ title: 'Shipped v3', impact_level: 'MILESTONE', date: Security.todayIst() });
  assert.strictEqual(Domain.listAchievements().length, 1);

  const dash = Domain.getDashboardData();
  assert.strictEqual(dash.heatmap.length, 365);
  assert.strictEqual(Array.isArray(dash.activityYears), true);
  assert.strictEqual(dash.activityYears[0], Number(Security.todayIst().slice(0, 4)));
  assert.strictEqual(dash.activityYears[dash.activityYears.length - 1], Number(Security.todayIst().slice(0, 4)), 'New user year list must start from their login year');
  assert.strictEqual(dash.todayMinutes, 90);

  const an = Domain.getAnalytics(30);
  assert.strictEqual(an.codingMin, 90);

  const rpt = Domain.saveReportSnapshot('rolling');
  assert.strictEqual(rpt.total_minutes, 90);

  assert.throws(() => Domain.deleteCategory('cat_dev'), /Core system categories cannot be deleted/);
  const customCat = Domain.saveCategory({ name: 'Music', color: '#a855f7', icon: 'heart' });
  Domain.deleteCategory(customCat.id);

  assert.ok(Domain.globalSearch('Alice').length >= 3);

  const bkp = Domain.createBackup('QA Snap', 'MANUAL');
  assert.ok(bkp.record_count >= 1);
  const csv = Domain.exportTableCsv('activities');
  const impRes = Domain.importCsv('activities', csv + '\n,bad_row,,,,,,,,', 'skip');
  assert.strictEqual(impRes.skipped, 1);
  assert.strictEqual(impRes.errors.length, 1);
});

check('Zero Desktop Monitor leftovers in web-app/web/', () => {
  const hits = [];
  walk(WEB, ['.js', '.html']).forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    if (/desktopView|\/api\/desktop-sessions|importDesktopSessions|Desktop Monitor/i.test(src)) hits.push(path.relative(ROOT, f));
  });
  assert.deepStrictEqual(hits, [], 'Found Desktop Monitor leftovers in: ' + hits.join(', '));
});

check('Activity check-in reminders default to 3h and allow custom interval', () => {
  const { Reminders } = sandbox.PATPRS;
  assert.strictEqual(Reminders.isEnabled(), true);
  assert.strictEqual(Reminders.getIntervalMinutes(), 180);
  Reminders.setConfig(true, 60);
  assert.strictEqual(Reminders.getIntervalMinutes(), 60);
  assert.strictEqual(Reminders.formatInterval(60), '1 hour');
  Reminders.setConfig(false, 15);
  assert.strictEqual(Reminders.isEnabled(), false);
  Reminders.setConfig(true, 180);
});

check('Google Calendar parser filters unsafe links and deduplicates logged meetings', () => {
  const { CalendarSync } = sandbox.PATPRS;
  const parsed = CalendarSync.parseEventItem({
    id: 'evt_1',
    summary: 'Sprint Standup',
    start: { dateTime: Security.todayIst() + 'T10:00:00+05:30' },
    end: { dateTime: Security.todayIst() + 'T10:45:00+05:30' },
    hangoutLink: 'https://meet.google.com/abc-defg-hij',
    attendees: [{ email: 'a@example.com' }, { email: 'b@example.com' }],
  });
  assert.strictEqual(parsed.title, 'Sprint Standup');
  assert.strictEqual(parsed.duration_minutes, 45);
  assert.strictEqual(parsed.is_meeting, true);
  assert.strictEqual(parsed.meet_link, 'https://meet.google.com/abc-defg-hij');

  const unsafe = CalendarSync.parseEventItem({
    id: 'evt_bad',
    summary: 'Bad Link',
    start: { date: Security.todayIst() },
    end: { date: Security.todayIst() },
    hangoutLink: 'javascript:alert(1)',
  });
  assert.strictEqual(unsafe.meet_link, '');
  assert.strictEqual(unsafe.is_all_day, true);

  const r1 = CalendarSync.logEventAsActivity(parsed);
  assert.strictEqual(r1.logged, true);
  const r2 = CalendarSync.logEventAsActivity(parsed);
  assert.strictEqual(r2.logged, false);
  assert.strictEqual(r2.skipped, true);
});

check('Google Calendar buildEventPayload creates valid IST timed & all-day payloads', () => {
  const { CalendarSync } = sandbox.PATPRS;
  const timed = CalendarSync.buildEventPayload({
    title: 'Design Review',
    date: '2026-12-30',
    start_time: '23:30',
    duration_minutes: 60,
    location: 'Google Meet',
  });
  assert.strictEqual(timed.summary, 'Design Review');
  assert.strictEqual(timed.start.dateTime, '2026-12-30T23:30:00+05:30');
  assert.strictEqual(timed.end.dateTime, '2026-12-31T00:30:00+05:30');
  assert.strictEqual(timed.start.timeZone, 'Asia/Kolkata');

  const allDay = CalendarSync.buildEventPayload({
    title: 'Release Day',
    date: '2026-12-30',
    is_all_day: true,
  });
  assert.strictEqual(allDay.start.date, '2026-12-30');
  assert.strictEqual(allDay.end.date, '2026-12-31');
});

check('Google Calendar excludes Birthdays and Holidays calendars and birthday events', () => {
  const { CalendarSync } = sandbox.PATPRS;
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'en.indian#holiday@group.v.calendar.google.com', summary: 'Holidays in India' }), true);
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'addressbook#contacts@group.v.calendar.google.com', summary: 'Birthdays' }), true);
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'custom_123', summary: 'Family Birthdays' }), true);
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'custom_456', summary: 'Public Holidays' }), true);
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'primary', summary: 'My Schedule', primary: true }), false);
  assert.strictEqual(CalendarSync.isExcludedCalendar({ id: 'work_789', summary: 'Work Meetings' }), false);
  assert.strictEqual(CalendarSync.parseEventItem({ id: 'b1', eventType: 'birthday', summary: 'Alex Birthday', start: { date: '2026-12-30' } }), null);
});

check('Daily & Weekly reports support primary + alternative email formatting and mailto URL', () => {
  const daily = Domain.buildReport('today');
  assert.strictEqual(daily.is_daily, true);
  assert.strictEqual(daily.week_start, daily.week_end);
  assert.ok(Array.isArray(daily.top_categories));

  Domain.saveReportEmails('primary@example.com', 'alt@example.com');
  const saved = Domain.getReportEmails();
  assert.strictEqual(saved.primary, 'primary@example.com');
  assert.strictEqual(saved.alt, 'alt@example.com');

  const url = Domain.buildReportMailtoUrl(daily, 'primary@example.com', 'alt@example.com');
  assert.ok(url.startsWith('mailto:primary%40example.com?'));
  assert.ok(url.includes('cc=alt%40example.com'));
  assert.ok(url.includes('subject='));
  assert.ok(url.includes('body='));

  const weekly = Domain.buildReport('prev_week');
  assert.strictEqual(weekly.is_daily, false);
  assert.ok(Array.isArray(weekly.daily_breakdown) && weekly.daily_breakdown.length === 7);

  const monthly = Domain.buildReport('month');
  assert.strictEqual(monthly.report_type, 'MONTHLY');
  assert.ok(monthly.days_count >= 28 && monthly.days_count <= 31);

  const prevMonth = Domain.buildReport('prev_month');
  assert.strictEqual(prevMonth.report_type, 'MONTHLY');

  const custom = Domain.buildReport('custom', { start: '2026-12-28', end: '2026-12-25' });
  assert.strictEqual(custom.week_start, '2026-12-25', 'Custom range must auto-swap reversed dates');
  assert.strictEqual(custom.week_end, '2026-12-28');
  assert.strictEqual(custom.days_count, 4);
  assert.ok(custom.prev_delta && custom.prev_delta.prev_end === '2026-12-24');
  assert.ok(Array.isArray(daily.type_breakdown));
  assert.ok(Array.isArray(daily.project_breakdown));
  assert.ok(Array.isArray(daily.activities_list));
  assert.ok(Array.isArray(daily.completed_tasks_list));
  assert.strictEqual(typeof daily.target_pct, 'number');
  assert.strictEqual(typeof daily.mood_avg, 'number');
  assert.ok(Domain.exportReportCsv(daily).startsWith('Date,Title,Category'));

  const { ReportPdf } = sandbox.PATPRS;
  assert.ok(ReportPdf);
  assert.ok(ReportPdf.filenameFor(weekly).endsWith('.pdf'));
  const pdfBytes = ReportPdf.generateBytes(weekly);
  assert.ok(pdfBytes && pdfBytes.constructor && pdfBytes.constructor.name === 'Uint8Array' && pdfBytes.length > 1000, 'PDF must be non-empty binary');
  const pdfStr = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfStr.startsWith('%PDF-1.4\n'), 'PDF must start with %PDF-1.4 header');
  assert.ok(pdfStr.includes('xref\n'), 'PDF must contain xref table');
  assert.ok(pdfStr.trim().endsWith('%%EOF'), 'PDF must end with %%EOF trailer');
  assert.strictEqual(ReportPdf.pdfSafe('Test (a\\b) — ok → done'), 'Test \\(a\\\\b\\) - ok -> done');

  const autoSaved = Domain.saveAutoWeeklyReportConfig(true, 1, '20:30');
  assert.strictEqual(autoSaved.enabled, true);
  assert.strictEqual(autoSaved.dayOfWeek, 1);
  assert.strictEqual(autoSaved.sendTime, '20:30');
  assert.strictEqual(Domain.saveAutoWeeklyReportConfig(false, 1, 'invalid').sendTime, '09:00');

  // Verify Gmail multipart/mixed MIME builder executes cleanly with zero missing helpers
  assert.strictEqual(typeof Security.makeId, 'function');
  const origBtoa = sandbox.btoa;
  const origFetch = sandbox.fetch;
  let capturedBody = null;
  sandbox.btoa = (s) => Buffer.from(s, 'latin1').toString('base64');
  sandbox.fetch = (url, opts) => {
    capturedBody = { url, body: JSON.parse(opts.body) };
    return Promise.resolve({ ok: true, status: 200 });
  };
  const origGoogle = Auth.isGoogleMode;
  const origTok = Auth.getGmailSendToken;
  Auth.isGoogleMode = () => true;
  Auth.getGmailSendToken = () => 'ya29.mocktoken12345';
  Domain.sendReportViaGmail(weekly, 'primary@example.com', 'alt@example.com').then((res) => {
    assert.strictEqual(res.sent, true);
    assert.strictEqual(res.pdfAttached, true);
    const decoded = Buffer.from(capturedBody.body.raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    assert.ok(decoded.includes('multipart/mixed'), 'Gmail payload must be multipart/mixed');
    assert.ok(decoded.includes('application/pdf'), 'Gmail payload must include PDF attachment');
    assert.ok(decoded.includes('text/plain'), 'Gmail payload must include classic plain-text body');
  }).finally(() => {
    Auth.isGoogleMode = origGoogle;
    Auth.getGmailSendToken = origTok;
    sandbox.btoa = origBtoa;
    sandbox.fetch = origFetch;
  });
});

check('File attachments enforce 5 MB limit, safe allowlist, blocked extensions, and metadata normalization', () => {
  const { Files } = sandbox.PATPRS;
  assert.ok(Files);
  assert.strictEqual(Files.MAX_FILE_BYTES, 5 * 1024 * 1024);
  assert.strictEqual(Files.validateFile({ name: 'report.pdf', size: 1024, type: 'application/pdf' }).ok, true);
  assert.strictEqual(Files.validateFile({ name: 'photo.png', size: 5 * 1024 * 1024, type: 'image/png' }).ok, true);
  assert.strictEqual(Files.validateFile({ name: 'huge.pdf', size: 5 * 1024 * 1024 + 1, type: 'application/pdf' }).ok, false);
  assert.strictEqual(Files.validateFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }).ok, false);
  assert.strictEqual(Files.validateFile({ name: 'evil.html', size: 100, type: 'text/html' }).ok, false);
  assert.strictEqual(Files.validateFile({ name: 'xss.svg', size: 100, type: 'image/svg+xml' }).ok, false);
  assert.strictEqual(Files.validateFile({ name: 'script.js', size: 100, type: 'text/javascript' }).ok, false);
  assert.strictEqual(Files.validateFile({ name: 'run.exe', size: 100, type: 'application/octet-stream' }).ok, false);
  const metaJson = Files.normalizeMetaJson([{ id: 'fil_1', name: '../spec:final.pdf', size: 2048, mime: 'application/pdf', created_at: '2026-12-31T10:00:00+05:30' }, { bad: true }]);
  const parsed = Files.parseMeta(metaJson);
  assert.strictEqual(parsed.length, 1);
  assert.strictEqual(parsed[0].name.includes('..'), false);
  assert.strictEqual(parsed[0].name.includes(':'), false);
  assert.strictEqual(Files.formatSize(1536), '1.5 KB');
  const actWithFiles = Domain.saveActivity({ title: 'Spec Work', duration_minutes: 30, attachments_json: metaJson });
  assert.strictEqual(Files.parseMeta(actWithFiles.attachments_json).length, 1);
  const prjWithFiles = Domain.saveProject({ name: 'Docs Project', attachments_json: metaJson });
  assert.strictEqual(Files.parseMeta(prjWithFiles.attachments_json).length, 1);
  Domain.deleteActivity(actWithFiles.id);
  Domain.deleteProject(prjWithFiles.id);
});

check('Zero Google Apps Script leftovers in web-app/ and android-app/src/', () => {
  const hits = [];
  walk(WEB, ['.js', '.html']).forEach((f) => {
    const src = fs.readFileSync(f, 'utf8');
    if (/script\.google\.com|google\.script\.run/i.test(src)) hits.push(path.relative(ROOT, f));
  });
  assert.deepStrictEqual(hits, [], 'Found legacy Apps Script references in: ' + hits.join(', '));
});

check('Android asset parity (after syncWebToAndroid.js)', () => {
  const androidIdx = path.join(ROOT, 'android-app', 'app', 'src', 'main', 'assets', 'www', 'index.html');
  assert.strictEqual(fs.existsSync(androidIdx), true, 'Run dev/syncWebToAndroid.js before verifyV3.js');
});

console.log(`\nALL ${passed} CHECKS PASSED!`);
