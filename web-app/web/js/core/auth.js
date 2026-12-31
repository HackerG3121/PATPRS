/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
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
  const CAL_TOKEN_KEY = 'patprs_v3_cal_token_v1';
  const GMAIL_TOKEN_KEY = 'patprs_v3_gmail_token_v1';
  const CLIENT_ID_KEY = 'patprs_v3_google_client_id';
  const SCOPES = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.ALL_GOOGLE_SCOPES) ||
    'openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/gmail.send';
  const DRIVE_ONLY_SCOPES = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.DRIVE_SCOPES) ||
    'openid email profile https://www.googleapis.com/auth/drive.file';
  const CALENDAR_SCOPE = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.CALENDAR_SCOPE) ||
    'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly';
  const GMAIL_SEND_SCOPE = (window.PATPRS_CONFIG && window.PATPRS_CONFIG.GMAIL_SEND_SCOPE) ||
    'https://www.googleapis.com/auth/gmail.send';

  let currentUser = null;
  let accessToken = null;
  let tokenExpiresAt = 0;
  let calToken = null;
  let calTokenExpiresAt = 0;
  let gmailToken = null;
  let gmailTokenExpiresAt = 0;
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
      const calRaw = localStorage.getItem(CAL_TOKEN_KEY) || sessionStorage.getItem(CAL_TOKEN_KEY);
      if (calRaw) {
        const ct = JSON.parse(calRaw);
        // Drop older readonly tokens so user seamlessly grants read/write `calendar.events` once
        if (ct && ct.token && ct.scope === CALENDAR_SCOPE && ct.expiresAt > Date.now() + 30000) {
          calToken = ct.token;
          calTokenExpiresAt = ct.expiresAt;
        }
      }
      const gmRaw = localStorage.getItem(GMAIL_TOKEN_KEY) || sessionStorage.getItem(GMAIL_TOKEN_KEY);
      if (gmRaw) {
        const gt = JSON.parse(gmRaw);
        if (gt && gt.token && gt.expiresAt > Date.now() + 30000) {
          gmailToken = gt.token;
          gmailTokenExpiresAt = gt.expiresAt;
        }
      }
    } catch (_) {}
  }

  function saveSession(user, token, expiresInSec, grantedScope) {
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
      const scopeStr = String(grantedScope || SCOPES);
      accessToken = token;
      tokenExpiresAt = Date.now() + Number(expiresInSec || 3500) * 1000;
      const serialized = JSON.stringify({ token: accessToken, expiresAt: tokenExpiresAt, scope: scopeStr });
      try {
        localStorage.setItem(TOKEN_KEY, serialized);
        sessionStorage.setItem(TOKEN_KEY, serialized);
      } catch (_) {}
      // Unified single sign-in: reuse the same access token for Calendar & Gmail when granted!
      if (scopeStr.includes('calendar.events') && scopeStr.includes('calendar.calendarlist.readonly')) {
        saveCalendarToken(token, expiresInSec || 3500);
      }
      if (scopeStr.includes('gmail.send')) {
        saveGmailToken(token, expiresInSec || 3500);
      }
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

  function saveCalendarToken(token, expiresInSec) {
    calToken = token || null;
    calTokenExpiresAt = token ? Date.now() + Number(expiresInSec || 3000) * 1000 : 0;
    try {
      if (calToken) {
        const serialized = JSON.stringify({ token: calToken, scope: CALENDAR_SCOPE, expiresAt: calTokenExpiresAt });
        localStorage.setItem(CAL_TOKEN_KEY, serialized);
        sessionStorage.setItem(CAL_TOKEN_KEY, serialized);
      } else {
        localStorage.removeItem(CAL_TOKEN_KEY);
        sessionStorage.removeItem(CAL_TOKEN_KEY);
      }
    } catch (_) {}
  }

  function hasCalendarToken() {
    return Boolean(isGoogleMode() && calToken && calTokenExpiresAt > Date.now() + 30000);
  }

  function getCalendarToken() {
    return hasCalendarToken() ? calToken : null;
  }

  function clearCalendarToken() {
    saveCalendarToken(null, 0);
  }

  function saveGmailToken(token, expiresInSec) {
    gmailToken = token || null;
    gmailTokenExpiresAt = token ? Date.now() + Number(expiresInSec || 3000) * 1000 : 0;
    try {
      if (gmailToken) {
        const serialized = JSON.stringify({ token: gmailToken, expiresAt: gmailTokenExpiresAt });
        localStorage.setItem(GMAIL_TOKEN_KEY, serialized);
        sessionStorage.setItem(GMAIL_TOKEN_KEY, serialized);
      } else {
        localStorage.removeItem(GMAIL_TOKEN_KEY);
        sessionStorage.removeItem(GMAIL_TOKEN_KEY);
      }
    } catch (_) {}
  }

  function hasGmailSendToken() {
    return Boolean(isGoogleMode() && gmailToken && gmailTokenExpiresAt > Date.now() + 30000);
  }

  function getGmailSendToken() {
    return hasGmailSendToken() ? gmailToken : null;
  }

  function clearGmailSendToken() {
    saveGmailToken(null, 0);
  }

  function ensureGisReady() {
    return Boolean(window.google && window.google.accounts && window.google.accounts.oauth2);
  }

  function loadGisScript() {
    if (ensureGisReady()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (!existing) {
        existing = document.createElement('script');
        existing.src = 'https://accounts.google.com/gsi/client';
        existing.async = true;
        existing.defer = true;
        document.head.appendChild(existing);
      }
      const start = Date.now();
      const timer = setInterval(() => {
        if (ensureGisReady()) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - start > 6000) {
          clearInterval(timer);
          resolve(false);
        }
      }, 150);
    });
  }

  function clearAllGoogleState() {
    if (accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try { window.google.accounts.oauth2.revoke(accessToken, () => {}); } catch (_) {}
    }
    currentUser = null;
    accessToken = null;
    tokenExpiresAt = 0;
    calToken = null;
    calTokenExpiresAt = 0;
    gmailToken = null;
    gmailTokenExpiresAt = 0;
    tokenClient = null;
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(CAL_TOKEN_KEY);
      localStorage.removeItem(GMAIL_TOKEN_KEY);
      localStorage.removeItem(CLIENT_ID_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(CAL_TOKEN_KEY);
      sessionStorage.removeItem(GMAIL_TOKEN_KEY);
    } catch (_) {}
    notify();
  }

  function fetchGoogleProfile(token) {
    return fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + token },
    }).then((res) => {
      if (!res.ok) throw new Error('Unable to read Google profile (HTTP ' + res.status + ').');
      return res.json();
    });
  }

  function isNativeAndroidAuth() {
    return Boolean(window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.startNativeGoogleSignIn === 'function');
  }

  function signInWithGoogle(options) {
    const opts = options || {};

    // 1. Native Android Google Account Picker (returns directly back inside PATPRS app!)
    if (isNativeAndroidAuth()) {
      return new Promise((resolve, reject) => {
        window.__patprsNativeAuthCallback = (resp) => {
          window.__patprsNativeAuthCallback = null;
          if (!resp || resp.error) {
            reject(new Error((resp && resp.error) || 'Google sign-in was cancelled.'));
            return;
          }
          const user = {
            sub: String(resp.sub || resp.email),
            name: resp.name || String(resp.email).split('@')[0],
            email: String(resp.email),
            picture: resp.picture || '',
            mode: 'google',
            signedInAt: new Date().toISOString(),
          };
          saveSession(user, resp.accessToken || null, resp.expiresIn || 3000, resp.scope || SCOPES);
          resolve(user);
        };
        try {
          window.PATPRS_NATIVE.startNativeGoogleSignIn();
        } catch (err) {
          window.__patprsNativeAuthCallback = null;
          reject(err);
        }
      });
    }

    // 2. Web / Windows Desktop app (Google Identity Services OAuth 2.0)
    return loadGisScript().then((gisOk) => new Promise((resolve, reject) => {
      if (!hasValidClientId()) {
        reject(new Error('Google OAuth Client ID is not configured yet in web-app/web/config.js. Create a fresh Client ID in Google Cloud Console first, or use Local Database.'));
        return;
      }
      if (!gisOk) {
        reject(new Error('Google Sign-In library could not load. Check your internet connection and try again.'));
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
              saveSession(user, resp.access_token, resp.expires_in, resp.scope || SCOPES);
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
    }));
  }

  function refreshGoogleToken(silent) {
    if (!isGoogleMode()) return Promise.reject(new Error('Not signed in with Google.'));
    if (isNativeAndroidAuth() && typeof window.PATPRS_NATIVE.refreshNativeGoogleToken === 'function') {
      const oldTok = accessToken || '';
      return new Promise((resolve, reject) => {
        window.__patprsNativeTokenCallback = (resp) => {
          window.__patprsNativeTokenCallback = null;
          if (!resp || resp.error || !resp.accessToken) {
            reject(new Error((resp && resp.error) || 'Could not refresh Google Drive token.'));
            return;
          }
          saveSession(currentUser, resp.accessToken, resp.expiresIn || 3000, resp.scope || SCOPES);
          resolve(currentUser);
        };
        try {
          if (typeof window.PATPRS_NATIVE.clearNativeToken === 'function' && oldTok) {
            window.PATPRS_NATIVE.clearNativeToken(oldTok);
          }
          window.PATPRS_NATIVE.refreshNativeGoogleToken(currentUser.email);
        } catch (err) {
          window.__patprsNativeTokenCallback = null;
          reject(err);
        }
      });
    }
    return signInWithGoogle({
      prompt: silent ? '' : 'select_account',
      hint: currentUser.email,
    });
  }

  function requestCalendarToken(silent) {
    if (!isGoogleMode()) {
      return Promise.reject(new Error('Sign in with Google first to connect Google Calendar.'));
    }
    if (isNativeAndroidAuth() && typeof window.PATPRS_NATIVE.requestCalendarToken === 'function') {
      const oldCalTok = calToken || '';
      return new Promise((resolve, reject) => {
        window.__patprsNativeCalendarTokenCallback = (resp) => {
          window.__patprsNativeCalendarTokenCallback = null;
          if (!resp || resp.error || !resp.accessToken) {
            reject(new Error((resp && resp.error) || 'Google Calendar permission was not granted.'));
            return;
          }
          saveCalendarToken(resp.accessToken, resp.expiresIn || 3000);
          resolve(resp.accessToken);
        };
        try {
          if (typeof window.PATPRS_NATIVE.clearNativeToken === 'function' && oldCalTok) {
            window.PATPRS_NATIVE.clearNativeToken(oldCalTok);
          }
          window.PATPRS_NATIVE.requestCalendarToken(currentUser.email);
        } catch (err) {
          window.__patprsNativeCalendarTokenCallback = null;
          reject(err);
        }
      });
    }
    return loadGisScript().then((gisOk) => new Promise((resolve, reject) => {
      if (!hasValidClientId()) {
        reject(new Error('Google OAuth Client ID is not configured in web-app/web/config.js.'));
        return;
      }
      if (!gisOk) {
        reject(new Error('Google Identity library could not load. Check your internet connection.'));
        return;
      }
      try {
        const calClient = window.google.accounts.oauth2.initTokenClient({
          client_id: getClientId(),
          scope: CALENDAR_SCOPE,
          hint: currentUser.email,
          callback: (resp) => {
            if (!resp || resp.error || !resp.access_token) {
              reject(new Error((resp && (resp.error_description || resp.error)) || 'Google Calendar access was cancelled.'));
              return;
            }
            saveCalendarToken(resp.access_token, resp.expires_in || 3000);
            resolve(resp.access_token);
          },
          error_callback: (err) => {
            reject(new Error((err && err.message) || 'Google Calendar popup was closed or blocked.'));
          },
        });
        calClient.requestAccessToken({ prompt: silent ? '' : 'consent' });
      } catch (err) {
        reject(err);
      }
    }));
  }

  function requestGmailSendToken(silent) {
    if (!isGoogleMode()) {
      return Promise.reject(new Error('Sign in with Google first to send reports directly via Gmail.'));
    }
    if (isNativeAndroidAuth() && typeof window.PATPRS_NATIVE.requestGmailSendToken === 'function') {
      const oldGmailTok = gmailToken || '';
      return new Promise((resolve, reject) => {
        window.__patprsNativeGmailTokenCallback = (resp) => {
          window.__patprsNativeGmailTokenCallback = null;
          if (!resp || resp.error || !resp.accessToken) {
            reject(new Error((resp && resp.error) || 'Gmail send permission was not granted.'));
            return;
          }
          saveGmailToken(resp.accessToken, resp.expiresIn || 3000);
          resolve(resp.accessToken);
        };
        try {
          if (typeof window.PATPRS_NATIVE.clearNativeToken === 'function' && oldGmailTok) {
            window.PATPRS_NATIVE.clearNativeToken(oldGmailTok);
          }
          window.PATPRS_NATIVE.requestGmailSendToken(currentUser.email);
        } catch (err) {
          window.__patprsNativeGmailTokenCallback = null;
          reject(err);
        }
      });
    }
    return loadGisScript().then((gisOk) => new Promise((resolve, reject) => {
      if (!hasValidClientId()) {
        reject(new Error('Google OAuth Client ID is not configured in web-app/web/config.js.'));
        return;
      }
      if (!gisOk) {
        reject(new Error('Google Identity library could not load. Check your internet connection.'));
        return;
      }
      try {
        const gmClient = window.google.accounts.oauth2.initTokenClient({
          client_id: getClientId(),
          scope: GMAIL_SEND_SCOPE,
          hint: currentUser.email,
          callback: (resp) => {
            if (!resp || resp.error || !resp.access_token) {
              reject(new Error((resp && (resp.error_description || resp.error)) || 'Gmail permission was cancelled.'));
              return;
            }
            saveGmailToken(resp.access_token, resp.expires_in || 3000);
            resolve(resp.access_token);
          },
          error_callback: (err) => {
            reject(new Error((err && err.message) || 'Gmail permission popup was closed or blocked.'));
          },
        });
        gmClient.requestAccessToken({ prompt: silent ? '' : 'consent' });
      } catch (err) {
        reject(err);
      }
    }));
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
    if (isNativeAndroidAuth() && typeof window.PATPRS_NATIVE.nativeGoogleSignOut === 'function') {
      try { window.PATPRS_NATIVE.nativeGoogleSignOut(); } catch (_) {}
    }
    if (accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try { window.google.accounts.oauth2.revoke(accessToken, () => {}); } catch (_) {}
    }
    currentUser = null;
    accessToken = null;
    tokenExpiresAt = 0;
    calToken = null;
    calTokenExpiresAt = 0;
    gmailToken = null;
    gmailTokenExpiresAt = 0;
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(CAL_TOKEN_KEY);
      localStorage.removeItem(GMAIL_TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(CAL_TOKEN_KEY);
      sessionStorage.removeItem(GMAIL_TOKEN_KEY);
    } catch (_) {}
    notify();
  }

  loadSession();

  return {
    getClientId,
    setClientId,
    hasValidClientId,
    DRIVE_ONLY_SCOPES,
    getUser,
    isSignedIn,
    isGoogleMode,
    hasLiveToken,
    getAccessToken,
    hasCalendarToken,
    getCalendarToken,
    clearCalendarToken,
    requestCalendarToken,
    hasGmailSendToken,
    getGmailSendToken,
    clearGmailSendToken,
    requestGmailSendToken,
    signInWithGoogle,
    refreshGoogleToken,
    signInLocalPreview,
    signOut,
    clearAllGoogleState,
    onChange,
  };
})();
