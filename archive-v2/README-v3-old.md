# PATPRS v3 — Per-User Google-Synced Edition

A clean, modular rebuild of **PATPRS** (Personal Activity Tracking & Progress Reporting System) inside its own isolated directory (`patprs-v3/`) — leaving the previous v2 project untouched until you approve replacing it.

## What Changed in v3
- **True per-user data isolation:** Every user signs in with their own Google account. Data is stored strictly inside **that user's own Google Drive** (`My Drive / PATPRS Data / patprs_v3_database.json`) using the least-privilege `drive.file` scope.
- **Zero shared database:** Local offline cache is namespaced by Google's immutable account ID (`patprs_u_<googleSub>_db`). User A and User B never share or see each other's data.
- **Multi-device conflict-safe sync:** Phone + laptop edits merge record-by-record by `updated_at` timestamp so changes from both devices are preserved cleanly.
- **Secrets never leave your device:** Optional read-only GitHub tokens are stored per-user locally and automatically stripped from Drive sync snapshots and JSON backups.
- **All 19 modules included:** Overview Dashboard (with 12-week heatmap & streaks), Activities (with click-through filters), Time Tracker (Pomodoro/Stopwatch + mini pill), Tasks (List/Kanban), Projects (`AUTO_TASKS` progress), Goals (with delta check-ins), Learning (`+1 Unit`), Skills (`+1h Practice`), Notion-style Knowledge Base (`/` slash menu, 5 templates, interactive checkboxes, toggles, callouts, tables, `[[wiki links]]`, backlinks, favorites), Achievements Timeline, Analytics (`7D/30D/90D`), Reports, Google/GitHub Integrations, Backup/Restore (diff preview + pre-restore safety copy), Formula-Safe CSV Import/Export, Custom Categories (`CORE` protection), Global Search (`Ctrl+K`), Settings & Redacted Logs.
- **Clean branding & themes:** No `DEV`, `LIVE`, or `PHASE` badges. Full **System Default / Dark / Light** theme switcher.

## Run Locally
```powershell
node patprs-v3/dev/localServer.js
```
Then open **`http://localhost:3100`**.

## Enable Real Google Sign-In & Drive Sync (~2 minutes)
1. Go to [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Enable **Google Drive API**.
3. Create an **OAuth 2.0 Client ID** → Application type: **Web application**.
4. Under **Authorized JavaScript origins**, add `http://localhost:3100` (and your live HTTPS URL when deployed).
5. Copy the **Client ID** (`xxxx.apps.googleusercontent.com` — this is a **public** identifier; never put a Client Secret in frontend code) and paste it into:
   - `patprs-v3/web/config.js` (`GOOGLE_CLIENT_ID`), **or**
   - directly inside the app's Sign-In / Settings screen.

## Run Automated QA
```powershell
node patprs-v3/dev/syncWebToAndroid.js
node patprs-v3/dev/verifyV3.js
```

## Android Notes
- The v3 Android project lives in `patprs-v3/android/` with a separate package ID (`com.hackerg.patprs.v3`) so it can coexist safely beside v2 while testing.
- Note: Google's OAuth 2.0 policy blocks web OAuth popups inside embedded WebViews (`disallowed_useragent`). For seamless Google Sign-In on Android, host `patprs-v3/web/` over HTTPS (e.g., GitHub Pages / Firebase Hosting) and install it as a PWA from Chrome or wrap it with a Chrome Trusted Web Activity / native Credential Manager before replacing v2.
