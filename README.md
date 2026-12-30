# PATPRS

**Personal Activity Tracking & Progress Reporting System**

[![Release](https://img.shields.io/github/v/release/HackerG3121/PATPRS?label=release&color=10b981&style=flat-square)](https://github.com/HackerG3121/PATPRS/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/HackerG3121/PATPRS/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/HackerG3121/PATPRS/actions)
[![Platform](<https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Android-06b6d4?style=flat-square>)](#download)
[![License](https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square)](LICENSE)

---

## Download

| Platform          | Package                                                                                                               | Download                                                                                                                                                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Android** | `PATPRS-v3.3.0-android.apk` (`4.1 MB`, Android 7.0+, Google Sign-In, 3h reminders, Home-Screen Widget, landscape) | [**Download APK**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.3.0/android/PATPRS-v3.3.0-android.apk)                                                                                                                  |
| **Windows** | `PATPRS-v3.3.0-windows.zip` & `.exe` installer/uninstaller (Launcher, System Tray & Desktop Monitor)              | [**Download ZIP**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.3.0/windows/PATPRS-v3.3.0-windows.zip) · [**Setup EXE**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v3.3.0/windows/PATPRS-Setup.exe) |
| **Web App** | Self-hosted static app (`web-app/web/`) — live on GitHub Pages                                                     | [**Open Web App**](https://hackerg3121.github.io/PATPRS/) · [**Hosting Guide**](web-app/README.md)                                                                                                                              |

All versions ordered by release: [**`releases/`**](releases/README.md) · [**GitHub Releases →**](https://github.com/HackerG3121/PATPRS/releases)

---

## What Is PATPRS?

PATPRS is a personal productivity and digital activity management workspace built to bring your daily focus, tasks, projects, goals, learning, skills, knowledge base, achievements, analytics, and reports into one unified app — available across **Web**, **Windows**, and **Android**.

- **Web App (`web-app/web/`)** — Pure self-hosted 19-module static web app (zero Google Apps Script dependency). Host on any server (Nginx, Apache, Caddy, Node, Cloudflare Pages, Netlify, etc.) with optional per-user Google Sign-In (`drive.file`) and full **Try Offline** mode.
- **Windows App (`windows-app/`)** — Lightweight desktop launcher with system tray access and an opt-in, privacy-first **Desktop Monitor** that tracks active foreground app time without capturing keystrokes or screenshots.
- **Android App (`android-app/`)** — Ready-to-install mobile app built for everyday phone use, with full mobile navigation, dark/light themes, and offline-first storage.

---

## Why PATPRS?

- **You own the server and the data:** Runs directly from your own server with no vendor lock-in and no third-party hosted script backend.
- **All-in-one instead of scattered apps:** Completed tasks roll into project progress, timer sessions log straight into activities, and analytics reflect your real work automatically.
- **Per-user privacy:** Optional Google OAuth 2.0 (`drive.file`) stores each user's data strictly inside **their own Google Drive** (`PATPRS Data/patprs_v3_database.json`) — never inside a shared database.
- **No subscriptions or heavy frameworks:** Built cleanly with standard HTML5, CSS3, vanilla JavaScript, Chart.js, and lightweight native wrappers.
- **Privacy first:** Manual dashboard entry, read-only on-demand integrations, zero fake metrics, redacted logs, formula-safe exports, and an opt-in Desktop Monitor that skips sensitive keywords and never sends background telemetry.

---

## Core Modules

| Area                | Modules                                                                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Workspace** | Overview Dashboard (12-week heatmap & streaks), Activity Manager, Time Tracker (Pomodoro & Stopwatch), Desktop Monitor, Task Manager (List & Kanban)                                               |
| **Growth**    | Project Manager, Goal Manager (check-in history), Learning Tracker, Skill Development Tracker                                                                                                      |
| **Insights**  | Notion-style Knowledge Base (slash menu, templates, interactive checklists, toggles, callouts, tables, `[[wiki links]]`, backlinks), Achievement Timeline, Interactive Analytics, Weekly Reports |
| **System**    | Google & GitHub Integrations, Backup & Restore, CSV/JSON Import & Export, Custom Categories, Global Search (`Ctrl+K`), Settings                                                                  |

---

## Project Layout

```text
PATPRS/
├── web-app/        # Pure self-hosted static web app (no Google Apps Script)
├── windows-app/    # Windows desktop launcher, icon, and Desktop Monitor
├── android-app/    # Android project and PATPRS-v3-final.apk
├── releases/       # Packaged downloadable app bundles
├── ARCHITECTURE.md # System architecture overview
└── PROJECT_PLAN.md # Design roadmap and planning notes
```
