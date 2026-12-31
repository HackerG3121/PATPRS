<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — System Architecture (`v3.15.0`)

**PATPRS** (*Personal Activity Tracking & Progress Reporting System*) is a zero-backend, privacy-first personal productivity suite running identically across **Web**, **Windows**, **Linux (Ubuntu & Kali)**, and **Android**.

---

## High-Level Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Client Apps (Shared UI)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │   Web App    │  │ Windows App  │  │  Linux App   │  │  Android App  │  │
│  │ web-app/web/ │  │ windows-app/ │  │  linux-app/  │  │  android-app/ │  │
│  │ HTML/CSS/JS  │  │ Setup EXE +  │  │ .deb + tar   │  │ Kotlin/WebView│  │
│  │              │  │ Tray Launcher│  │ Ubuntu/Kali  │  │ API 24–35     │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └───────┬───────┘  │
└─────────┼─────────────────┼─────────────────┼──────────────────┼──────────┘
          │                 │                 │                  │
          ▼                 ▼                 ▼                  ▼
     ┌────────────────────────────────────────────────────────────────┐
     │            Per-User Isolated Local Storage Layer               │
     │   Records:    `patprs_u_<googleSub>_db` (localStorage)         │
     │   Blobs ≤5MB: `patprs_files_v1` (IndexedDB, key `sub:fileId`)  │
     └──────────────────────────────┬─────────────────────────────────┘
                                    │ (All-in-One Google Sign-In)
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
┌───────────────────┐  ┌──────────────────────────┐  ┌──────────────────┐
│  Google Drive v3  │  │    Google Calendar v3    │  │     Gmail v1     │
│  `drive.file`     │  │  `calendar.events` +     │  │   `gmail.send`   │
│  PATPRS Data/     │  │  `calendarlist.readonly` │  │  (Daily/Weekly   │
│  patprs_v3_*.json │  │  (no Birthdays/Holidays) │  │  Email Reports)  │
└───────────────────┘  └──────────────────────────┘  └──────────────────┘
```

---

## Developer Guide — Where Everything Lives

| Folder | Responsibility |
| --- | --- |
| [`web-app/web/`](../web-app/README.md) | Single source of truth for UI, modules, IndexedDB file storage, sync engines & themes |
| [`windows-app/`](../windows-app/README.md) | Single all-in-one `PATPRS-Setup.exe` wizard (`Install/Modify/Repair/Uninstall`) & system tray launcher |
| [`linux-app/`](../linux-app/README.md) | Ubuntu / Kali / Debian `.deb` & portable `.tar.gz` launcher, `.desktop` entry & pure-Python builder |
| [`android-app/`](../android-app/README.md) | Kotlin/Gradle Android shell (`MainActivity.kt`, edge-to-edge insets, `FileProvider`, notifications, widget, shortcuts) |
| [`releases/`](../releases/README.md) | Versioned downloadable builds (`releases/vX.Y.Z/{windows,linux,android}/`) |
| [`dev/`](../dev/README.md) | `localServer.js` (port `3100`), `syncWebToAndroid.js`, `verifyV3.js` (**18 QA checks**), `bumpVersion.js` |
| [`assets/`](../assets/README.md) | Brand PNG (`120/256/512`) and SVG shield-pulse logos |
| [`docs/`](README.md) | `README.md`, `ARCHITECTURE.md`, `VERSIONS.md`, `PROJECT_PLAN.md` |
| [`archive-v2/`](../archive-v2/README.md) | Legacy v2 archive (kept for historical reference only) |

---

## Unified Auth, Attachments & Persistence Model
1. **Two clean start modes:** **Sign in with Google** (cross-device sync) or **Local Database** (this device only).
2. **All-in-one Google OAuth:** Requests `openid email profile`, `drive.file`, `calendar.events`, `calendar.calendarlist.readonly`, and `gmail.send` in **one single consent prompt** (with graceful Drive-only fallback on Android if optional APIs aren't enabled yet).
3. **5 MB local file attachments (`files.js`):** Activities and Projects save lightweight metadata in `attachments_json` while storing binary blobs per-user in **IndexedDB** (`patprs_files_v1`), keeping `localStorage` and Drive sync fast. On Android, `MainActivity.kt` handles multi-file selection and opens files via `FileProvider`.
4. **Offline dark dashboard PDF reports (`reportPdf.js`):** Zero-dependency A4 PDF generator (`%PDF-1.4`) renders dark cards, target bar, KPI tiles, vector bar & doughnut charts, and paginated tables; attached automatically inside Gmail `multipart/mixed` emails (and Android `shareEmailWithPdf` intents) alongside the classic plain-text format.
5. **First-time-only mode choice:** Web (`localStorage`), Windows (`%LOCALAPPDATA%\PATPRS\config.json`), and Linux (`~/.config/patprs/config.json`) remember your chosen mode and launch straight into your workspace on every subsequent open.
6. **Auto-recovery:** HTTP `404` resets stale Drive `fileId`/`folderId`; Android calls `GoogleAuthUtil.clearToken()` before refreshing expired tokens to avoid `401` loops.

---

## Security & Privacy Design
- **Zero central database:** Each user's data lives strictly inside their own device or their own Google Drive (`drive.file`).
- **Zero HTML string injection:** Every DOM node uses `UI.el()` and `textContent`; external URLs validated via `Security.isSafeHttpUrl()`.
- **Safe attachments:** 5 MB cap, strict allowlist (PDF, images, docs, spreadsheets, slides, TXT/MD/CSV, ZIP), dangerous extensions blocked (`.html`, `.svg`, `.js`, `.exe`, `.bat`, `.sh`, `.ps1`, `.apk`).
- **Formula-injection & secret protection:** CSV exports neutralize `= + - @`; logs redact tokens and emails; local GitHub PATs never leave the device.
- **Strict account isolation:** Every user's `localStorage` is namespaced by `patprs_u_<googleSub>_db`, IndexedDB blobs by `<googleSub>:<fileId>`, and **Delete Account** wipes both cleanly.
