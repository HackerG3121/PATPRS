# PATPRS

**Personal Activity Tracking & Progress Reporting System**

[![Release](https://img.shields.io/github/v/release/HackerG3121/PATPRS?label=release&color=10b981&style=flat-square)](https://github.com/HackerG3121/PATPRS/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/HackerG3121/PATPRS/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/HackerG3121/PATPRS/actions)
[![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Android-06b6d4?style=flat-square)](#download)
[![License](https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square)](LICENSE)

---

## Download

| Platform | Package | Download |
| --- | --- | --- |
| **Android** | `PATPRS-v3-final.apk` (`3.5 MB`, Android 7.0+, no Developer Mode needed) | [**Download APK**](https://github.com/HackerG3121/PATPRS/raw/main/android-app/PATPRS-v3-final.apk) |
| **Windows** | `PATPRS-v3.0.4-windows.zip` (Launcher, System Tray & Desktop Monitor) | [**Download Windows App**](https://github.com/HackerG3121/PATPRS/raw/main/releases/PATPRS-v3.0.4-windows.zip) |
| **Web App** | Always up to date (Sign in with Google or Try Offline) | [**Open Web App**](https://script.google.com/macros/s/AKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ/exec) |

All versions & release files: [**GitHub Releases →**](https://github.com/HackerG3121/PATPRS/releases)

---

## What Is PATPRS?

PATPRS is a personal productivity and digital activity management workspace built to bring your daily focus, tasks, projects, goals, learning, skills, knowledge base, achievements, analytics, and reports into one unified app — available across **Web**, **Windows**, and **Android**.

- **Web App (`web-app/`)** — Full 19-module workspace with **Sign in with Google** and **Try Offline**, dark/light themes, interactive charts, and per-user Google Drive storage.
- **Windows App (`windows-app/`)** — Lightweight desktop launcher with system tray access and an opt-in, privacy-first **Desktop Monitor** that tracks active foreground app time without capturing keystrokes or screenshots.
- **Android App (`android-app/`)** — Ready-to-install mobile app built for everyday phone use, with **Sign in with Google**, **Try Offline**, and full mobile navigation.

---

## Why PATPRS?

- **All-in-one instead of scattered apps:** Completed tasks roll into project progress, timer sessions log straight into activities, and analytics reflect your real work automatically.
- **Your data belongs strictly to you:** When you sign in with Google, your data is stored privately inside **your own Google Drive** (`PATPRS Data/patprs_v3_database.json`) — never inside a shared database.
- **No subscriptions or heavy frameworks:** Built cleanly with standard HTML5, CSS3, vanilla JavaScript, Chart.js, Google Drive APIs, and lightweight native wrappers.
- **Privacy first:** Manual dashboard entry, read-only on-demand integrations, zero fake metrics, redacted logs, formula-safe exports, and an opt-in Desktop Monitor that skips sensitive keywords and never sends background telemetry.
- **Clean, focused design:** Dark and Light themes, a custom shield-pulse identity, responsive desktop and mobile layouts, and Notion-style structured notes.

---

## Core Modules

| Area | Modules |
| --- | --- |
| **Workspace** | Overview Dashboard (12-week heatmap & streaks), Activity Manager, Time Tracker (Pomodoro & Stopwatch), Desktop Monitor, Task Manager (List & Kanban) |
| **Growth** | Project Manager, Goal Manager (check-in history), Learning Tracker, Skill Development Tracker |
| **Insights** | Notion-style Knowledge Base (slash menu, templates, interactive checklists, toggles, callouts, tables, `[[wiki links]]`, backlinks), Achievement Timeline, Interactive Analytics, Weekly Reports |
| **System** | Google & GitHub Integrations, Backup & Restore, CSV/JSON Import & Export, Custom Categories, Global Search (`Ctrl+K`), Settings |

---

## Project Layout

```text
PATPRS/
├── web-app/        # Web frontend and Google Apps Script backend
├── windows-app/    # Windows desktop launcher, icon, and Desktop Monitor
├── android-app/    # Android project and PATPRS-v3-final.apk
├── releases/       # Packaged downloadable app bundles
├── ARCHITECTURE.md # System architecture overview
└── PROJECT_PLAN.md # Design roadmap and planning notes
```
