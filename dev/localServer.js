/**
 * PATPRS 2.0 — Zero-Dependency Local Preview Server
 *
 * Runs the REAL frontend templates (src/frontend/) and REAL backend .gs
 * services (src/backend/) inside a Node.js VM context backed by an in-memory
 * mock Google Sheet — so you can test the UI and backend logic locally before
 * connecting any Google account or deploying to Apps Script.
 *
 * Usage:  node dev/localServer.js
 * URL:    http://localhost:3000
 * Note:   Excluded from Google Apps Script deployment via .claspignore.
 *         Data lives in memory only and resets when the server restarts.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const SRC_DIR = path.resolve(__dirname, '..', 'src');

// ---------------------------------------------------------------------------
// 1. Minimal in-memory Google Sheets mock (enough for Bootstrap + Repository)
// ---------------------------------------------------------------------------
function createMockSpreadsheet() {
  const sheets = new Map();

  function makeSheet(name) {
    const data = []; // 2D array of rows
    const api = {
      getName: () => name,
      getLastRow: () => data.length,
      getLastColumn: () => (data[0] ? data[0].length : 0),
      getMaxRows: () => Math.max(data.length, 2),
      getMaxColumns: () => (data[0] ? data[0].length : 26),
      setFrozenRows: () => {},
      deleteColumns: () => {},
      deleteRows: (startRow, howMany) => {
        data.splice(startRow - 1, howMany);
      },
      appendRow: (row) => {
        data.push(row.slice());
      },
      getRange: (row, col, numRows = 1, numCols = 1) => ({
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const srcRow = data[row - 1 + r] || [];
            const slice = [];
            for (let c = 0; c < numCols; c++) {
              slice.push(srcRow[col - 1 + c] !== undefined ? srcRow[col - 1 + c] : '');
            }
            out.push(slice);
          }
          return out;
        },
        setValues: (matrix) => {
          for (let r = 0; r < matrix.length; r++) {
            const targetIdx = row - 1 + r;
            if (!data[targetIdx]) data[targetIdx] = [];
            for (let c = 0; c < matrix[r].length; c++) {
              data[targetIdx][col - 1 + c] = matrix[r][c];
            }
          }
        },
        setFontWeight: () => {},
        setBackground: () => {},
        setFontColor: () => {},
        setNumberFormat: () => {},
      }),
    };
    return api;
  }

  return {
    getId: () => 'LOCAL_IN_MEMORY_DEV_SHEET',
    getSheetByName: (name) => sheets.get(name) || null,
    insertSheet: (name) => {
      const sh = makeSheet(name);
      sheets.set(name, sh);
      return sh;
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Load real backend .gs files into an isolated VM sandbox
// ---------------------------------------------------------------------------
const mockSpreadsheet = createMockSpreadsheet();
const scriptProps = {
  PATPRS_SPREADSHEET_ID: 'LOCAL_IN_MEMORY_DEV_SHEET',
  PATPRS_ENV_NAME: 'DEV',
};
const userProps = {};
const memCache = new Map();

function formatIstNaive(dateObj) {
  const istMs = dateObj.getTime() + 330 * 60 * 1000;
  const d = new Date(istMs);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

const sandbox = {
  console: {
    log: (...args) => console.log('[GAS]', ...args),
    warn: (...args) => console.warn('[GAS]', ...args),
    error: (...args) => console.error('[GAS]', ...args),
  },
  Date, Math, JSON, String, Number, Boolean, Object, Array, RegExp, Error,
  parseInt, isNaN, isFinite,
  Utilities: {
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, _tz, pattern) => {
      const full = formatIstNaive(d instanceof Date ? d : new Date());
      if (pattern === 'yyyy-MM-dd') return full.slice(0, 10);
      return full;
    },
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: (k) => (scriptProps[k] !== undefined ? scriptProps[k] : null),
      setProperty: (k, v) => { scriptProps[k] = String(v); },
    }),
    getUserProperties: () => ({
      getProperty: (k) => (userProps[k] !== undefined ? userProps[k] : null),
      setProperty: (k, v) => { userProps[k] = String(v); },
      deleteProperty: (k) => { delete userProps[k]; },
    }),
  },
  SpreadsheetApp: {
    openById: () => mockSpreadsheet,
    getActiveSpreadsheet: () => mockSpreadsheet,
  },
  CacheService: {
    getUserCache: () => ({
      get: (k) => (memCache.has(k) ? memCache.get(k) : null),
      put: (k, v) => { memCache.set(k, String(v)); },
      getAll: (keys) => {
        const out = {};
        keys.forEach((k) => { if (memCache.has(k)) out[k] = memCache.get(k); });
        return out;
      },
      putAll: (obj) => {
        Object.keys(obj).forEach((k) => memCache.set(k, String(obj[k])));
      },
      removeAll: (keys) => {
        keys.forEach((k) => memCache.delete(k));
      },
    }),
  },
  LockService: {
    getUserLock: () => ({
      tryLock: () => true,
      releaseLock: () => {},
    }),
  },
};

vm.createContext(sandbox);

const backendFiles = [
  'backend/config/constants.gs',
  'backend/config/env.gs',
  'backend/core/errors.gs',
  'backend/core/security.gs',
  'backend/core/validator.gs',
  'backend/core/cache.gs',
  'backend/core/logger.gs',
  'backend/core/repository.gs',
  'backend/core/bootstrap.gs',
  'backend/services/activityService.gs',
  'backend/services/timeTrackerService.gs',
  'backend/services/taskService.gs',
  'backend/services/projectService.gs',
  'backend/services/goalService.gs',
  'backend/services/learningService.gs',
  'backend/services/skillService.gs',
  'backend/services/knowledgeService.gs',
  'backend/services/achievementService.gs',
  'backend/services/searchService.gs',
  'backend/services/dashboardService.gs',
  'backend/services/analyticsService.gs',
  'backend/services/reportService.gs',
  'backend/automation/weeklyReportTrigger.gs',
  'backend/integrations/googleSyncService.gs',
  'backend/integrations/githubSyncService.gs',
  'backend/integrations/futureIngestStub.gs',
  'backend/services/backupService.gs',
  'backend/services/categoryService.gs',
  'backend/services/settingsService.gs',
  'backend/core/router.gs',
];

for (const rel of backendFiles) {
  const full = path.join(SRC_DIR, rel);
  vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
}

// Initialize all 16 in-memory tabs + structural defaults on startup
const bootResult = sandbox.bootstrapDatabase();
console.log(
  `[PATPRS Local] Bootstrapped ${bootResult.total_tables} in-memory tabs ` +
  `(seeded ${bootResult.seeded.categories} core categories, ${bootResult.seeded.settings} settings).`
);

// ---------------------------------------------------------------------------
// 3. Minimal GAS HtmlService template renderer for src/frontend/index.html
// ---------------------------------------------------------------------------
function renderIndexHtml() {
  const indexPath = path.join(SRC_DIR, 'frontend', 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  const vars = {
    appName: sandbox.Constants ? sandbox.Constants.APP_NAME : 'PATPRS 2.0',
    appVersion: '2.0.0-local',
    timezone: 'Asia/Kolkata',
  };

  // Replace <?!= include('frontend/...'); ?>
  html = html.replace(/<\?!=\s*include\(['"]([^'"]+)['"]\);\s*\?>/g, (_m, incPath) => {
    const safeRel = String(incPath).replace(/\.html$/i, '') + '.html';
    if (!safeRel.startsWith('frontend/') || safeRel.includes('..')) {
      return `<!-- Blocked include: ${incPath} -->`;
    }
    const target = path.join(SRC_DIR, safeRel);
    return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : `<!-- Missing: ${safeRel} -->`;
  });

  // Replace <?= varName ?>
  html = html.replace(/<\?=\s*([a-zA-Z0-9_]+)\s*\?>/g, (_m, key) => {
    return vars[key] !== undefined ? String(vars[key]) : '';
  });

  // Inject browser-side google.script.run shim pointing to /__api
  const shim = `<script>
  (function () {
    function makeRunner(okFn, errFn) {
      return {
        withSuccessHandler: function (fn) { return makeRunner(fn, errFn); },
        withFailureHandler: function (fn) { return makeRunner(okFn, fn); },
        apiDispatch: function (action, payload) {
          fetch('/__api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: action, payload: payload || {} }),
          })
            .then(function (r) { return r.json(); })
            .then(function (data) { if (okFn) okFn(data); })
            .catch(function (err) { if (errFn) errFn({ message: err.message }); });
        },
      };
    }
    window.google = { script: { run: makeRunner(null, null) } };
    console.info('[PATPRS Local] Running against in-memory mock Google Sheet.');
  })();
  </script>`;

  html = html.replace('</head>', `${shim}\n</head>`);
  return html;
}

// ---------------------------------------------------------------------------
// 4. HTTP Server (localhost only — 127.0.0.1)
// ---------------------------------------------------------------------------
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
    try {
      const html = renderIndexHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Template error: ' + err.message);
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/__api') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const result = sandbox.apiDispatch(parsed.action, parsed.payload || {});
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: { code: 'BAD_REQUEST', message: err.message } }));
      }
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[PATPRS Local] Serving on http://localhost:${PORT} (in-memory dev mode)`);
});
