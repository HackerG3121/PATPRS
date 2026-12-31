/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS — Direct Google Drive v3 Sync Engine (Self-Hosted, `drive.file` scope ONLY)
 *
 * Zero Google Apps Script dependency. Uses the signed-in user's OAuth 2.0 token directly
 * against https://www.googleapis.com/drive/v3 so every user's snapshot stays strictly inside:
 *   My Drive / PATPRS Data / patprs_v3_database.json
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.DriveSync = (function () {
  const C = window.PATPRS.CONSTANTS;
  const FOLDER_NAME = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.DRIVE_FOLDER_NAME) || 'PATPRS Data';
  const FILE_NAME = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.DRIVE_FILE_NAME) || 'patprs_v3_database.json';
  const DRIVE_API = 'https://www.googleapis.com/drive/v3';
  const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

  let state = {
    status: 'idle',
    lastSyncedAt: null,
    lastError: '',
    fileId: null,
    folderId: null,
  };
  const listeners = new Set();

  function emit() {
    listeners.forEach((fn) => {
      try { fn({ ...state }); } catch (_) {}
    });
  }

  function setState(patch) {
    state = { ...state, ...patch };
    emit();
  }

  function getState() {
    return { ...state };
  }

  function onStatus(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetPointers() {
    state = {
      status: window.PATPRS.Auth.isGoogleMode() ? 'idle' : 'local',
      lastSyncedAt: null,
      lastError: '',
      fileId: null,
      folderId: null,
    };
    emit();
  }

  function safeTimestamp(rec) {
    if (!rec || typeof rec !== 'object') return 0;
    const raw = rec.updated_at || rec.timestamp || rec.created_at || '';
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : 0;
  }

  function sanitizeSnapshotForDrive(snapshot) {
    const out = {
      schema_version: C.APP_VERSION,
      owner_sub: snapshot.owner_sub || '',
      exported_at: window.PATPRS.Security.nowIstIso(),
      tables: {},
    };
    const tables = (snapshot && snapshot.tables) || {};
    Object.keys(C.TABLES).forEach((tbl) => {
      const rows = Array.isArray(tables[tbl]) ? tables[tbl] : [];
      if (tbl === 'settings') {
        out.tables[tbl] = rows.filter((r) => !C.SECRET_SETTING_KEYS.includes(r.key));
      } else if (tbl === 'system_logs') {
        out.tables[tbl] = rows.slice(-150).map((r) => ({
          ...r,
          message: window.PATPRS.Security.redactText(r.message),
        }));
      } else if (tbl === 'backups') {
        out.tables[tbl] = rows.slice(-5);
      } else {
        out.tables[tbl] = rows.slice();
      }
    });
    return out;
  }

  function mergeSnapshots(localSnap, remoteSnap) {
    const merged = {
      schema_version: C.APP_VERSION,
      owner_sub: (localSnap && localSnap.owner_sub) || (remoteSnap && remoteSnap.owner_sub) || '',
      exported_at: window.PATPRS.Security.nowIstIso(),
      tables: {},
    };
    const lTables = (localSnap && localSnap.tables) || {};
    const rTables = (remoteSnap && remoteSnap.tables) || {};
    let remoteWins = 0;
    let localWins = 0;

    Object.keys(C.TABLES).forEach((tbl) => {
      const pk = C.TABLES[tbl].pk;
      const map = new Map();
      const lRows = Array.isArray(lTables[tbl]) ? lTables[tbl] : [];
      const rRows = Array.isArray(rTables[tbl]) ? rTables[tbl] : [];

      lRows.forEach((row) => {
        if (row && row[pk] != null) map.set(String(row[pk]), { ...row });
      });

      rRows.forEach((row) => {
        if (!row || row[pk] == null) return;
        const key = String(row[pk]);
        if (!map.has(key)) {
          map.set(key, { ...row });
          remoteWins++;
        } else {
          const cur = map.get(key);
          if (safeTimestamp(row) > safeTimestamp(cur)) {
            map.set(key, { ...row });
            remoteWins++;
          } else if (safeTimestamp(cur) > safeTimestamp(row)) {
            localWins++;
          }
        }
      });

      merged.tables[tbl] = Array.from(map.values());
    });

    return { merged, remoteWins, localWins };
  }

  async function driveFetch(url, options, token) {
    const opts = options || {};
    const headers = new Headers(opts.headers || {});
    headers.set('Authorization', 'Bearer ' + token);
    const res = await fetch(url, { ...opts, headers });
    if (!res.ok) {
      let detail = 'HTTP ' + res.status;
      try {
        const body = await res.json();
        if (body && body.error && body.error.message) detail = body.error.message;
      } catch (_) {}
      const err = new Error('Google Drive error: ' + detail);
      err.status = res.status;
      throw err;
    }
    return res;
  }

  async function findOrCreateFolder(token) {
    if (state.folderId) return state.folderId;
    const q = encodeURIComponent(`name = '${FOLDER_NAME.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
    const res = await driveFetch(`${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=5`, {}, token);
    const data = await res.json();
    if (data.files && data.files.length) {
      state.folderId = data.files[0].id;
      return state.folderId;
    }
    const created = await driveFetch(`${DRIVE_API}/files?fields=id,name`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
    }, token);
    const folder = await created.json();
    state.folderId = folder.id;
    return state.folderId;
  }

  async function findFile(folderId, token) {
    if (state.fileId) return state.fileId;
    const q = encodeURIComponent(`name = '${FILE_NAME.replace(/'/g, "\\'")}' and '${folderId}' in parents and trashed = false`);
    const res = await driveFetch(`${DRIVE_API}/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`, {}, token);
    const data = await res.json();
    if (data.files && data.files.length) {
      state.fileId = data.files[0].id;
      return state.fileId;
    }
    return null;
  }

  async function downloadJson(fileId, token) {
    const res = await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {}, token);
    return res.json();
  }

  async function uploadJson(folderId, fileId, payloadObj, token) {
    const jsonStr = JSON.stringify(payloadObj);
    const boundary = 'patprs_v3_' + Date.now();
    const metadata = fileId
      ? { name: FILE_NAME, mimeType: 'application/json' }
      : { name: FILE_NAME, mimeType: 'application/json', parents: [folderId] };

    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      jsonStr,
      `--${boundary}--`,
      '',
    ].join('\r\n');

    const url = fileId
      ? `${UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,modifiedTime`
      : `${UPLOAD_API}/files?uploadType=multipart&fields=id,modifiedTime`;

    const res = await driveFetch(url, {
      method: fileId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    }, token);
    const data = await res.json();
    if (data && data.id) state.fileId = data.id;
    return data;
  }

  async function syncWithDrive(localSnapshot) {
    const Auth = window.PATPRS.Auth;
    if (!Auth.isGoogleMode()) {
      setState({ status: 'local', lastError: '' });
      return { skipped: true, reason: 'local_mode' };
    }
    if (!navigator.onLine) {
      setState({ status: 'offline', lastError: 'Device is offline. Changes saved locally.' });
      return { skipped: true, reason: 'offline' };
    }
    const token = Auth.getAccessToken();
    if (!token) {
      setState({ status: 'error', lastError: 'Google session expired. Tap Sync to reconnect.' });
      return { skipped: true, reason: 'token_expired' };
    }

    setState({ status: 'syncing', lastError: '' });
    try {
      const folderId = await findOrCreateFolder(token);
      const fileId = await findFile(folderId, token);
      const cleanLocal = sanitizeSnapshotForDrive(localSnapshot);
      let remoteSnap = null;
      if (fileId) {
        remoteSnap = await downloadJson(fileId, token);
        if (remoteSnap && remoteSnap.owner_sub && cleanLocal.owner_sub && remoteSnap.owner_sub !== cleanLocal.owner_sub) {
          throw new Error('Account mismatch detected in Drive file. Sync aborted to protect your data.');
        }
      }
      const { merged, remoteWins, localWins } = mergeSnapshots(cleanLocal, remoteSnap);
      merged.owner_sub = cleanLocal.owner_sub;
      await uploadJson(folderId, fileId, merged, token);
      const ts = window.PATPRS.Security.nowIstIso();
      setState({ status: 'synced', lastSyncedAt: ts, lastError: '' });
      return { skipped: false, merged, remoteWins, localWins, fileId: state.fileId, syncedAt: ts };
    } catch (err) {
      if (err && err.status === 404) {
        state.fileId = null;
        state.folderId = null;
      }
      setState({ status: 'error', lastError: (err && err.message) || 'Drive sync failed.' });
      throw err;
    }
  }

  async function findFolder(token) {
    if (state.folderId) return state.folderId;
    const q = encodeURIComponent(`name = '${FOLDER_NAME.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
    const res = await driveFetch(`${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=5`, {}, token);
    const data = await res.json();
    if (data.files && data.files.length) {
      state.folderId = data.files[0].id;
      return state.folderId;
    }
    return null;
  }

  async function deleteDriveData() {
    const Auth = window.PATPRS.Auth;
    if (!Auth.isGoogleMode()) return { deleted: false, reason: 'local_mode' };
    if (!navigator.onLine) return { deleted: false, reason: 'offline' };
    const token = Auth.getAccessToken();
    if (!token) return { deleted: false, reason: 'token_expired' };

    const folderId = await findFolder(token);
    let deletedCount = 0;
    if (folderId) {
      const fileId = await findFile(folderId, token);
      if (fileId) {
        await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }, token);
        deletedCount++;
      }
      try {
        await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(folderId)}`, { method: 'DELETE' }, token);
        deletedCount++;
      } catch (_) {}
    }
    state.fileId = null;
    state.folderId = null;
    setState({ status: 'idle', lastSyncedAt: null, lastError: '' });
    return { deleted: true, deletedCount };
  }

  return {
    FOLDER_NAME,
    FILE_NAME,
    getState,
    onStatus,
    resetPointers,
    sanitizeSnapshotForDrive,
    mergeSnapshots,
    syncWithDrive,
    deleteDriveData,
  };
})();
