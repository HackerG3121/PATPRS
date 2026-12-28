/**
 * PATPRS v3 — Configuration
 *
 * Sign in with Google automatically uses the deployed per-user HTTPS Web App
 * (`executeAs: USER_ACCESSING`) so every user's data is stored strictly inside
 * their own Google Drive (`My Drive / PATPRS Data / patprs_v3_database.json`).
 * No OAuth Client ID setup is ever required from users.
 */
window.PATPRS_CONFIG = {
  CLOUD_APP_URL: 'https://script.google.com/macros/s/AKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ/exec',
  GOOGLE_CLIENT_ID: '',
  DRIVE_SCOPES: 'openid email profile https://www.googleapis.com/auth/drive.file',
  DRIVE_FOLDER_NAME: 'PATPRS Data',
  DRIVE_FILE_NAME: 'patprs_v3_database.json',
  APP_NAME: 'PATPRS',
  APP_TAGLINE: 'Personal Activity Tracker',
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET: '+05:30',
};
