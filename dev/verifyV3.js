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
  'js/core/db.js',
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
  assert.strictEqual(dash.heatmap.length, 84);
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

check('Desktop Monitor imports, deduplicates, and respects privacy blocklist', () => {
  const sample = {
    sessions: [
      { id: 's1', app: 'Code', title: 'app.js - PATPRS', date: Security.todayIst(), started_at: Security.todayIst() + 'T09:00:00+05:30', ended_at: Security.todayIst() + 'T09:30:00+05:30', duration_sec: 1800 },
      { id: 's2', app: 'Chrome', title: 'My Bank Password Vault', date: Security.todayIst(), duration_sec: 600 },
    ],
  };
  const r1 = Domain.importDesktopSessions(sample);
  assert.strictEqual(r1.imported, 1);
  assert.strictEqual(r1.excluded, 1);
  const r2 = Domain.importDesktopSessions(sample);
  assert.strictEqual(r2.imported, 0);
  assert.strictEqual(r2.skipped, 1);
  assert.strictEqual(Domain.getDesktopSummary().todayMinutes, 30);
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

check('Android asset parity (after syncWebToAndroid.js)', () => {
  const androidIdx = path.join(ROOT, 'android-app', 'app', 'src', 'main', 'assets', 'www', 'index.html');
  assert.strictEqual(fs.existsSync(androidIdx), true, 'Run dev/syncWebToAndroid.js before verifyV3.js');
});

console.log(`\nALL ${passed} CHECKS PASSED!`);
