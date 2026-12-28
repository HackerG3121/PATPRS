# PATPRS 2.0 — Personal Activity Tracking & Progress Reporting System

A zero-cost, single-user, mobile-first personal productivity web application built with **HTML5, CSS3, vanilla JavaScript, Chart.js, Google Apps Script, and Google Sheets**.

- Architecture & schema: [ARCHITECTURE.md](ARCHITECTURE.md)
- Phased roadmap: [PROJECT_PLAN.md](PROJECT_PLAN.md)
- Current status: **v2.0.0 — All 19 of 19 Modules Implemented**

---

## All 19 Modules Included
| # | Module | Highlights |
| :-: | :--- | :--- |
| 1 | Overview Dashboard | Live KPIs, daily focus bar, real streak, 7-day chart, active goals & priority tasks |
| 2 | Activity Manager | Quick-log bottom sheet, type chips, focus level, 1–5 rating, tags, archive/restore |
| 3 | Time Tracker | Server-persisted Pomodoro & Stopwatch SVG ring, pause/resume, auto-log to Activity |
| 4 | Task Manager | List & mobile swipeable Kanban, overdue alerts, `Time` launch, actual_minutes rollup |
| 5 | Project Manager | Manual or `auto_tasks` progress %, tech stack, `owner/repo` link, time rollup |
| 6 | Goal Manager | Multi-horizon goals, progress bars, Check-In snapshots with delta history |
| 7 | Learning Tracker | Courses/books/docs/videos, one-tap `+1 Unit`, auto-completion at 100% |
| 8 | Skill Development | Current vs target bar with cyan marker, auto bands, one-tap `+1h Practice` |
| 9 | Personal Knowledge Base | XSS-safe DOM Markdown preview, pinned notes, fenced code Copy buttons |
| 10 | Achievement Timeline | Glowing vertical timeline grouped by month (`YYYY-MM`), evidence URL validation |
| 11 | Analytics | `7D / 30D / 90D` Chart.js charts (with offline SVG fallback), real streak & ratios |
| 12 | Reports | Native GAS `Charts` inline PNG email charts, rule-based suggestions, single Monday 8 AM IST trigger |
| 13 | Google Account Integration | On-demand, read-only Calendar (`calendar.readonly`) & Tasks (`tasks.readonly`) sync |
| 14 | GitHub Integration | On-demand, read-only REST API sync; PAT stored only in `UserProperties` |
| 15 | Backup and Restore | Drive `drive.file` snapshots + local download + dry-run diff preview & pre-restore safety backup |
| 16 | Data Import and Export | Formula-safe CSV/JSON export & validated import with row-level error report |
| 17 | Custom Categories | Scoped categories, hex color picker, allowlisted icons, `CORE` delete protection |
| 18 | Global Search | `Ctrl+K` Command Palette + full search results page across all 8 data modules |
| 19 | Settings | Preferences, 16-table schema health + bootstrap, automation audit, redacted logs |

---

## Security & Automation Guarantees
- **Single automation only:** `runWeeklyReportTrigger` — Every Monday, 8:00 AM (`Asia/Kolkata`). Daily reports, monthly reports, reminders, and automatic background sync remain hard-disabled.
- **Least-privilege OAuth scopes (`src/appsscript.json`):** `spreadsheets`, `drive.file`, `script.send_mail`, `script.scriptapp`, `script.external_request`, `calendar.readonly`, `tasks.readonly`.
- **Zero secrets in Sheets or Git:** GitHub PAT lives strictly in `PropertiesService.getUserProperties()`.
- **Formula & XSS protection:** Neutralizes `= + - @` on sheet/CSV writes; zero raw HTML injection in KB Markdown or views.
- **Single-user deployment:** Always deploy as **Execute as: Me** and **Who has access: Only myself**.
- **Zero invented data:** Empty databases display `0` and clean empty states.

---

## Local Preview (No Google Account Needed)
```powershell
node dev/localServer.js
```
Open **http://localhost:3000** (in-memory mock Google Sheet; excluded from Apps Script deployment via `.claspignore`).

---

## Android App (`android/` — Dual-Mode: Offline + Live Cloud)
Builds a standalone Android APK containing **all 19 modules** backed by persistent on-device `localStorage` **plus** a top-right **`LOCAL ▾` / `CLOUD ▾`** switcher to load your live Google Sheets Web App anytime.

1. Refresh the offline bundle after any web edit:
   ```powershell
   node dev/buildAndroidAssets.js
   ```
2. Open `d:\Projects\PATPRS\android` in **Android Studio** (or build via Gradle `assembleDebug`).
   - Built APK path: `android/app/build/outputs/apk/debug/app-debug.apk`
   - Includes native file picker (Restore/Import), native Share sheet (Backup/CSV export), dark status/nav bars, and custom `>_` launcher icon.
   - Excluded from Google Apps Script deployment via `.claspignore`.

---

## Deploying to Google Apps Script (When You Approve)
1. Create a Google Sheet named `PATPRS 2.0 - DEV` (test there before `PROD`).
2. Open **Extensions → Apps Script**.
3. Copy `src/` contents into Apps Script (or push with `clasp` using `"rootDir": "src"` in a git-ignored `.clasp.json`).
4. Paste `src/appsscript.json` into the manifest file in Project Settings.
5. Run `bootstrapDatabase()` once to initialize all **16 tabs** safely.
6. Optional: Enable Google Tasks Advanced Service (v1) if using Google Tasks sync.
7. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Only myself`
8. Open **Reports** → verify **Automation Policy** → click **Enable Monday 8 AM IST** only when ready.
