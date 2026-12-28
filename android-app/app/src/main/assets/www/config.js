/**
 * PATPRS — Self-Hosted Web Configuration
 *
 * Host `web-app/web/` on ANY server (Nginx, Caddy, Apache, Node, Cloudflare Pages, etc.).
 * To enable direct Google Sign-In & per-user Google Drive sync on your domain,
 * set your public Google OAuth 2.0 Web Client ID below (Authorized JS Origin = your server URL).
 * Never put a Client Secret in frontend code.
 */
window.PATPRS_CONFIG = {
  GOOGLE_CLIENT_ID: '',
  DRIVE_SCOPES: 'openid email profile https://www.googleapis.com/auth/drive.file',
  DRIVE_FOLDER_NAME: 'PATPRS Data',
  DRIVE_FILE_NAME: 'patprs_v3_database.json',
  APP_NAME: 'PATPRS',
  APP_TAGLINE: 'Personal Activity Tracker',
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET: '+05:30',
};
