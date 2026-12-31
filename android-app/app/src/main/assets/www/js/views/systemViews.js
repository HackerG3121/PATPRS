/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — System Views: Integrations, Backup/Restore/Import/Export, Categories, Search, Settings
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;
  const DB = window.PATPRS.DB;
  const D = window.PATPRS.Domain;
  const UI = window.PATPRS.UI;
  const Auth = window.PATPRS.Auth;
  const DriveSync = window.PATPRS.DriveSync;
  const Theme = window.PATPRS.Theme;
  const el = UI.el;

  // ---------- 13. Google & 14. GitHub Integrations ----------
  function renderIntegrations(root, app) {
    const user = Auth.getUser();
    const gh = D.getIntegration('github');
    const ghCfg = (() => { try { return JSON.parse(gh.config_json || '{}'); } catch (_) { return {}; } })();
    const ghUserIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., octocat', value: ghCfg.username || '' });
    const ghPatIn = el('input', { className: 'input', type: 'password', placeholder: 'Optional fine-grained read-only token (stored on this device only)' });
    const driveState = DriveSync.getState();

    function githubLogoSvg() {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '15');
      svg.setAttribute('height', '15');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.9 1.3 1.9 1.3 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z');
      svg.appendChild(p);
      return svg;
    }

    function openConnectGitHubModal(onDone) {
      const uIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., HackerG3121', value: (ghUserIn.value || ghCfg.username || '').trim() });
      const tIn = el('input', { className: 'input', type: 'password', placeholder: 'Optional GitHub key (ghp_... / github_pat_...)' });
      const msgBox = el('div');
      const connectSubmit = el('button', {
        type: 'button',
        className: 'btn btn-primary',
        onClick: async () => {
          connectSubmit.disabled = true;
          UI.clear(msgBox);
          try {
            const res = await D.connectGitHubAccount(uIn.value, tIn.value || undefined);
            tIn.value = '';
            modal.close();
            UI.toast(`Connected @${res.username}! ${res.summary}`, 'success');
            if (onDone) onDone();
          } catch (err) {
            msgBox.appendChild(el('div', { className: 'callout warn', text: err.message }));
          } finally {
            connectSubmit.disabled = false;
          }
        },
      }, [githubLogoSvg(), 'Connect GitHub']);

      const tokenHelperUrl = 'https://github.com/settings/tokens/new?description=PATPRS+Read-Only&scopes=read:user,public_repo';
      let modal = null;
      const tokenDetails = el('details', { style: 'margin-top:4px;' }, [
        el('summary', { className: 'form-hint', style: 'cursor:pointer;user-select:none;', text: 'Advanced: Use a read-only GitHub key (optional)' }),
        el('div', { className: 'stack', style: 'gap:8px;margin-top:8px;' }, [
          UI.field('Optional Read-Only GitHub Key', tIn, 'Stored strictly on this device (never uploaded to Drive). Leave empty to connect with username only.'),
          UI.safeExternalAnchor(tokenHelperUrl, 'Create Pre-Filled Key on GitHub ↗', 'btn btn-sm'),
        ]),
      ]);
      uIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') connectSubmit.click(); });
      modal = UI.openModal({
        title: 'Connect GitHub',
        body: el('div', { className: 'stack', style: 'gap:12px;' }, [
          el('div', { className: 'callout info', text: 'Just enter your GitHub username — no key or password required.' }),
          UI.field('GitHub Username', uIn, 'Verifies your profile and imports recent public Push & PR events.'),
          tokenDetails,
          msgBox,
        ]),
        footer: [
          el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
          connectSubmit,
        ],
      });
      setTimeout(() => uIn.focus(), 40);
    }

    const ghConnected = Boolean(gh.enabled && ghCfg.username);
    const ghConnectBtn = el('button', {
      type: 'button',
      className: 'btn' + (ghConnected ? '' : ' btn-primary'),
      onClick: () => openConnectGitHubModal(() => app.rerender()),
    }, [githubLogoSvg(), ghConnected ? 'Switch Account' : 'Connect GitHub']);

    const ghBtn = el('button', {
      type: 'button',
      className: 'btn' + (ghConnected ? ' btn-primary' : ''),
      text: 'Sync GitHub Events',
      onClick: async () => {
        ghBtn.disabled = true;
        try {
          const res = await D.syncGitHubRepos(ghUserIn.value, ghPatIn.value || undefined);
          ghPatIn.value = '';
          UI.toast(res.summary, 'success');
          app.rerender();
        } catch (err) {
          UI.toast(err.message, 'error');
        } finally {
          ghBtn.disabled = false;
        }
      },
    });

    const driveCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'Google Account & Drive Storage' }),
          el('p', { className: 'card-subtitle', text: `Scope: drive.file (accesses only PATPRS Data/${DriveSync.FILE_NAME} inside your own Drive)` }),
        ]),
        el('span', { className: 'badge ' + (Auth.isGoogleMode() ? 'badge-green' : 'badge-warn'), text: Auth.isGoogleMode() ? 'CONNECTED' : 'LOCAL MODE' }),
      ]),
      el('div', { className: 'callout ' + (Auth.isGoogleMode() ? 'ok' : 'info') },
        Auth.isGoogleMode()
          ? `Signed in as ${user.email}. All records sync strictly inside your own Google Drive account.`
          : 'You are in a local-only workspace. Sign in with Google from Settings to enable cross-device Drive sync.'
      ),
      el('div', { className: 'form-hint', text: `Status: ${driveState.status}` + (driveState.lastSyncedAt ? ` · Last synced ${driveState.lastSyncedAt.slice(0, 16).replace('T', ' ')}` : '') }),
      Auth.isGoogleMode()
        ? el('div', { className: 'toolbar-group' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Sync with Google Drive Now',
            onClick: async () => {
              try {
                if (!Auth.hasLiveToken()) await Auth.refreshGoogleToken(false);
                const r = await DB.syncNow();
                if (!r.skipped) UI.toast('Synced with your Google Drive!', 'success');
                app.rerender();
              } catch (err) { UI.toast(err.message, 'error'); }
            },
          }),
        ])
        : null,
    ]);

    const ghCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'GitHub Read-Only Sync' }),
          el('p', { className: 'card-subtitle', text: 'Connect with your GitHub username — no key required. Imports public Push & PR events into Activities.' }),
        ]),
        el('span', { className: 'badge ' + (ghConnected && gh.last_status === 'OK' ? 'badge-green' : ''), text: ghConnected ? 'CONNECTED' : (gh.last_status || 'READY') }),
      ]),
      ghConnected
        ? el('div', { className: 'checkin-row' }, [
          el('div', { style: 'display:flex;align-items:center;gap:10px;min-width:0;' }, [
            ghCfg.avatar_url && S.isSafeHttpUrl(ghCfg.avatar_url)
              ? el('img', { src: ghCfg.avatar_url, alt: ghCfg.username, style: 'width:34px;height:34px;border-radius:50%;flex-shrink:0;' })
              : el('span', { className: 'badge badge-cyan', text: '@' }),
            el('div', { style: 'min-width:0;' }, [
              el('div', { style: 'font-weight:600;', text: `${ghCfg.display_name || ghCfg.username} (@${ghCfg.username})` }),
              el('div', { className: 'form-hint', text: `${ghCfg.has_pat ? 'Using optional local key' : 'Connected via username (no key)'}` + (ghCfg.public_repos ? ` · ${ghCfg.public_repos} public repos` : '') }),
            ]),
          ]),
          UI.safeExternalAnchor(`https://github.com/${encodeURIComponent(ghCfg.username)}`, 'Profile ↗', 'btn btn-sm'),
        ])
        : UI.field('GitHub Username', ghUserIn, 'Enter your username and click Connect GitHub (no key needed).'),
      gh.last_summary ? el('div', { className: 'form-hint', text: `Last run: ${gh.last_summary}` }) : null,
      el('div', { className: 'toolbar-group' }, [
        ghConnectBtn,
        ghConnected ? ghBtn : null,
        DB.getLocalSecret('github_pat') ? el('button', { type: 'button', className: 'btn btn-danger btn-sm', text: 'Clear Saved Token', onClick: () => { DB.setLocalSecret('github_pat', ''); UI.toast('Local GitHub token cleared.', 'info'); app.rerender(); } }) : null,
        ghConnected ? el('button', { type: 'button', className: 'btn btn-danger btn-sm', text: 'Disconnect', onClick: () => { D.disconnectGitHub(); UI.toast('GitHub disconnected.', 'info'); app.rerender(); } }) : null,
      ]),
      el('details', {}, [
        el('summary', { className: 'form-hint', style: 'cursor:pointer;user-select:none;', text: 'Advanced: Use an optional read-only GitHub key' }),
        el('div', { style: 'margin-top:8px;' }, UI.field('Optional Read-Only GitHub Key', ghPatIn, DB.getLocalSecret('github_pat') ? 'A key is saved locally on this device (excluded from Drive backups).' : 'Only needed for higher GitHub API rate limits.')),
      ]),
    ]);

    const CalSync = window.PATPRS.CalendarSync;
    const calRec = CalSync ? CalSync.getRecord() : { last_status: '', last_summary: '' };
    const calConnected = Boolean(CalSync && CalSync.isConnected());
    const calUpcoming = calConnected ? CalSync.getUpcomingEvents(12) : [];

    const calSyncBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: calConnected ? 'Sync Calendar Now' : 'Connect & Sync Calendar',
      onClick: async () => {
        calSyncBtn.disabled = true;
        try {
          const res = await CalSync.sync({ silent: false });
          UI.toast(res.summary, 'success');
          app.rerender();
        } catch (err) {
          UI.toast(err.message, 'error');
        } finally {
          calSyncBtn.disabled = false;
        }
      },
    });

    const calCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'Google Calendar (Events & Meetings)' }),
          el('p', { className: 'card-subtitle', text: 'Read & create events/meetings (`calendar.events`) using your same signed-in Google account.' }),
        ]),
        el('span', { className: 'badge ' + (calConnected ? 'badge-green' : Auth.isGoogleMode() ? 'badge-cyan' : 'badge-warn'), text: calConnected ? 'CONNECTED' : Auth.isGoogleMode() ? 'READY' : 'LOCAL MODE' }),
      ]),
      el('div', { className: 'callout ' + (calConnected ? 'ok' : 'info') },
        !Auth.isGoogleMode()
          ? 'Sign in with Google to fetch your events and meetings from Google Calendar.'
          : calConnected
            ? `Linked to ${user.email}. Shows events from the last 7 days and next 30 days (synced across devices via Google Drive).`
            : `Tap Connect to authorize Google Calendar event access for ${user.email}.`
      ),
      calRec.last_summary ? el('div', { className: 'form-hint', text: calRec.last_summary + (calRec.last_sync_at ? ` · ${calRec.last_sync_at.slice(0, 16).replace('T', ' ')}` : '') }) : null,
      Auth.isGoogleMode()
        ? el('div', { className: 'toolbar-group' }, [
          calSyncBtn,
          calConnected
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
          calConnected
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
        ])
        : null,
      calConnected && calUpcoming.length
        ? el('div', { className: 'item-list' }, calUpcoming.map((ev) => {
          const already = CalSync.isEventLogged(ev.id);
          return el('div', { className: 'checkin-row' }, [
            el('div', { style: 'min-width:0;' }, [
              el('div', { style: 'font-weight:600;font-size:13px;', text: ev.title }),
              el('div', { className: 'form-hint', text: `${ev.date} · ${CalSync.formatEventTime(ev)}` + (ev.duration_minutes ? ` (${UI.formatMinutes(ev.duration_minutes)})` : '') + (ev.location ? ` · ${ev.location}` : '') }),
            ]),
            el('div', { className: 'toolbar-group', style: 'flex-shrink:0;' }, [
              ev.meet_link ? UI.safeExternalAnchor(ev.meet_link, 'Join Meet', 'btn btn-sm') : null,
              el('button', {
                type: 'button',
                className: 'btn btn-sm' + (already ? '' : ' btn-primary'),
                disabled: already,
                text: already ? 'Logged' : 'Log',
                onClick: () => {
                  const r = CalSync.logEventAsActivity(ev);
                  if (r.logged) { UI.toast('Meeting logged to Activities!', 'success'); app.rerender(); }
                },
              }),
            ]),
          ]);
        }))
        : (calConnected ? el('div', { className: 'form-hint', text: 'No upcoming events or meetings in the next 30 days.' }) : null),
    ]);

    root.appendChild(el('div', { className: 'stack' }, [driveCard, calCard, ghCard]));
  }

  // ---------- 15. Backup & Restore + 16. Import & Export ----------
  function renderData(root, app) {
    const tblSel = UI.selectInput(D.IMPORTABLE_TABLES.map((t) => ({ value: t, label: t })), 'activities');
    const stratSel = UI.selectInput([{ value: 'skip', label: 'Skip duplicates' }, { value: 'update', label: 'Update matching IDs' }], 'skip');
    const csvFileIn = el('input', { type: 'file', accept: '.csv,text/csv', className: 'input' });
    const jsonFileIn = el('input', { type: 'file', accept: '.json,application/json', className: 'input' });
    const importResult = el('div');

    const backupLabelIn = el('input', { className: 'input', type: 'text', placeholder: 'Optional backup label...' });

    const backupCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', text: 'Backups & Restore' }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Download Full JSON Backup',
          onClick: () => {
            const snap = DB.exportSnapshot({ excludeBackups: true });
            UI.downloadFile(`patprs_backup_${S.todayIst()}.json`, JSON.stringify(snap, null, 2), 'application/json');
            UI.toast('Backup downloaded.', 'success');
          },
        }),
      ]),
      el('div', { className: 'toolbar-group' }, [
        backupLabelIn,
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Create Snapshot',
          onClick: () => {
            D.createBackup(backupLabelIn.value, 'MANUAL');
            backupLabelIn.value = '';
            UI.toast('Safety snapshot saved.', 'success');
            app.rerender();
          },
        }),
      ]),
      UI.field('Restore from JSON Backup File', jsonFileIn, 'Shows a diff preview and takes an automatic pre-restore safety backup first.'),
      el('button', {
        type: 'button',
        className: 'btn',
        text: 'Preview & Restore JSON',
        onClick: async () => {
          const f = jsonFileIn.files && jsonFileIn.files[0];
          if (!f) { UI.toast('Choose a JSON backup file first.', 'warn'); return; }
          try {
            const parsed = JSON.parse(await f.text());
            const diffs = D.previewRestore(parsed);
            let m = null;
            m = UI.openModal({
              title: 'Confirm Restore Diff',
              body: el('div', { className: 'stack' }, [
                el('div', { className: 'callout warn', text: 'A pre-restore safety snapshot will be saved automatically before applying this backup.' }),
                UI.dataTable([
                  { label: 'Table', key: 'table' },
                  { label: 'Current', key: 'current' },
                  { label: 'Incoming', key: 'incoming' },
                ], diffs),
              ]),
              footer: [
                el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => m.close() }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-primary',
                  text: 'Restore Now',
                  onClick: () => {
                    D.restoreFromSnapshot(parsed, f.name);
                    m.close();
                    UI.toast('Workspace restored!', 'success');
                    app.rerender();
                  },
                }),
              ],
            });
          } catch (err) { UI.toast(err.message, 'error'); }
        },
      }),
      UI.dataTable([
        { label: 'Label', key: 'label' },
        { label: 'Reason', render: (b) => el('span', { className: 'badge', text: b.reason }) },
        { label: 'Records', key: 'record_count' },
        { label: 'Created', render: (b) => (b.created_at || '').slice(0, 16).replace('T', ' ') },
        {
          label: 'Actions',
          render: (b) => el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Restore',
            onClick: () => UI.confirmDialog('Restore Snapshot', `Restore "${b.label}"? A safety copy of current state is saved first.`, 'Restore', () => {
              D.restoreFromSnapshot(JSON.parse(b.payload_json), b.label);
              UI.toast('Restored snapshot.', 'success');
              app.rerender();
            }),
          }),
        },
      ], D.listBackups(), 'No snapshots yet.'),
    ]);

    const csvCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', text: 'CSV Import & Export (Formula-Safe)' }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Export Selected CSV',
          onClick: () => {
            const csv = D.exportTableCsv(tblSel.value);
            UI.downloadFile(`patprs_${tblSel.value}_${S.todayIst()}.csv`, csv, 'text/csv;charset=utf-8');
          },
        }),
      ]),
      el('div', { className: 'form-grid' }, [
        UI.field('Table', tblSel),
        UI.field('Duplicate Strategy', stratSel),
        UI.field('CSV File', csvFileIn, null, true),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        text: 'Import CSV',
        onClick: async () => {
          const f = csvFileIn.files && csvFileIn.files[0];
          if (!f) { UI.toast('Choose a CSV file first.', 'warn'); return; }
          try {
            const res = D.importCsv(tblSel.value, await f.text(), stratSel.value);
            UI.clear(importResult);
            importResult.appendChild(el('div', { className: 'callout ok', text: `Inserted ${res.inserted}, updated ${res.updated}, skipped ${res.skipped}, errors ${res.errors.length}.` }));
            if (res.errors.length) {
              importResult.appendChild(el('div', { className: 'form-hint', text: res.errors.slice(0, 5).join(' | ') }));
            }
          } catch (err) { UI.toast(err.message, 'error'); }
        },
      }),
      importResult,
    ]);

    root.appendChild(el('div', { className: 'stack' }, [backupCard, csvCard]));
  }

  // ---------- 17. Custom Categories ----------
  function openCategoryModal(existing, onSaved) {
    const c = existing || {};
    const nameIn = el('input', { className: 'input', type: 'text', placeholder: 'Category name', value: c.name || '' });
    const colorIn = el('input', { className: 'color-input', type: 'color', value: c.color || '#10b981' });
    const iconSel = UI.selectInput(C.ENUMS.category_icons, c.icon || 'tag');
    let modal = null;
    modal = UI.openModal({
      title: c.id ? 'Edit Category' : 'New Category',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Name', nameIn, null, true),
        UI.field('Color', colorIn),
        UI.field('Icon', iconSel),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save',
          onClick: () => {
            try {
              D.saveCategory({ id: c.id, name: nameIn.value, color: colorIn.value, icon: iconSel.value });
              modal.close();
              UI.toast('Category saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderCategories(root) {
    const wrap = el('div', { className: 'stack' });
    const area = el('div');

    function draw() {
      UI.clear(area);
      area.appendChild(UI.dataTable([
        { label: 'Name', render: (c) => el('span', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [el('span', { className: 'swatch-dot', style: 'background:' + c.color }), c.name]) },
        { label: 'Group', render: (c) => el('span', { className: 'badge ' + (c.is_system ? 'badge-blue' : 'badge-green'), text: c.group }) },
        { label: 'Icon', key: 'icon' },
        {
          label: 'Actions',
          render: (c) => el('div', { className: 'toolbar-group' }, [
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Edit', onClick: () => openCategoryModal(c, draw) }),
            !c.is_system
              ? el('button', { type: 'button', className: 'btn btn-sm btn-danger', text: 'Delete', onClick: () => UI.confirmDialog('Delete Category', `Remove "${c.name}"?`, 'Delete', () => { D.deleteCategory(c.id); draw(); }) })
              : el('span', { className: 'form-hint', text: 'Protected' }),
          ]),
        },
      ], D.listCategories()));
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'CORE categories are protected from deletion; add your own custom categories anytime.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openCategoryModal(null, draw) }, [UI.icon('plus', 15), 'New Category']),
    ]));
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 18. Global Search ----------
  function renderSearch(root, app, params) {
    const qIn = el('input', { className: 'input', type: 'search', placeholder: 'Search across activities, tasks, projects, goals, learning, skills, notes, achievements...', value: (params && params.q) || '' });
    const area = el('div', { className: 'item-list' });

    function draw() {
      const q = qIn.value.trim();
      UI.clear(area);
      if (!q) {
        area.appendChild(el('div', { className: 'empty-state', text: 'Type a keyword to search across all 8 personal data modules.' }));
        return;
      }
      const res = D.globalSearch(q);
      if (!res.length) {
        area.appendChild(el('div', { className: 'empty-state', text: `No matches found for "${q}".` }));
        return;
      }
      res.forEach((r) => {
        area.appendChild(el('button', {
          type: 'button',
          className: 'search-result-item',
          onClick: () => app.navigate(r.route),
        }, [
          el('div', {}, [
            el('div', { style: 'font-weight:600;', text: r.title }),
            el('div', { className: 'form-hint', text: r.subtitle }),
          ]),
          el('span', { className: 'badge badge-cyan', text: r.module }),
        ]));
      });
    }

    qIn.addEventListener('input', draw);
    root.appendChild(el('div', { className: 'stack' }, [
      el('div', { className: 'card' }, qIn),
      area,
    ]));
    draw();
    setTimeout(() => qIn.focus(), 50);
  }

  // ---------- 19. Settings ----------
  function renderSettings(root, app) {
    const user = Auth.getUser();
    const pref = Theme.getPreference();
    const nameIn = el('input', { className: 'input', type: 'text', value: DB.getSetting('display_name', '') || (user && user.name) || '' });
    const dailyIn = el('input', { className: 'input', type: 'number', min: '15', value: DB.getSetting('daily_focus_target_min', '180') });
    const weeklyIn = el('input', { className: 'input', type: 'number', min: '60', value: DB.getSetting('weekly_focus_target_min', '1260') });
    const pomoIn = el('input', { className: 'input', type: 'number', min: '5', max: '120', value: DB.getSetting('pomodoro_minutes', '25') });
    const autoSyncSel = UI.selectInput([{ value: 'true', label: 'Enabled' }, { value: 'false', label: 'Manual only' }], DB.getSetting('drive_auto_sync', 'true'));

    const themeBtns = [
      { id: 'dark', label: 'Dark' },
      { id: 'light', label: 'Light' },
    ].map((t) => el('button', {
      type: 'button',
      className: 'seg-btn' + (pref === t.id ? ' active' : ''),
      text: t.label,
      onClick: () => { Theme.setPreference(t.id); app.rerender(); },
    }));

    const accountCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'Your Account & Data Isolation' }),
          el('p', { className: 'card-subtitle', text: 'Every signed-in account has its own completely isolated local cache and Google Drive file.' }),
        ]),
        el('span', { className: 'badge ' + (Auth.isGoogleMode() ? 'badge-green' : 'badge-warn'), text: Auth.isGoogleMode() ? 'GOOGLE ACCOUNT' : 'LOCAL PREVIEW' }),
      ]),
      el('div', { className: 'checkin-row' }, [
        el('div', {}, [
          el('div', { style: 'font-weight:600;', text: (user && user.name) || '' }),
          el('div', { className: 'form-hint', text: `${(user && user.email) || ''} · Storage namespace: ${DB.keyFor(user && user.sub)}` }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-danger btn-sm',
          text: 'Sign Out',
          onClick: () => UI.confirmDialog('Sign Out', 'Sign out of this account? Your isolated data stays safely in your Google Drive (or this device if local).', 'Sign Out', () => {
            app.handleSignOut();
          }),
        }),
      ]),
    ]);

    const prefCard = el('div', { className: 'card stack' }, [
      el('h3', { className: 'card-title', text: 'Appearance & Preferences' }),
      el('div', { className: 'form-group' }, [
        el('span', { className: 'form-label', text: 'Theme' }),
        el('div', { className: 'segmented' }, themeBtns),
      ]),
      el('div', { className: 'form-grid' }, [
        UI.field('Display Name', nameIn),
        UI.field('Daily Focus Target (min)', dailyIn),
        UI.field('Weekly Focus Target (min)', weeklyIn),
        UI.field('Default Pomodoro (min)', pomoIn),
        UI.field('Google Drive Auto-Sync', autoSyncSel),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        style: 'align-self:flex-start;',
        text: 'Save Preferences',
        onClick: () => {
          DB.setSetting('display_name', nameIn.value.trim());
          DB.setSetting('daily_focus_target_min', dailyIn.value);
          DB.setSetting('weekly_focus_target_min', weeklyIn.value);
          DB.setSetting('pomodoro_minutes', pomoIn.value);
          DB.setSetting('drive_auto_sync', autoSyncSel.value);
          UI.toast('Settings saved.', 'success');
          app.rerender();
        },
      }),
    ]);

    const remEnabled = window.PATPRS.Reminders ? window.PATPRS.Reminders.isEnabled() : true;
    const remMin = window.PATPRS.Reminders ? window.PATPRS.Reminders.getIntervalMinutes() : 180;
    const remToggleSel = UI.selectInput([{ value: 'true', label: 'Enabled' }, { value: 'false', label: 'Disabled' }], remEnabled ? 'true' : 'false');
    const remPresetSel = UI.selectInput([
      { value: '30', label: 'Every 30 minutes' },
      { value: '60', label: 'Every 1 hour' },
      { value: '120', label: 'Every 2 hours' },
      { value: '180', label: 'Every 3 hours (Default)' },
      { value: '240', label: 'Every 4 hours' },
      { value: '360', label: 'Every 6 hours' },
    ], [30, 60, 120, 180, 240, 360].includes(remMin) ? String(remMin) : '180');
    const remCustomIn = el('input', { className: 'input', type: 'number', min: '15', max: '720', value: String(remMin) });
    remPresetSel.addEventListener('change', () => { remCustomIn.value = remPresetSel.value; });

    const reminderCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'Activity Check-In Notifications & Widget' }),
          el('p', { className: 'card-subtitle', text: 'Prompts you periodically to log your current activity (default every 3 hours). Tap the notification to jump straight to Quick Log.' }),
        ]),
        el('span', { className: 'badge ' + (remEnabled ? 'badge-green' : ''), text: remEnabled ? `EVERY ${window.PATPRS.Reminders ? window.PATPRS.Reminders.formatInterval(remMin).toUpperCase() : '3 HOURS'}` : 'OFF' }),
      ]),
      el('div', { className: 'form-grid' }, [
        UI.field('Check-In Reminders', remToggleSel),
        UI.field('Quick Interval', remPresetSel),
        UI.field('Custom Interval (minutes, 15–720)', remCustomIn, 'Example: 180 = 3 hours, 90 = 1.5 hours'),
      ]),
      el('div', { className: 'toolbar-group' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save Reminder Timer',
          onClick: () => {
            if (!window.PATPRS.Reminders) return;
            const res = window.PATPRS.Reminders.setConfig(remToggleSel.value === 'true', Number(remCustomIn.value));
            UI.toast(res.enabled ? `Reminder set: every ${window.PATPRS.Reminders.formatInterval(res.intervalMin)}.` : 'Reminders disabled.', 'success');
            app.rerender();
          },
        }),
        el('button', {
          type: 'button',
          className: 'btn',
          text: 'Send Test Notification',
          onClick: () => {
            if (window.PATPRS.Reminders) window.PATPRS.Reminders.sendTest();
          },
        }),
      ]),
      el('div', { className: 'callout info', text: 'Android Home-Screen Widget: Long-press your phone home screen → Widgets → PATPRS Quick Log to see Today’s focus, streak, open tasks & a one-tap "+ Log Current Activity" button.' }),
    ]);

    const logsCard = el('div', { className: 'card stack' }, [
      el('h3', { className: 'card-title', text: 'System Log (Redacted)' }),
      UI.dataTable([
        { label: 'Time', render: (l) => (l.timestamp || '').slice(0, 19).replace('T', ' ') },
        { label: 'Level', render: (l) => el('span', { className: 'badge ' + (l.level === 'ERROR' ? 'badge-danger' : l.level === 'WARN' ? 'badge-warn' : ''), text: l.level }) },
        { label: 'Module', key: 'module' },
        { label: 'Message', key: 'message' },
      ], D.listLogs(), 'No log entries yet.'),
    ]);

    function openDeleteAccountModal() {
      const isGoogle = Auth.isGoogleMode();
      const expectedEmail = String((user && user.email) || '').trim();
      const verifyPhrase = 'delete my account';
      const actCount = DB.list('activities').length;
      const taskCount = DB.list('tasks').length;
      const noteCount = DB.list('knowledge_notes').length;
      const projCount = DB.list('projects').length;
      const goalCount = DB.list('goals').length;

      const warnIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      warnIcon.setAttribute('viewBox', '0 0 24 24');
      warnIcon.setAttribute('width', '18');
      warnIcon.setAttribute('height', '18');
      warnIcon.setAttribute('fill', 'none');
      warnIcon.setAttribute('stroke', 'currentColor');
      warnIcon.setAttribute('stroke-width', '2');
      warnIcon.setAttribute('stroke-linecap', 'round');
      warnIcon.setAttribute('stroke-linejoin', 'round');
      const wp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      wp.setAttribute('d', 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01');
      warnIcon.appendChild(wp);

      const emailIn = isGoogle
        ? el('input', { className: 'input', type: 'email', autocomplete: 'off', placeholder: expectedEmail })
        : null;
      const phraseIn = el('input', { className: 'input', type: 'text', autocomplete: 'off', placeholder: verifyPhrase });
      const delDriveChk = el('input', { type: 'checkbox', checked: isGoogle });
      const statusBox = el('div');

      const confirmBtn = el('button', {
        type: 'button',
        className: 'btn btn-danger-full',
        disabled: true,
        text: 'Permanently delete this account',
      });

      function validate() {
        const emailOk = !isGoogle || emailIn.value.trim().toLowerCase() === expectedEmail.toLowerCase();
        const phraseOk = phraseIn.value.trim() === verifyPhrase;
        confirmBtn.disabled = !(emailOk && phraseOk);
      }
      if (emailIn) emailIn.addEventListener('input', validate);
      phraseIn.addEventListener('input', validate);

      let modal = null;
      confirmBtn.addEventListener('click', async () => {
        if (confirmBtn.disabled) return;
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Deleting account data...';
        UI.clear(statusBox);
        let driveNote = '';
        try {
          if (isGoogle && delDriveChk.checked) {
            try {
              if (!Auth.hasLiveToken()) await Auth.refreshGoogleToken(false);
              const dr = await DriveSync.deleteDriveData();
              if (dr && dr.deleted) driveNote = ' and Google Drive backup';
              else driveNote = ' (local data removed; Drive backup could not be reached)';
            } catch (err) {
              driveNote = ' (local data removed; Drive backup skipped: ' + err.message + ')';
            }
          }
          DB.deleteUserData(user && user.sub);
          modal.close();
          UI.toast('Account data permanently deleted' + driveNote + '.', 'info');
          app.handleSignOut();
        } catch (err) {
          statusBox.appendChild(el('div', { className: 'callout warn', text: err.message }));
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Permanently delete this account';
        }
      });

      modal = UI.openModal({
        title: 'Are you sure you want to do this?',
        body: el('div', { className: 'stack', style: 'gap:14px;' }, [
          el('div', { className: 'delete-modal-alert' }, [warnIcon, 'This is extremely important.']),
          el('p', { className: 'delete-modal-copy' }, [
            'We will ',
            el('strong', { text: 'immediately delete all of your PATPRS data' }),
            ` (${actCount} activities, ${taskCount} tasks, ${noteCount} notes, ${projCount} projects, ${goalCount} goals) along with your timer state and local keys on this device.`,
          ]),
          isGoogle
            ? el('p', { className: 'delete-modal-copy', text: 'Your Google account, Gmail messages, and Google Calendar events will NOT be deleted.' })
            : null,
          isGoogle
            ? el('label', { style: 'display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;' }, [
              delDriveChk,
              `Also delete PATPRS Data/${DriveSync.FILE_NAME} from my Google Drive`,
            ])
            : null,
          isGoogle ? UI.field('Your email:', emailIn) : null,
          el('div', { className: 'form-group' }, [
            el('span', { className: 'form-label' }, [
              'To verify, type ',
              el('em', { text: verifyPhrase, style: 'font-weight:700;' }),
              ' exactly as it appears:',
            ]),
            phraseIn,
          ]),
          statusBox,
          confirmBtn,
        ]),
      });
      setTimeout(() => (emailIn || phraseIn).focus(), 40);
    }

    const deleteAccountCard = el('div', { className: 'card danger-zone-card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title danger-zone-title', text: 'Delete account' }),
          el('p', { className: 'card-subtitle', text: 'Once you delete your PATPRS account data, there is no going back. Please be certain.' }),
        ]),
        el('span', { className: 'badge badge-danger', text: 'DANGER ZONE' }),
      ]),
      el('div', {}, [
        el('button', {
          type: 'button',
          className: 'btn btn-danger',
          text: 'Delete your account',
          onClick: openDeleteAccountModal,
        }),
      ]),
    ]);

    const brandFooter = el('div', {
      className: 'form-hint',
      style: 'text-align:center;font-family:var(--font-mono);font-size:11px;opacity:0.75;padding:6px 0;',
      text: `PATPRS v${C.APP_VERSION} · © 2026 HackerG`,
    });

    root.appendChild(el('div', { className: 'stack' }, [accountCard, prefCard, reminderCard, logsCard, deleteAccountCard, brandFooter]));
  }

  window.PATPRS.Views.integrations = renderIntegrations;
  window.PATPRS.Views.data = renderData;
  window.PATPRS.Views.categories = renderCategories;
  window.PATPRS.Views.search = renderSearch;
  window.PATPRS.Views.settings = renderSettings;
})();
