<!-- © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — System Architecture (`v3.9.1`)

**PATPRS** (*Personal Activity Tracking & Progress Reporting System*) is a zero-backend, privacy-first personal productivity suite running identically across **Web**, **Windows**, and **Android**.

---

## High-Level Architecture

```text
┌────────────────────────────────────────────────────────────────────┐
│                       Client Apps (Shared UI)                      │
│  ┌───────────────┐   ┌──────────────────┐   ┌───────────────────┐  │
│  │   Web App     │   │   Windows App    │   │   Android App     │  │
│  │  web-app/web/ │   │  windows-app/    │   │  android-app/     │  │
│  │ (HTML/CSS/JS) │   │ (Tray + Win32)   │   │ (Kotlin WebView)  │  │
│  └───────┬───────┘   └────────┬─────────┘   └─────────┬─────────┘  │
└──────────┼────────────────────┼───────────────────────┼────────────┘
           │                    │                       │
           ▼                    ▼                       ▼
   ┌──────────────────────────────────────────────────────────┐
   │             Per-User Local Storage Database              │
   │          `patprs_u_<googleSub>_db` (isolated)            │
   └────────────────────────────┬─────────────────────────────┘
                                │ (Optional Google Sign-In)
          ┌─────────────────────┴─────────────────────┐
          ▼                                           ▼
┌────────────────────────────┐         ┌──────────────────────────────┐
│     Google Drive API v3    │         │   Google Calendar API v3     │
│  Scope: `drive.file`       │         │  Scopes: `calendar.events`   │
│  PATPRS Data/              │         │  + `calendarlist.readonly`   │
│   patprs_v3_database.json  │         │  (excludes Birthdays/Hols)   │
└────────────────────────────┘         └──────────────────────────────┘
```

---

## Developer Guide — Where Everything Lives

| Folder | Responsibility |
| --- | --- |
| `web-app/web/` | Single source of truth for UI, modules, sync engines, and themes |
| `windows-app/` | Native Windows launcher (`PATPRS.exe` / `launch-patprs.ps1`), installer/uninstaller, icon |
| `android-app/` | Kotlin/Gradle Android shell (`MainActivity.kt`, reminders, widget, shortcuts) |
| `releases/` | Versioned downloadable binaries (`releases/vX.Y.Z/{windows,android}/`) |
| `dev/` | `localServer.js` (port `3100`), `syncWebToAndroid.js`, `verifyV3.js` (**16 QA checks**) |
| `assets/` | Brand PNG (`120/256/512`) and SVG shield-pulse logos |
| `docs/` | `ARCHITECTURE.md`, `VERSIONS.md`, `PROJECT_PLAN.md` |
| `archive-v2/` | Legacy v2 archive (kept for historical reference only) |

---

## Security & Privacy Design
- **Zero central database:** Each user's data lives strictly inside their own device or their own Google Drive (`drive.file`).
- **Two-way Google Calendar (least privilege):** `calendar.events` + `calendar.calendarlist.readonly` — skips Birthdays & Holidays automatically; never touches calendar settings or sharing permissions.
- **Zero HTML string injection:** Every DOM node uses `UI.el()` and `textContent`; external URLs validated via `Security.isSafeHttpUrl()`.
- **Formula-injection & secret protection:** CSV exports neutralize `= + - @`; logs redact tokens and emails; local GitHub PATs never leave the device.
- **Strict account isolation:** Every user's storage is namespaced by `patprs_u_<googleSub>_db`.
