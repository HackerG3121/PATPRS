/**
 * PATPRS v3 — Per-User Google Apps Script Backend (`executeAs: USER_ACCESSING`)
 *
 * Every user runs this script strictly AS THEIR OWN Google account.
 * All data is stored inside THAT user's own Google Drive at:
 *   My Drive / PATPRS Data / patprs_v3_database.json
 *
 * Uses least-privilege `drive.file` scope + `PropertiesService.getUserProperties()`.
 * Zero shared database, zero OAuth Client ID required from users.
 */

var PATPRS_FOLDER_NAME = 'PATPRS Data';
var PATPRS_FILE_NAME = 'patprs_v3_database.json';
var DRIVE_API = 'https://www.googleapis.com/drive/v3';
var UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('PATPRS — Personal Activity Tracker')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function getToken_() {
  return ScriptApp.getOAuthToken();
}

function driveRequest_(url, options) {
  var opts = options || {};
  opts.headers = opts.headers || {};
  opts.headers.Authorization = 'Bearer ' + getToken_();
  opts.muteHttpExceptions = true;
  var res = UrlFetchApp.fetch(url, opts);
  var code = res.getResponseCode();
  var text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Google Drive request failed (HTTP ' + code + '): ' + text.slice(0, 200));
  }
  return text ? JSON.parse(text) : null;
}

/**
 * Returns the accessing user's own Google profile (never hardcoded).
 */
function apiGetUser() {
  try {
    var info = driveRequest_('https://www.googleapis.com/oauth2/v3/userinfo', { method: 'get' });
    if (info && info.sub && info.email) {
      return {
        sub: String(info.sub),
        name: info.name || info.given_name || String(info.email).split('@')[0],
        email: String(info.email),
        picture: info.picture || '',
        mode: 'google',
        signedInAt: new Date().toISOString()
      };
    }
  } catch (err) {
    // Fallback to Session active email if userinfo endpoint unavailable
  }
  var email = Session.getActiveUser().getEmail() || '';
  if (!email) {
    throw new Error('Please sign in with a Google account to continue.');
  }
  return {
    sub: 'g_' + email.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    name: email.split('@')[0],
    email: email,
    picture: '',
    mode: 'google',
    signedInAt: new Date().toISOString()
  };
}

function getOrCreateFolderId_() {
  var props = PropertiesService.getUserProperties();
  var savedId = props.getProperty('patprs_v3_folder_id');
  if (savedId) {
    try {
      var check = driveRequest_(DRIVE_API + '/files/' + encodeURIComponent(savedId) + '?fields=id,trashed', { method: 'get' });
      if (check && check.id && !check.trashed) return check.id;
    } catch (e) {
      // recreate if missing/trashed
    }
  }
  var q = encodeURIComponent("name = '" + PATPRS_FOLDER_NAME + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
  var list = driveRequest_(DRIVE_API + '/files?q=' + q + '&fields=files(id,name)&pageSize=5', { method: 'get' });
  if (list && list.files && list.files.length) {
    props.setProperty('patprs_v3_folder_id', list.files[0].id);
    return list.files[0].id;
  }
  var created = driveRequest_(DRIVE_API + '/files?fields=id,name', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      name: PATPRS_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  props.setProperty('patprs_v3_folder_id', created.id);
  return created.id;
}

function findDataFileId_(folderId) {
  var props = PropertiesService.getUserProperties();
  var savedId = props.getProperty('patprs_v3_file_id');
  if (savedId) {
    try {
      var check = driveRequest_(DRIVE_API + '/files/' + encodeURIComponent(savedId) + '?fields=id,trashed', { method: 'get' });
      if (check && check.id && !check.trashed) return check.id;
    } catch (e) {
      // search again
    }
  }
  var q = encodeURIComponent("name = '" + PATPRS_FILE_NAME + "' and '" + folderId + "' in parents and trashed = false");
  var list = driveRequest_(DRIVE_API + '/files?q=' + q + '&fields=files(id,name)&pageSize=5', { method: 'get' });
  if (list && list.files && list.files.length) {
    props.setProperty('patprs_v3_file_id', list.files[0].id);
    return list.files[0].id;
  }
  return null;
}

/**
 * Downloads the accessing user's Drive database JSON (or null if first login).
 */
function apiLoadSnapshot() {
  var folderId = getOrCreateFolderId_();
  var fileId = findDataFileId_(folderId);
  if (!fileId) return { exists: false, fileId: null, snapshot: null };
  var res = UrlFetchApp.fetch(DRIVE_API + '/files/' + encodeURIComponent(fileId) + '?alt=media', {
    method: 'get',
    headers: { Authorization: 'Bearer ' + getToken_() },
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('Failed to read your Drive data (HTTP ' + code + ').');
  }
  return {
    exists: true,
    fileId: fileId,
    snapshot: JSON.parse(res.getContentText() || '{}')
  };
}

/**
 * Uploads/updates the accessing user's Drive database JSON inside their own Drive.
 */
function apiSaveSnapshot(jsonStr) {
  if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
    throw new Error('Snapshot payload is empty.');
  }
  var parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object' || !parsed.tables) {
    throw new Error('Invalid snapshot structure.');
  }
  var folderId = getOrCreateFolderId_();
  var fileId = findDataFileId_(folderId);
  var boundary = 'patprs_v3_' + Date.now();
  var metadata = fileId
    ? { name: PATPRS_FILE_NAME, mimeType: 'application/json' }
    : { name: PATPRS_FILE_NAME, mimeType: 'application/json', parents: [folderId] };

  var body = [
    '--' + boundary,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    '--' + boundary,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(parsed),
    '--' + boundary + '--',
    ''
  ].join('\r\n');

  var url = fileId
    ? UPLOAD_API + '/files/' + encodeURIComponent(fileId) + '?uploadType=multipart&fields=id,modifiedTime'
    : UPLOAD_API + '/files?uploadType=multipart&fields=id,modifiedTime';

  var saved = driveRequest_(url, {
    method: fileId ? 'patch' : 'post',
    contentType: 'multipart/related; boundary=' + boundary,
    payload: body
  });
  if (saved && saved.id) {
    PropertiesService.getUserProperties().setProperty('patprs_v3_file_id', saved.id);
  }
  return { ok: true, fileId: saved ? saved.id : fileId, syncedAt: new Date().toISOString() };
}
