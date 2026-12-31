/* © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS */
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

    const ghBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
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
          el('p', { className: 'card-subtitle', text: 'On-demand import of public Push & PR events into Activities.' }),
        ]),
        el('span', { className: 'badge ' + (gh.last_status === 'OK' ? 'badge-green' : ''), text: gh.last_status || 'READY' }),
      ]),
      el('div', { className: 'form-grid' }, [
        UI.field('GitHub Username', ghUserIn),
        UI.field('Optional Read-Only Token', ghPatIn, DB.getLocalSecret('github_pat') ? 'A token is saved locally on this device (excluded from Drive backups).' : 'Only needed to avoid public API rate limits.'),
      ]),
      gh.last_summary ? el('div', { className: 'form-hint', text: `Last run: ${gh.last_summary}` }) : null,
      el('div', { className: 'toolbar-group' }, [
        ghBtn,
        DB.getLocalSecret('github_pat') ? el('button', { type: 'button', className: 'btn btn-danger btn-sm', text: 'Clear Saved Token', onClick: () => { DB.setLocalSecret('github_pat', ''); UI.toast('Local GitHub token cleared.', 'info'); app.rerender(); } }) : null,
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

    const brandFooter = el('div', {
      className: 'form-hint',
      style: 'text-align:center;font-family:var(--font-mono);font-size:11px;opacity:0.75;padding:6px 0;',
      text: `PATPRS v${C.APP_VERSION} · © 2026 HackerG`,
    });

    root.appendChild(el('div', { className: 'stack' }, [accountCard, prefCard, reminderCard, logsCard, brandFooter]));
  }

  window.PATPRS.Views.integrations = renderIntegrations;
  window.PATPRS.Views.data = renderData;
  window.PATPRS.Views.categories = renderCategories;
  window.PATPRS.Views.search = renderSearch;
  window.PATPRS.Views.settings = renderSettings;
})();
