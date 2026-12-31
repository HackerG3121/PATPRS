/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Per-User Namespaced Local Database (`patprs_u_<googleSub>_db`)
 *
 * Strictly isolates every user's data on disk AND in memory.
 * Automatically queues a debounced sync to the signed-in user's Google Drive
 * whenever records change (when signed in with Google and auto-sync is enabled).
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.DB = (function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;

  let activeSub = null;
  let store = null;
  let syncTimer = null;
  let onChangeListeners = new Set();

  function keyFor(sub) {
    return 'patprs_u_' + S.safeStorageKeyPart(sub) + '_db';
  }

  function timerKeyFor(sub) {
    return 'patprs_u_' + S.safeStorageKeyPart(sub) + '_timer';
  }

  function secretKeyFor(sub, name) {
    return 'patprs_u_' + S.safeStorageKeyPart(sub) + '_sec_' + S.safeStorageKeyPart(name);
  }

  function emptyStore(user) {
    const now = S.nowIstIso();
    const tables = {};
    Object.keys(C.TABLES).forEach((t) => { tables[t] = []; });

    tables.categories = C.DEFAULT_CATEGORIES.map((cat) => ({
      ...cat,
      created_at: now,
      updated_at: now,
      archived: false,
    }));

    tables.settings = C.DEFAULT_SETTINGS.map((st) => ({
      ...st,
      value: st.key === 'display_name' ? ((user && user.name) || '') : st.value,
      updated_at: now,
    }));

    return {
      schema_version: C.APP_VERSION,
      owner_sub: (user && user.sub) || '',
      created_at: now,
      updated_at: now,
      tables,
    };
  }

  function ensureSchema(loaded, user) {
    const base = loaded && typeof loaded === 'object' ? loaded : emptyStore(user);
    if (!base.tables || typeof base.tables !== 'object') base.tables = {};
    const now = S.nowIstIso();

    Object.keys(C.TABLES).forEach((t) => {
      if (!Array.isArray(base.tables[t])) base.tables[t] = [];
    });

    if (base.tables.categories.length === 0) {
      base.tables.categories = C.DEFAULT_CATEGORIES.map((cat) => ({
        ...cat,
        created_at: now,
        updated_at: now,
        archived: false,
      }));
    }

    const existingSettings = new Set(base.tables.settings.map((r) => r.key));
    C.DEFAULT_SETTINGS.forEach((st) => {
      if (!existingSettings.has(st.key)) {
        base.tables.settings.push({
          ...st,
          value: st.key === 'display_name' ? ((user && user.name) || '') : st.value,
          updated_at: now,
        });
      }
    });

    if (!existingSettings.has('first_login_year')) {
      const curYear = Number(now.slice(0, 4)) || 2026;
      const toIstYear = (raw) => {
        if (!raw) return curYear;
        const dt = new Date(raw);
        if (!isNaN(dt.getTime()) && S.istParts) return Number(S.istParts(dt).year) || curYear;
        return Number(String(raw).slice(0, 4)) || curYear;
      };
      const createdYear = toIstYear(base.created_at);
      const signedYear = toIstYear(user && user.signedInAt);
      const startYear = Math.min(
        createdYear >= 2000 && createdYear <= curYear ? createdYear : curYear,
        signedYear >= 2000 && signedYear <= curYear ? signedYear : curYear
      );
      base.tables.settings.push({
        key: 'first_login_year',
        value: String(startYear),
        updated_at: now,
      });
    }

    base.owner_sub = (user && user.sub) || base.owner_sub || '';
    base.schema_version = C.APP_VERSION;
    return base;
  }

  function loadForUser(user) {
    if (!user || !user.sub) {
      activeSub = null;
      store = null;
      return null;
    }
    activeSub = user.sub;
    let parsed = null;
    try {
      const raw = localStorage.getItem(keyFor(activeSub));
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {
      parsed = null;
    }
    store = ensureSchema(parsed, user);
    persist(false);
    return store;
  }

  function unload() {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    activeSub = null;
    store = null;
  }

  function requireStore() {
    if (!store || !activeSub) throw new Error('Please sign in first.');
    return store;
  }

  function persist(queueSync) {
    if (!store || !activeSub) return;
    store.updated_at = S.nowIstIso();
    try {
      localStorage.setItem(keyFor(activeSub), JSON.stringify(store));
    } catch (err) {
      console.error('Local storage write failed:', err);
    }
    onChangeListeners.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    if (queueSync !== false) scheduleDriveSync();
  }

  function scheduleDriveSync() {
    if (!window.PATPRS.Auth || !window.PATPRS.Auth.isGoogleMode()) return;
    if (getSetting('drive_auto_sync', 'true') === 'false') return;
    if (!window.PATPRS.Auth.hasLiveToken()) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncNow().catch(() => {});
    }, 1800);
  }

  async function syncNow() {
    const s = requireStore();
    if (!window.PATPRS.DriveSync) return { skipped: true };
    const result = await window.PATPRS.DriveSync.syncWithDrive(s);
    if (result && !result.skipped && result.merged) {
      // Preserve local-only secret settings (never uploaded to Drive)
      const localSecrets = s.tables.settings.filter((r) => C.SECRET_SETTING_KEYS.includes(r.key));
      store = ensureSchema(result.merged, window.PATPRS.Auth.getUser());
      localSecrets.forEach((sec) => {
        const idx = store.tables.settings.findIndex((r) => r.key === sec.key);
        if (idx >= 0) store.tables.settings[idx] = sec;
        else store.tables.settings.push(sec);
      });
      persist(false);
    }
    return result;
  }

  function list(table, opts) {
    const s = requireStore();
    if (!C.TABLES[table]) throw new Error('Unknown table: ' + table);
    const includeArchived = opts && opts.includeArchived;
    const rows = s.tables[table] || [];
    return rows
      .filter((r) => includeArchived || r.archived !== true)
      .map((r) => ({ ...r }));
  }

  function getById(table, id) {
    const s = requireStore();
    const def = C.TABLES[table];
    if (!def) throw new Error('Unknown table: ' + table);
    const found = (s.tables[table] || []).find((r) => String(r[def.pk]) === String(id));
    return found ? { ...found } : null;
  }

  function insert(table, data) {
    const s = requireStore();
    const def = C.TABLES[table];
    if (!def) throw new Error('Unknown table: ' + table);
    const now = S.nowIstIso();
    const record = {};
    def.columns.forEach((col) => {
      if (data && data[col] !== undefined) record[col] = data[col];
    });
    if (!record[def.pk]) record[def.pk] = S.makeId(def.prefix);
    if (def.columns.includes('created_at') && !record.created_at) record.created_at = now;
    if (def.columns.includes('updated_at')) record.updated_at = now;
    if (def.columns.includes('archived') && record.archived === undefined) record.archived = false;
    s.tables[table].push(record);
    persist(table !== 'system_logs');
    return { ...record };
  }

  function update(table, id, patch) {
    const s = requireStore();
    const def = C.TABLES[table];
    if (!def) throw new Error('Unknown table: ' + table);
    const rows = s.tables[table];
    const idx = rows.findIndex((r) => String(r[def.pk]) === String(id));
    if (idx === -1) throw new Error(`Record not found in ${table}: ${id}`);
    const now = S.nowIstIso();
    const updated = { ...rows[idx] };
    def.columns.forEach((col) => {
      if (col === def.pk) return;
      if (patch && patch[col] !== undefined) updated[col] = patch[col];
    });
    if (def.columns.includes('updated_at')) updated.updated_at = now;
    rows[idx] = updated;
    persist(table !== 'system_logs');
    return { ...updated };
  }

  function upsert(table, data) {
    const def = C.TABLES[table];
    const pkVal = data && data[def.pk];
    if (pkVal && getById(table, pkVal)) return update(table, pkVal, data);
    return insert(table, data);
  }

  function archive(table, id) {
    const def = C.TABLES[table];
    if (!def.columns.includes('archived')) return hardDelete(table, id);
    return update(table, id, { archived: true });
  }

  function hardDelete(table, id) {
    const s = requireStore();
    const def = C.TABLES[table];
    const before = s.tables[table].length;
    s.tables[table] = s.tables[table].filter((r) => String(r[def.pk]) !== String(id));
    persist(table !== 'system_logs');
    return s.tables[table].length !== before;
  }

  function getSetting(key, fallback) {
    const row = getById('settings', key);
    return row && row.value !== undefined && row.value !== '' ? row.value : fallback;
  }

  function setSetting(key, value, type, group, description) {
    const existing = getById('settings', key);
    if (existing) {
      return update('settings', key, { value: String(value) });
    }
    return insert('settings', {
      key,
      value: String(value),
      type: type || 'string',
      group: group || 'general',
      description: description || '',
    });
  }

  // Per-user device-local secret (never included in Drive backup JSON)
  function getLocalSecret(name) {
    if (!activeSub) return '';
    try { return localStorage.getItem(secretKeyFor(activeSub, name)) || ''; } catch (_) { return ''; }
  }

  function setLocalSecret(name, val) {
    if (!activeSub) return;
    try {
      const clean = String(val || '').trim();
      if (clean) localStorage.setItem(secretKeyFor(activeSub, name), clean);
      else localStorage.removeItem(secretKeyFor(activeSub, name));
    } catch (_) {}
  }

  function getActiveTimer() {
    if (!activeSub) return null;
    try {
      const raw = localStorage.getItem(timerKeyFor(activeSub));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setActiveTimer(timerState) {
    if (!activeSub) return;
    try {
      if (timerState) localStorage.setItem(timerKeyFor(activeSub), JSON.stringify(timerState));
      else localStorage.removeItem(timerKeyFor(activeSub));
    } catch (_) {}
  }

  function log(level, module, action, message, meta) {
    if (!store || !activeSub) return;
    try {
      insert('system_logs', {
        timestamp: S.nowIstIso(),
        level: String(level || 'INFO').toUpperCase(),
        module: String(module || 'app'),
        action: String(action || ''),
        message: S.redactText(message || ''),
        meta_json: meta ? JSON.stringify(S.redactObject(meta)) : '',
      });
      if (store.tables.system_logs.length > 250) {
        store.tables.system_logs = store.tables.system_logs.slice(-200);
        persist(false);
      }
    } catch (_) {}
  }

  function exportSnapshot(opts) {
    const s = requireStore();
    const excludeBackups = opts && opts.excludeBackups;
    const out = {
      schema_version: C.APP_VERSION,
      owner_sub: s.owner_sub,
      exported_at: S.nowIstIso(),
      tables: {},
    };
    Object.keys(C.TABLES).forEach((tbl) => {
      if (excludeBackups && tbl === 'backups') {
        out.tables[tbl] = [];
      } else if (tbl === 'settings') {
        out.tables[tbl] = s.tables[tbl].filter((r) => !C.SECRET_SETTING_KEYS.includes(r.key));
      } else {
        out.tables[tbl] = s.tables[tbl].map((r) => ({ ...r }));
      }
    });
    return out;
  }

  function replaceAllTables(snapshot) {
    const s = requireStore();
    const incoming = (snapshot && snapshot.tables) || {};
    Object.keys(C.TABLES).forEach((tbl) => {
      if (tbl === 'backups') return;
      if (Array.isArray(incoming[tbl])) {
        s.tables[tbl] = incoming[tbl].map((r) => ({ ...r }));
      }
    });
    ensureSchema(s, window.PATPRS.Auth.getUser());
    persist(true);
  }

  function recordCount() {
    if (!store) return 0;
    let total = 0;
    Object.keys(C.TABLES).forEach((t) => {
      if (t === 'system_logs' || t === 'backups') return;
      total += (store.tables[t] || []).filter((r) => r.archived !== true).length;
    });
    return total;
  }

  function onChange(fn) {
    if (typeof fn === 'function') onChangeListeners.add(fn);
    return () => onChangeListeners.delete(fn);
  }

  function deleteUserData(sub) {
    const targetSub = sub || activeSub;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (targetSub) {
      const safePart = S.safeStorageKeyPart(targetSub);
      const secPrefix = 'patprs_u_' + safePart + '_sec_';
      try {
        localStorage.removeItem(keyFor(targetSub));
        localStorage.removeItem(timerKeyFor(targetSub));
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(secPrefix)) toRemove.push(k);
        }
        toRemove.forEach((k) => localStorage.removeItem(k));
        localStorage.removeItem('patprs_v3_last_route');
      } catch (_) {}
      if (window.PATPRS.Files && typeof window.PATPRS.Files.deleteAllForUser === 'function') {
        window.PATPRS.Files.deleteAllForUser(targetSub);
      }
    }
    if (!sub || sub === activeSub) {
      activeSub = null;
      store = null;
    }
  }

  return {
    getActiveSub: () => activeSub,
    keyFor,
    loadForUser,
    unload,
    deleteUserData,
    syncNow,
    list,
    getById,
    insert,
    update,
    upsert,
    archive,
    hardDelete,
    getSetting,
    setSetting,
    getLocalSecret,
    setLocalSecret,
    getActiveTimer,
    setActiveTimer,
    log,
    exportSnapshot,
    replaceAllTables,
    recordCount,
    onChange,
  };
})();
