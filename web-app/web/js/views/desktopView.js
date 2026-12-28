/**
 * PATPRS v3 — Desktop Monitor View (Opt-In Windows Active-Window Tracker)
 * Zero invented data; privacy-first blocklist & local JSON/localhost sync.
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const C = window.PATPRS.CONSTANTS;
  const D = window.PATPRS.Domain;
  const UI = window.PATPRS.UI;
  const Charts = window.PATPRS.Charts;
  const el = UI.el;

  function renderDesktopMonitor(root, app) {
    const sum = D.getDesktopSummary();
    const cfg = D.getDesktopConfig();
    const cats = D.listCategories();

    const wrap = el('div', { className: 'stack' });
    const statusBanner = el('div');

    const fileIn = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none;' });
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const res = D.importDesktopSessions(parsed);
        UI.toast(`Imported ${res.imported} session(s) (${res.skipped} skipped, ${res.excluded} excluded).`, 'success');
        app.rerender();
      } catch (err) {
        UI.toast('Could not read sessions file: ' + err.message, 'error');
      }
      fileIn.value = '';
    });

    const syncLaptopBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      onClick: async () => {
        syncLaptopBtn.disabled = true;
        UI.clear(statusBanner);
        try {
          const resp = await fetch('/api/desktop-sessions', { cache: 'no-store' });
          if (!resp.ok) throw new Error('Start monitor.ps1 on your laptop and open http://localhost:3100 to sync live.');
          const data = await resp.json();
          if (!data || !Array.isArray(data.sessions)) {
            throw new Error('No sessions found yet. Leave start-monitor.bat running for 15+ seconds.');
          }
          const res = D.importDesktopSessions(data);
          const activeLabel = data.active ? ` · Active now: ${data.active.app}` : '';
          statusBanner.appendChild(el('div', { className: 'callout ok', text: `Synced ${res.imported} new session(s) (${res.skipped} skipped, ${res.excluded} excluded)${activeLabel}.` }));
          UI.toast(`Synced ${res.imported} desktop session(s)!`, 'success');
          app.rerender();
        } catch (err) {
          statusBanner.appendChild(el('div', { className: 'callout info', text: 'Live laptop sync works on http://localhost:3100. On HTTPS / phone, use "Import sessions.json" instead.' }));
        } finally {
          syncLaptopBtn.disabled = false;
        }
      },
    }, [UI.icon('refresh', 15), 'Sync from Laptop']);

    const autoSyncEnabled = window.PATPRS.DB.getSetting('desktop_auto_sync', 'false') === 'true';
    const autoSyncBtn = el('button', {
      type: 'button',
      className: 'btn ' + (autoSyncEnabled ? 'btn-primary' : ''),
      onClick: () => {
        const next = !autoSyncEnabled;
        window.PATPRS.DB.setSetting('desktop_auto_sync', next ? 'true' : 'false', 'boolean', 'desktop', 'Auto-sync laptop sessions every 30s');
        UI.toast(next ? 'Desktop Monitor auto-sync ON (pushes to your Google Drive when signed in).' : 'Desktop Monitor auto-sync OFF.', 'info');
        app.rerender();
      },
    }, [UI.icon('activity', 15), autoSyncEnabled ? 'Auto-Sync: ON' : 'Auto-Sync: OFF']);

    const hero = el('div', { className: 'card', style: 'display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;' }, [
      el('div', {}, [
        el('h2', { style: 'margin:0 0 4px;font-size:18px;', text: 'Desktop Monitor' }),
        el('p', { className: 'card-subtitle', text: 'Track real Windows app time privately. When signed in with Google, laptop sessions sync automatically to your phone via your Drive.' }),
      ]),
      el('div', { className: 'toolbar-group' }, [
        fileIn,
        autoSyncBtn,
        syncLaptopBtn,
        el('button', { type: 'button', className: 'btn', onClick: () => fileIn.click() }, [UI.icon('upload', 15), 'Import sessions.json']),
      ]),
    ]);
    wrap.appendChild(hero);
    wrap.appendChild(statusBanner);

    wrap.appendChild(el('div', { className: 'kpi-strip' }, [
      el('div', { className: 'kpi-tile green' }, [
        el('span', { className: 'stat-label', text: 'Today Tracked' }),
        el('span', { className: 'stat-value', text: UI.formatMinutes(sum.todayMinutes) }),
        el('span', { className: 'form-hint', text: `${sum.todayCount} session(s) today` }),
      ]),
      el('div', { className: 'kpi-tile cyan' }, [
        el('span', { className: 'stat-label', text: 'Total Desktop' }),
        el('span', { className: 'stat-value', text: UI.formatMinutes(sum.totalMinutes) }),
        el('span', { className: 'form-hint', text: `${sum.sessionCount} total logs` }),
      ]),
      el('div', { className: 'kpi-tile blue' }, [
        el('span', { className: 'stat-label', text: 'Top App' }),
        el('span', { className: 'stat-value', text: sum.byApp.length ? sum.byApp[0].app : '—' }),
        el('span', { className: 'form-hint', text: sum.byApp.length ? UI.formatMinutes(sum.byApp[0].minutes) : 'No sessions yet' }),
      ]),
      el('div', { className: 'kpi-tile warn' }, [
        el('span', { className: 'stat-label', text: 'Last Import' }),
        el('span', { className: 'stat-value', style: 'font-size:15px;', text: sum.lastSync ? sum.lastSync.slice(5, 16).replace('T', ' ') : 'Never' }),
        el('span', { className: 'form-hint', text: 'Opt-in only' }),
      ]),
    ]));

    // Chart + Setup guide
    const chartWrap = el('div', { className: 'chart-canvas-wrap' });
    wrap.appendChild(el('div', { className: 'grid-2' }, [
      el('div', { className: 'card chart-card' }, [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title', text: 'Time by Desktop App' }),
          el('span', { className: 'badge badge-cyan', text: 'Real tracked logs' }),
        ]),
        chartWrap,
      ]),
      el('div', { className: 'card stack', style: 'gap:10px;' }, [
        el('h3', { className: 'card-title', text: 'How to Start on Windows' }),
        el('div', { className: 'callout ok', text: '1. Double-click windows-app/desktop-monitor/start-monitor.bat on your laptop.' }),
        el('div', { className: 'callout info', text: '2. Leave it open while working (Ctrl+C stops it). It writes sessions.json locally every 15s.' }),
        el('div', { className: 'callout warn', text: '3. Click "Sync from Laptop" on localhost:3100 — or click "Import sessions.json" anywhere.' }),
      ]),
    ]));

    // Recent Desktop Sessions
    wrap.appendChild(el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', text: 'Recent Desktop Sessions' }),
        el('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: 'View Activities →', onClick: () => app.navigate('activities') }),
      ]),
      UI.dataTable([
        { label: 'App / Window', key: 'title' },
        { label: 'Date', key: 'date' },
        { label: 'Type', render: (r) => el('span', { className: 'badge badge-blue', text: r.activity_type }) },
        { label: 'Duration', render: (r) => el('span', { className: 'badge badge-green', text: UI.formatMinutes(r.duration_minutes) }) },
      ], sum.recent, 'No desktop sessions imported yet. Run start-monitor.bat and sync or import sessions.json.'),
    ]));

    // Privacy Exclusions & Auto-Category Rules
    const exclIn = el('input', { className: 'input', type: 'text', value: cfg.excludes, placeholder: 'password,bank,incognito' });
    const rulesArea = el('textarea', { className: 'textarea', style: 'font-family:var(--font-mono);font-size:12px;min-height:110px;' });
    rulesArea.value = cfg.rules.map((r) => `${r.keyword}=${r.category_id}:${r.activity_type}`).join('\n');

    wrap.appendChild(el('div', { className: 'card stack' }, [
      el('h3', { className: 'card-title', text: 'Privacy Blocklist & Category Mapping' }),
      UI.field('Exclude keywords (comma-separated — skipped during import)', exclIn, 'Example: password,bitwarden,incognito,bank'),
      UI.field('App Rules (one per line: keyword=category_id:ACTIVITY_TYPE)', rulesArea, 'Available categories: ' + cats.map((c) => c.id).join(', ')),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        style: 'align-self:flex-start;',
        text: 'Save Monitor Rules',
        onClick: () => {
          const parsedRules = rulesArea.value.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
            const [kw, rest] = line.split('=');
            const [catId, actType] = String(rest || '').split(':');
            return {
              keyword: (kw || '').trim(),
              category_id: (catId || 'cat_dev').trim(),
              activity_type: C.ENUMS.activity_type.includes((actType || '').trim()) ? actType.trim() : 'DEEP_WORK',
            };
          }).filter((r) => r.keyword);
          D.saveDesktopConfig(parsedRules, exclIn.value);
          UI.toast('Desktop Monitor rules saved.', 'success');
        },
      }),
    ]));

    root.appendChild(wrap);

    if (sum.byApp.length) {
      Charts.doughnutChart(
        'desk-apps',
        chartWrap,
        sum.byApp.map((a) => a.app),
        sum.byApp.map((a) => a.minutes),
        ['#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#f59e0b', '#14b8a6', '#22c55e', '#64748b']
      );
    } else {
      chartWrap.appendChild(el('div', { className: 'empty-state', style: 'margin-top:14px;', text: 'App breakdown appears after your first desktop session import.' }));
    }
  }

  window.PATPRS.Views.desktop = renderDesktopMonitor;
})();
