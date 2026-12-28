/**
 * PATPRS — Persistent Per-Device & Multi-Device Auth Engine (Zero Apps Script)
 *
 * Two clean modes only:
 *   1. Local Database   — stays strictly on this device (`localStorage`, never logs out).
 *   2. Sign in with Google — multi-device sync via user's own Google Drive (`drive.file`).
 *
 * Persistence rule:
 *   Once a user sets up either mode on a device, they STAY signed in across restarts
 *   and tab closes. Only explicit "Sign Out" clears the active session.
 *   If a short-lived Google OAuth access token expires, the user stays inside their
 *   workspace with all cached data intact and can silently refresh via the Sync pill.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Auth = (function () {
  const SESSION_KEY = 'patprs_v3_session_v1';
  const TOKEN_KEY = 'patprs_v3_access_token_v1';
  const CLIENT_ID_KEY = 'patprs_v3_google_client_id';
  const SCOPES = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.DRIVE_SCOPES) ||
    'openid email profile https://www.googleapis.com/auth/drive.file';

  let currentUser = null;
  let accessToken = null;
  let tokenExpiresAt = 0;
  let tokenClient = null;
  const authListeners = new Set();

  function getClientId() {
    try {
      const saved = localStorage.getItem(CLIENT_ID_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch (_) {}
    const cfg = window.PATPRS_CONFIG && window.PATPRS_CONFIG.GOOGLE_CLIENT_ID;
    return cfg ? String(cfg).trim() : '';
  }

  function setClientId(id) {
    const clean = String(id || '').trim();
    try {
      if (clean) localStorage.setItem(CLIENT_ID_KEY, clean);
      else localStorage.removeItem(CLIENT_ID_KEY);
    } catch (_) {}
    tokenClient = null;
    return clean;
  }

  function hasValidClientId() {
    const id = getClientId();
    return Boolean(id && id.includes('.apps.googleusercontent.com'));
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.sub && parsed.email) currentUser = parsed;
      }
      // Check localStorage first so reopening app/browser keeps token valid until natural expiry
      const tokRaw = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
      if (tokRaw) {
        const tok = JSON.parse(tokRaw);
        if (tok && tok.token && tok.expiresAt > Date.now() + 30000) {
          accessToken = tok.token;
          tokenExpiresAt = tok.expiresAt;
        }
      }
    } catch (_) {}
  }

  function saveSession(user, token, expiresInSec) {
    currentUser = user;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        sub: user.sub,
        name: user.name || '',
        email: user.email || '',
        picture: user.picture || '',
        mode: user.mode || 'google',
        signedInAt: user.signedInAt || new Date().toISOString(),
        persistent: true,
      }));
    } catch (_) {}
    if (token) {
      accessToken = token;
      tokenExpiresAt = Date.now() + Number(expiresInSec || 3500) * 1000;
      const serialized = JSON.stringify({ token: accessToken, expiresAt: tokenExpiresAt });
      try {
        localStorage.setItem(TOKEN_KEY, serialized);
        sessionStorage.setItem(TOKEN_KEY, serialized);
      } catch (_) {}
    }
    notify();
  }

  function notify() {
    authListeners.forEach((fn) => {
      try { fn(currentUser); } catch (_) {}
    });
  }

  function onChange(fn) {
    if (typeof fn === 'function') authListeners.add(fn);
    return () => authListeners.delete(fn);
  }

  function getUser() {
    return currentUser ? { ...currentUser } : null;
  }

  function isSignedIn() {
    return Boolean(currentUser && currentUser.sub);
  }

  function isGoogleMode() {
    return Boolean(currentUser && currentUser.mode === 'google');
  }

  function hasLiveToken() {
    return Boolean(isGoogleMode() && accessToken && tokenExpiresAt > Date.now() + 30000);
  }

  function getAccessToken() {
    return hasLiveToken() ? accessToken : null;
  }

  function ensureGisReady() {
    return Boolean(window.google && window.google.accounts && window.google.accounts.oauth2);
  }

  function fetchGoogleProfile(token) {
    return fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + token },
    }).then((res) => {
      if (!res.ok) throw new Error('Unable to read Google profile (HTTP ' + res.status + ').');
      return res.json();
    });
  }

  function signInWithGoogle(options) {
    const opts = options || {};
    return new Promise((resolve, reject) => {
      if (!hasValidClientId()) {
        reject(new Error('Google Sign-In is ready once your server Client ID is added in config.js. You can use Local Database right now.'));
        return;
      }
      if (!ensureGisReady()) {
        reject(new Error('Google Sign-In could not load. Check your internet connection and try again.'));
        return;
      }
      try {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: getClientId(),
          scope: SCOPES,
          hint: opts.hint || (currentUser && currentUser.mode === 'google' ? currentUser.email : undefined),
          callback: async (resp) => {
            if (!resp || resp.error) {
              reject(new Error((resp && (resp.error_description || resp.error)) || 'Google sign-in was cancelled.'));
              return;
            }
            try {
              const info = await fetchGoogleProfile(resp.access_token);
              if (!info || !info.sub || !info.email) {
                throw new Error('Google profile response missing user ID or email.');
              }
              const user = {
                sub: String(info.sub),
                name: info.name || info.given_name || info.email.split('@')[0],
                email: String(info.email),
                picture: info.picture || '',
                mode: 'google',
                signedInAt: new Date().toISOString(),
              };
              saveSession(user, resp.access_token, resp.expires_in);
              resolve(user);
            } catch (err) {
              reject(err);
            }
          },
          error_callback: (err) => {
            reject(new Error((err && err.message) || 'Google sign-in popup was closed or blocked.'));
          },
        });
        tokenClient.requestAccessToken({ prompt: opts.prompt || 'select_account' });
      } catch (err) {
        reject(err);
      }
    });
  }

  function refreshGoogleToken(silent) {
    if (!isGoogleMode()) return Promise.reject(new Error('Not signed in with Google.'));
    return signInWithGoogle({
      prompt: silent ? '' : 'select_account',
      hint: currentUser.email,
    });
  }

  function signInLocalPreview(displayName, emailLabel) {
    const cleanName = String(displayName || '').trim() || 'Local User';
    const cleanEmail = String(emailLabel || '').trim().toLowerCase() || 'local@device';
    const slug = window.PATPRS.Security.safeStorageKeyPart(cleanEmail);
    const user = {
      sub: 'local_' + slug,
      name: cleanName,
      email: cleanEmail,
      picture: '',
      mode: 'local',
      signedInAt: new Date().toISOString(),
    };
    accessToken = null;
    tokenExpiresAt = 0;
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    saveSession(user, null, 0);
    return user;
  }

  function signOut() {
    if (accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try { window.google.accounts.oauth2.revoke(accessToken, () => {}); } catch (_) {}
    }
    currentUser = null;
    accessToken = null;
    tokenExpiresAt = 0;
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    notify();
  }

  loadSession();

  return {
    getClientId,
    setClientId,
    hasValidClientId,
    getUser,
    isSignedIn,
    isGoogleMode,
    hasLiveToken,
    getAccessToken,
    signInWithGoogle,
    refreshGoogleToken,
    signInLocalPreview,
    signOut,
    onChange,
  };
})();
