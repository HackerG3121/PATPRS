/**
 * PATPRS — Self-Hosted Web Configuration
 *
 * Host `web-app/web/` on ANY server (GitHub Pages, Netlify, Nginx, Caddy, Node, etc.).
 * Public Google OAuth 2.0 Web Client ID (no Client Secret is ever stored in frontend code).
 * Authorized JavaScript origins:
 *   - https://hackerg3121.github.io
 *   - https://patprs.netlify.app
 *   - http://localhost:3100
 */
window.PATPRS_CONFIG = {
  GOOGLE_CLIENT_ID: '671976837148-nn18mkfks9anmv65vvg0mhgl3htq9o5j.apps.googleusercontent.com',
  DRIVE_SCOPES: 'openid email profile https://www.googleapis.com/auth/drive.file',
  DRIVE_FOLDER_NAME: 'PATPRS Data',
  DRIVE_FILE_NAME: 'patprs_v3_database.json',
  APP_NAME: 'PATPRS',
  APP_TAGLINE: 'Personal Activity Tracker',
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET: '+05:30',
};
