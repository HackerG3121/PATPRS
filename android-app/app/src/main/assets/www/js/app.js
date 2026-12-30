/**
 * PATPRS v3 — Application Shell, Auth Gate, Router, Sync Pill & Command Palette
 */
(function () {
  const C = window.PATPRS.CONSTANTS;
  const Auth = window.PATPRS.Auth;
  const DB = window.PATPRS.DB;
  const DriveSync = window.PATPRS.DriveSync;
  const Theme = window.PATPRS.Theme;
  const UI = window.PATPRS.UI;
  const Charts = window.PATPRS.Charts;
  const el = UI.el;

  let currentRoute = 'dashboard';
  let currentParams = {};
  let sidebarCollapsed = false;
  let mobileMenuOpen = false;
  let miniTimerIv = null;
  let desktopAutoIv = null;

  function startDesktopAutoSync() {
    if (desktopAutoIv) { clearInterval(desktopAutoIv); desktopAutoIv = null; }
    desktopAutoIv = setInterval(async () => {
      if (!Auth.isSignedIn()) return;
      if (DB.getSetting('desktop_auto_sync', 'false') !== 'true') return;
      try {
        const resp = await fetch('/api/desktop-sessions', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = await resp.json();
        if (data && Array.isArray(data.sessions) && data.sessions.length) {
          const res = window.PATPRS.Domain.importDesktopSessions(data);
          if (res.imported > 0 && currentRoute === 'desktop') renderRoute();
        }
      } catch (_) {}
    }, 30000);
  }

  const ROUTE_TITLES = {};
  C.NAV_SECTIONS.forEach((sec) => {
    sec.items.forEach((item) => { ROUTE_TITLES[item.id] = item.label; });
  });

  function googleLogoSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    const paths = [
      { d: 'M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3.1-4.3 3.1-7.6z', fill: '#4285F4' },
      { d: 'M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.7A10 10 0 0 0 12 22z', fill: '#34A853' },
      { d: 'M6.2 13.7a6 6 0 0 1 0-3.4V7.6H2.9a10 10 0 0 0 0 8.8l3.3-2.7z', fill: '#FBBC05' },
      { d: 'M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 2.9 7.6l3.3 2.7C7 7.8 9.3 6 12 6z', fill: '#EA4335' },
    ];
    paths.forEach((p) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', p.d);
      path.setAttribute('fill', p.fill);
      svg.appendChild(path);
    });
    return svg;
  }

  function brandLogoSvg(size) {
    const px = size || 32;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 108 108');
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(px));
    svg.setAttribute('aria-hidden', 'true');

    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('x', '4');
    bg.setAttribute('y', '4');
    bg.setAttribute('width', '100');
    bg.setAttribute('height', '100');
    bg.setAttribute('rx', '26');
    bg.setAttribute('fill', '#0f172a');
    bg.setAttribute('stroke', '#06b6d4');
    bg.setAttribute('stroke-width', '4');
    svg.appendChild(bg);

    const shield = document.createElementNS(ns, 'path');
    shield.setAttribute('d', 'M54 20 L82 34 L82 58 C82 73 70 84 54 90 C38 84 26 73 26 58 L26 34 Z');
    shield.setAttribute('fill', '#0b2229');
    shield.setAttribute('stroke', '#10b981');
    shield.setAttribute('stroke-width', '4.5');
    shield.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(shield);

    const pulse = document.createElementNS(ns, 'path');
    pulse.setAttribute('d', 'M32 58 L44 58 L50 41 L59 71 L65 52 L76 52');
    pulse.setAttribute('fill', 'none');
    pulse.setAttribute('stroke', '#22d3ee');
    pulse.setAttribute('stroke-width', '5.5');
    pulse.setAttribute('stroke-linecap', 'round');
    pulse.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(pulse);

    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', '76');
    dot.setAttribute('cy', '52');
    dot.setAttribute('r', '3.8');
    dot.setAttribute('fill', '#34d399');
    svg.appendChild(dot);

    return svg;
  }

  function makeThemeSegmented(onSwitch) {
    const cur = Theme.getPreference();
    const btnDark = el('button', {
      type: 'button',
      className: 'seg-btn' + (cur === 'dark' ? ' active' : ''),
      onClick: () => { Theme.setPreference('dark'); if (onSwitch) onSwitch('dark'); },
    }, [UI.icon('moon', 14), 'Dark']);
    const btnLight = el('button', {
      type: 'button',
      className: 'seg-btn' + (cur === 'light' ? ' active' : ''),
      onClick: () => { Theme.setPreference('light'); if (onSwitch) onSwitch('light'); },
    }, [UI.icon('sun', 14), 'Light']);
    return el('div', { className: 'segmented', role: 'group', 'aria-label': 'Theme' }, [btnDark, btnLight]);
  }

  function renderAuthScreen(root) {
    UI.clear(root);
    const statusBox = el('div');

    const googleBtn = el('button', {
      type: 'button',
      className: 'google-btn',
      onClick: async () => {
        googleBtn.disabled = true;
        UI.clear(statusBox);
        try {
          const user = await Auth.signInWithGoogle({ prompt: 'select_account' });
          bootWorkspace(user, true);
        } catch (err) {
          statusBox.appendChild(el('div', { className: 'callout warn', text: err.message }));
        } finally {
          googleBtn.disabled = false;
        }
      },
    }, [googleLogoSvg(), 'Sign in with Google']);

    const offlineBtn = el('button', {
      type: 'button',
      className: 'btn',
      style: 'width:100%;min-height:46px;font-weight:600;',
      onClick: () => {
        const user = Auth.signInLocalPreview('Local User', 'local@device');
        bootWorkspace(user, false);
      },
    }, [UI.icon('database', 16), 'Local Database']);

    const themeWrap = el('div', { style: 'display:flex;justify-content:center;' }, makeThemeSegmented(() => renderAuthScreen(root)));

    const card = el('div', { className: 'auth-card' }, [
      el('div', { className: 'auth-brand-glyph', style: 'background:transparent;border:none;padding:0;width:68px;height:68px;' }, brandLogoSvg(68)),
      el('div', {}, [
        el('h1', { style: 'margin:0 0 6px;font-size:24px;font-family:var(--font-mono);', text: 'PATPRS' }),
        el('p', { className: 'card-subtitle', text: 'Choose Local Database (this device only) or Sign in with Google to sync across phone and laptop.' }),
      ]),
      googleBtn,
      offlineBtn,
      statusBox,
      themeWrap,
      el('div', { className: 'form-hint', text: 'You stay signed in on this device until you explicitly sign out in Settings.' }),
      el('div', { className: 'form-hint', style: 'display:flex;justify-content:center;gap:12px;' }, [
        el('a', { href: 'privacy.html', style: 'color:var(--accent-cyan);text-decoration:none;', text: 'Privacy Policy' }),
        el('span', { text: '·' }),
        el('a', { href: 'terms.html', style: 'color:var(--accent-cyan);text-decoration:none;', text: 'Terms of Service' }),
      ]),
    ]);

    root.appendChild(el('div', { className: 'auth-screen' }, card));
  }

  function openCommandPalette() {
    const input = el('input', { className: 'input', type: 'search', placeholder: 'Jump to page or search everything...' });
    const list = el('div', { className: 'item-list', style: 'margin-top:10px;max-height:50vh;overflow-y:auto;' });
    let modal = null;

    function draw() {
      const q = input.value.trim().toLowerCase();
      UI.clear(list);
      const navHits = [];
      C.NAV_SECTIONS.forEach((sec) => {
        sec.items.forEach((it) => {
          if (!q || it.label.toLowerCase().includes(q) || it.id.includes(q)) {
            navHits.push(it);
          }
        });
      });
      navHits.slice(0, 8).forEach((it) => {
        list.appendChild(el('button', {
          type: 'button',
          className: 'search-result-item',
          onClick: () => { modal.close(); appApi.navigate(it.id); },
        }, [el('span', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [UI.icon(it.icon, 15), it.label]), el('span', { className: 'badge', text: 'Go' })]));
      });
      if (q) {
        window.PATPRS.Domain.globalSearch(q).slice(0, 12).forEach((r) => {
          list.appendChild(el('button', {
            type: 'button',
            className: 'search-result-item',
            onClick: () => { modal.close(); appApi.navigate(r.route); },
          }, [el('div', {}, [el('div', { text: r.title, style: 'font-weight:600;' }), el('div', { className: 'form-hint', text: r.subtitle })]), el('span', { className: 'badge badge-cyan', text: r.module })]));
        });
      }
    }

    input.addEventListener('input', draw);
    modal = UI.openModal({ title: 'Quick Jump (Ctrl+K)', body: el('div', {}, [input, list]) });
    draw();
    setTimeout(() => input.focus(), 40);
  }

  let syncPillNode = null;
  let miniTimerNode = null;
  let pageTitleNode = null;
  let contentNode = null;
  let sidebarNode = null;
  let mainWrapNode = null;
  let backdropNode = null;

  function updateSyncPill(st) {
    if (!syncPillNode) return;
    const s = st || DriveSync.getState();
    syncPillNode.className = 'sync-pill ' + (s.status === 'synced' ? 'synced' : s.status === 'syncing' ? 'syncing' : s.status === 'error' ? 'error' : '');
    UI.clear(syncPillNode);
    const labelMap = { synced: 'Synced', syncing: 'Syncing...', offline: 'Offline', error: 'Reconnect', local: 'Local', idle: 'Drive Ready' };
    syncPillNode.title = s.lastError || (s.lastSyncedAt ? 'Last synced ' + s.lastSyncedAt : 'Click to sync with Google Drive');
    UI.append(syncPillNode, [UI.icon(s.status === 'syncing' ? 'refresh' : 'cloud', 14), el('span', { className: 'sync-label', text: labelMap[s.status] || 'Sync' })]);
  }

  function updateMiniTimer() {
    if (!miniTimerNode) return;
    const t = DB.getActiveTimer();
    if (!t || (!t.running && !(t.elapsedSec > 0))) {
      miniTimerNode.style.display = 'none';
      return;
    }
    const sec = t.running && t.lastTickAt ? (t.elapsedSec || 0) + (Date.now() - t.lastTickAt) / 1000 : (t.elapsedSec || 0);
    const m = Math.floor(sec / 60);
    const r = Math.floor(sec % 60);
    miniTimerNode.style.display = 'inline-flex';
    miniTimerNode.className = 'mini-timer-pill' + (t.running ? '' : ' paused');
    UI.clear(miniTimerNode);
    UI.append(miniTimerNode, [el('span', { className: 'pulse-dot' }), `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`]);
  }

  function renderNavButtons() {
    const btns = [];
    document.querySelectorAll('[data-route]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-route') === currentRoute);
    });
    return btns;
  }

  function navigate(route, params) {
    currentRoute = window.PATPRS.Views[route] ? route : 'dashboard';
    currentParams = params || {};
    mobileMenuOpen = false;
    if (sidebarNode) sidebarNode.classList.remove('mobile-open');
    if (backdropNode) backdropNode.classList.remove('open');
    renderRoute();
  }

  function renderRoute() {
    if (!contentNode) return;
    Charts.destroyAll();
    UI.clear(contentNode);
    if (pageTitleNode) pageTitleNode.textContent = ROUTE_TITLES[currentRoute] || 'PATPRS';
    renderNavButtons();
    const viewFn = window.PATPRS.Views[currentRoute] || window.PATPRS.Views.dashboard;
    try {
      viewFn(contentNode, appApi, currentParams);
    } catch (err) {
      DB.log('ERROR', currentRoute, 'render', err.message);
      contentNode.appendChild(el('div', { className: 'callout warn', text: 'Failed to render view: ' + err.message }));
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleSignOut() {
    if (miniTimerIv) { clearInterval(miniTimerIv); miniTimerIv = null; }
    if (desktopAutoIv) { clearInterval(desktopAutoIv); desktopAutoIv = null; }
    Charts.destroyAll();
    DB.unload();
    Auth.signOut();
    DriveSync.resetPointers();
    renderAuthScreen(document.getElementById('app-root'));
  }

  const appApi = {
    navigate,
    rerender: renderRoute,
    updateMiniTimer,
    handleSignOut,
  };

  function renderAppShell(root) {
    UI.clear(root);
    const user = Auth.getUser();
    const initials = ((user && user.name) || 'U').slice(0, 2).toUpperCase();

    const navEl = el('nav', { className: 'sidebar-nav' });
    C.NAV_SECTIONS.forEach((sec) => {
      navEl.appendChild(el('div', { className: 'nav-section-title', text: sec.title }));
      sec.items.forEach((it) => {
        navEl.appendChild(el('button', {
          type: 'button',
          className: 'nav-item' + (it.id === currentRoute ? ' active' : ''),
          'data-route': it.id,
          onClick: () => navigate(it.id),
        }, [el('span', { className: 'nav-icon' }, UI.icon(it.icon, 17)), el('span', { className: 'nav-label', text: it.label })]));
      });
    });

    const avatar = el('div', { className: 'user-avatar' },
      user && user.picture && window.PATPRS.Security.isSafeHttpUrl(user.picture)
        ? el('img', { src: user.picture, alt: initials })
        : initials
    );

    sidebarNode = el('aside', { className: 'sidebar' + (sidebarCollapsed ? ' collapsed' : '') }, [
      el('div', { className: 'sidebar-brand' }, [
        el('div', { className: 'brand-mark' }, [
          el('div', { className: 'brand-glyph', style: 'background:transparent;border:none;padding:0;', onClick: () => { sidebarCollapsed = !sidebarCollapsed; sidebarNode.classList.toggle('collapsed', sidebarCollapsed); mainWrapNode.classList.toggle('expanded', sidebarCollapsed); } }, brandLogoSvg(32)),
          el('div', { className: 'brand-text' }, [
            el('div', { className: 'brand-title', text: 'PATPRS' }),
            el('div', { className: 'brand-sub', text: 'personal workspace' }),
          ]),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm sidebar-toggle-desktop',
          title: 'Collapse sidebar',
          onClick: () => { sidebarCollapsed = !sidebarCollapsed; sidebarNode.classList.toggle('collapsed', sidebarCollapsed); mainWrapNode.classList.toggle('expanded', sidebarCollapsed); },
        }, UI.icon('menu', 16)),
      ]),
      navEl,
      el('div', { className: 'sidebar-footer' }, [
        avatar,
        el('div', { className: 'user-chip-text' }, [
          el('div', { className: 'user-chip-name', text: (user && user.name) || 'User' }),
          el('div', { className: 'user-chip-email', text: (user && user.email) || '' }),
        ]),
        el('button', { type: 'button', className: 'btn btn-ghost btn-sm', title: 'Settings', onClick: () => navigate('settings') }, UI.icon('settings', 15)),
      ]),
    ]);

    backdropNode = el('div', {
      className: 'sidebar-backdrop',
      onClick: () => { mobileMenuOpen = false; sidebarNode.classList.remove('mobile-open'); backdropNode.classList.remove('open'); },
    });

    pageTitleNode = el('h1', { className: 'page-title', text: 'Overview' });
    syncPillNode = el('button', {
      type: 'button',
      className: 'sync-pill',
      onClick: async () => {
        if (!Auth.isGoogleMode()) { navigate('settings'); return; }
        try {
          if (!Auth.hasLiveToken()) await Auth.refreshGoogleToken(false);
          const res = await DB.syncNow();
          if (res && !res.skipped) {
            UI.toast('Synced with your Google Drive!', 'success');
            renderRoute();
          }
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      },
    });
    miniTimerNode = el('button', { type: 'button', className: 'mini-timer-pill', style: 'display:none;', onClick: () => navigate('timer') });

    const themeBtn = el('button', {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      title: 'Switch theme (Dark / Light)',
      onClick: () => {
        const active = Theme.cycle();
        UI.clear(themeBtn);
        themeBtn.appendChild(UI.icon(active === 'light' ? 'sun' : 'moon', 16));
        UI.toast(`Theme: ${active === 'light' ? 'Light' : 'Dark'}`, 'info');
      },
    }, UI.icon(Theme.getPreference() === 'light' ? 'sun' : 'moon', 16));

    const topbar = el('header', { className: 'topbar' }, [
      el('div', { className: 'topbar-left' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm mobile-menu-btn',
          'aria-label': 'Menu',
          onClick: () => { mobileMenuOpen = !mobileMenuOpen; sidebarNode.classList.toggle('mobile-open', mobileMenuOpen); backdropNode.classList.toggle('open', mobileMenuOpen); },
        }, UI.icon('menu', 18)),
        pageTitleNode,
      ]),
      el('div', { className: 'topbar-right' }, [
        miniTimerNode,
        syncPillNode,
        el('button', { type: 'button', className: 'btn btn-ghost btn-sm', title: 'Quick Search (Ctrl+K)', onClick: openCommandPalette }, UI.icon('search', 16)),
        themeBtn,
      ]),
    ]);

    contentNode = el('main', { className: 'content' });
    mainWrapNode = el('div', { className: 'main-wrap' + (sidebarCollapsed ? ' expanded' : '') }, [topbar, contentNode]);

    const desktopFab = el('button', {
      type: 'button',
      className: 'desktop-fab',
      onClick: () => window.PATPRS.Views.openActivityModal(null, () => { if (currentRoute === 'dashboard' || currentRoute === 'activities') renderRoute(); }),
    }, [UI.icon('plus', 16), 'Log Activity']);

    const mobileNav = el('nav', { className: 'mobile-bottom-nav', 'aria-label': 'Primary' }, [
      el('button', { type: 'button', className: 'bnav-item', 'data-route': 'dashboard', onClick: () => navigate('dashboard') }, [UI.icon('home', 18), 'Home']),
      el('button', { type: 'button', className: 'bnav-item', 'data-route': 'tasks', onClick: () => navigate('tasks') }, [UI.icon('check', 18), 'Tasks']),
      el('button', { type: 'button', className: 'bnav-fab', 'aria-label': 'Quick log activity', onClick: () => window.PATPRS.Views.openActivityModal(null, () => renderRoute()) }, UI.icon('plus', 22)),
      el('button', { type: 'button', className: 'bnav-item', 'data-route': 'timer', onClick: () => navigate('timer') }, [UI.icon('clock', 18), 'Timer']),
      el('button', { type: 'button', className: 'bnav-item', 'data-route': 'knowledge', onClick: () => navigate('knowledge') }, [UI.icon('file', 18), 'Notes']),
    ]);

    root.appendChild(el('div', { className: 'app-shell' }, [sidebarNode, backdropNode, mainWrapNode, desktopFab, mobileNav]));
    updateSyncPill();
    updateMiniTimer();
    if (miniTimerIv) clearInterval(miniTimerIv);
    miniTimerIv = setInterval(updateMiniTimer, 1000);
    renderRoute();
  }

  function bootWorkspace(user, tryDrivePull) {
    DB.loadForUser(user);
    DriveSync.resetPointers();
    renderAppShell(document.getElementById('app-root'));
    startDesktopAutoSync();
    if (window.PATPRS.Reminders) window.PATPRS.Reminders.init();
    window.__patprsOpenQuickLog = () => {
      if (window.PATPRS.Views && window.PATPRS.Views.openActivityModal) {
        window.PATPRS.Views.openActivityModal(null, () => renderRoute());
      }
    };
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.consumeLaunchAction === 'function') {
      try {
        if (window.PATPRS_NATIVE.consumeLaunchAction() === 'quick_log') {
          setTimeout(() => window.__patprsOpenQuickLog(), 250);
        }
      } catch (_) {}
    }
    if (tryDrivePull && Auth.isGoogleMode()) {
      if (Auth.hasLiveToken()) {
        DB.syncNow().then((res) => {
          if (res && !res.skipped) renderRoute();
        }).catch(() => {});
      } else if (syncPillNode) {
        syncPillNode.className = 'sync-pill error';
        syncPillNode.title = 'Tap to refresh Google Drive sync without losing any local data.';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    Theme.init();
    Theme.onChange(() => {
      if (Auth.isSignedIn() && (currentRoute === 'dashboard' || currentRoute === 'analytics')) renderRoute();
    });
    DriveSync.onStatus(updateSyncPill);

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (Auth.isSignedIn()) { e.preventDefault(); openCommandPalette(); }
      }
    });

    const root = document.getElementById('app-root');
    if (Auth.isSignedIn()) {
      bootWorkspace(Auth.getUser(), Auth.hasLiveToken());
    } else {
      renderAuthScreen(root);
    }
  });
})();
