<!-- © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS

**Personal Activity Tracking & Progress Reporting System** — *Built by **HackerG***

[![Release](https://img.shields.io/github/v/release/HackerG3121/PATPRS?label=release&color=10b981&style=flat-square)](https://github.com/HackerG3121/PATPRS/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/HackerG3121/PATPRS/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/HackerG3121/PATPRS/actions)
[![Platform](<https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Linux%20%7C%20Android-06b6d4?style=flat-square>)](#download)
[![License](https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square)](LICENSE)

---

## Download

| Platform          | Package                                                                                                                                      | Download                                                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Android** | `PATPRS-v3.12.0-android.apk` (Android 7.0–15+, **all-in-one Google Sign-In** for Drive + Calendar + Gmail, edge-to-edge safe insets, daily & weekly email reports, adaptive GitHub heatmap, landscape Focus Mode, 3h reminders, Widget) | [**Download APK**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.12.0/android/PATPRS-v3.12.0-android.apk) |
| **Windows** | **Single all-in-one `PATPRS-Setup.exe`** (`v3.12.0`, Python Setup style — **Install, Modify, Repair & Uninstall** + first-time-only mode choice & instant reopen) | [**Download PATPRS-Setup.exe**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.12.0/windows/PATPRS-Setup.exe) |
| **Linux (Ubuntu & Kali)** | **Universal Debian `.deb`** (`Architecture: all`, `126 KB`) + **portable `.tar.gz`** (`zenity`/Tkinter first-run mode choice, Chromium/Chrome `--app` window, Node/Python3 offline server) | [**Download .deb**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.12.0/linux/PATPRS-v3.12.0-linux-all.deb) · [**Download .tar.gz**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.12.0/linux/PATPRS-v3.12.0-linux.tar.gz) |
| **Web App** | Self-hosted static app (`web-app/web/`) — live on GitHub Pages                                                                               | [**Open Web App**](https://hackerg3121.github.io/PATPRS/) · [**Web Guide**](web-app/README.md)                                                                                                                   |

All versions ordered by release: [**`releases/`**](releases/README.md) · [**GitHub Releases →**](https://github.com/HackerG3121/PATPRS/releases)

---

## What Is PATPRS?

PATPRS is a personal productivity and digital activity workspace built to bring your daily focus, tasks, projects, goals, learning, skills, knowledge base, achievements, analytics, reports, and **Google Calendar** into one unified app — available across **Web**, **Windows**, and **Android**.

- **Web App (`web-app/`)** — Pure self-hosted static web app (zero Google Apps Script dependency). Host on any static server with optional **all-in-one Sign in with Google** (`drive.file` + `calendar.events` + `calendar.calendarlist.readonly` + `gmail.send`) and full **Local Database** offline mode.
- **Windows App (`windows-app/`)** — Single all-in-one **`PATPRS-Setup.exe`** (`Install / Modify / Repair / Uninstall`), first-time-only mode picker, system tray launcher, and custom shield-pulse icon.
- **Linux App (`linux-app/`)** — Universal Debian `.deb` (`Architecture: all`) and portable `.tar.gz` for **Ubuntu**, **Kali Linux**, and Debian derivatives (with Node.js / built-in Python 3 offline server and `.desktop` menu integration).
- **Android App (`android-app/`)** — Native Kotlin/Gradle WebView wrapper (`API 24–35`) with Android 15 edge-to-edge safe insets, all-in-one native Google Sign-In, recurring check-in notifications, home-screen widget, app shortcuts, and landscape Focus Mode.

---

## Why PATPRS?

- **You own the data:** Runs client-side with zero central database. Optional Google OAuth stores your data strictly inside **your own Google Drive** (`PATPRS Data/patprs_v3_database.json`).
- **Two-way Google Calendar:** Pulls events and meetings from all your Google Calendars (automatically excluding **Birthdays & Holidays**) and lets you save new events and meetings straight back to Google Calendar.
- **Adaptive GitHub Heatmap:** Shows **4 months** edge-to-edge in portrait and a full **1 year** edge-to-edge in landscape/desktop, starting from your first login year.
- **Privacy first:** Zero HTML string injection, formula-safe exports, redacted logs, least-privilege scopes, and zero background telemetry.

---

## Core Modules

| Area | Modules |
| --- | --- |
| **Workspace** | Overview Dashboard (adaptive GitHub heatmap & streaks), Activity Manager, Time Tracker (Reverse Countdown & Stopwatch + landscape Focus Mode), **Google Calendar** (`Upcoming` / `Today` / `Past 7 Days` + create events), Task Manager (List & Kanban) |
| **Growth** | Project Manager, Goal Manager (check-in history), Learning Tracker, Skill Development Tracker |
| **Insights** | Notion-style Knowledge Base (slash menu, templates, interactive checklists, toggles, callouts, `[[wiki links]]`, backlinks), Achievement Timeline, Interactive Analytics, Weekly Reports |
| **System** | Google Drive / Calendar / GitHub Integrations, Backup & Restore, CSV/JSON Import & Export, Custom Categories, Global Search (`Ctrl+K`), Settings (Dark/Light theme & check-in reminders) |

---

## Project Layout

```text
PATPRS/
├── web-app/        # Self-hosted static web app (single source of truth)
├── windows-app/    # Windows single-EXE installer wizard & system tray launcher
├── linux-app/      # Ubuntu / Kali / Debian .deb & portable .tar.gz app
├── android-app/    # Kotlin/Gradle Android project (API 24–35) & final APK
├── releases/       # Version-ordered Windows, Linux & Android builds
├── assets/         # Brand PNG (120/256/512) & SVG shield-pulse logos
├── dev/            # Dev tools (localServer.js, syncWebToAndroid.js, verifyV3.js)
├── docs/           # ARCHITECTURE.md, VERSIONS.md, PROJECT_PLAN.md
└── archive-v2/     # Archived legacy v2 files (historical reference only)
```

---

## Developer Quick Commands
```bash
node dev/localServer.js                  # Run web app locally at http://localhost:3100
node dev/syncWebToAndroid.js             # Sync web-app/web/ -> android-app assets
node dev/verifyV3.js                     # Run all 17 automated QA & security checks
python3 linux-app/build-deb.py 3.12.0    # Build Linux .deb & portable .tar.gz
```
```powershell
powershell -ExecutionPolicy Bypass -File windows-app\build-all-exe.ps1 -Version 3.12.0
```

---

## Documentation
- [**System Architecture**](docs/ARCHITECTURE.md)
- [**Versions & Live Links**](docs/VERSIONS.md)
- [**Changelog**](CHANGELOG.md) · [**Contributing**](CONTRIBUTING.md) · [**Security**](SECURITY.md) · [**License (MIT)**](LICENSE)
- Platform guides: [**Web App**](web-app/README.md) · [**Windows App**](windows-app/README.md) · [**Linux App**](linux-app/README.md) · [**Android App**](android-app/README.md)
- Folder guides: [**Dev Tools**](dev/README.md) · [**Assets**](assets/README.md) · [**Legacy Archive**](archive-v2/README.md)

---

<sub>© 2026 **HackerG** · PATPRS v3.12.0</sub>
