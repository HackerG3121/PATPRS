/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Theme Engine (Dark / Light ONLY)
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Theme = (function () {
  const STORAGE_KEY = 'patprs_v3_theme';
  const MODES = ['dark', 'light'];
  const listeners = new Set();

  function getPreference() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return MODES.includes(v) ? v : 'dark';
    } catch (_) {
      return 'dark';
    }
  }

  function resolveTheme(pref) {
    const p = pref || getPreference();
    return p === 'light' ? 'light' : 'dark';
  }

  function applyTheme(pref) {
    const active = resolveTheme(pref);
    document.documentElement.setAttribute('data-theme', active);
    document.documentElement.setAttribute('data-theme-pref', active);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', active === 'light' ? '#f8fafc' : '#090d14');
    }
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.setSystemBarTheme === 'function') {
      try { window.PATPRS_NATIVE.setSystemBarTheme(active === 'light'); } catch (_) {}
    }
    listeners.forEach((fn) => {
      try { fn(active, active); } catch (_) {}
    });
    return active;
  }

  function setPreference(pref) {
    const next = pref === 'light' ? 'light' : 'dark';
    try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
    return applyTheme(next);
  }

  function cycle() {
    return setPreference(getPreference() === 'dark' ? 'light' : 'dark');
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function init() {
    applyTheme(getPreference());
  }

  return { init, getPreference, resolveTheme, setPreference, cycle, onChange, MODES };
})();
