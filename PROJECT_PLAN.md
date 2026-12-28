# PATPRS 2.0 — Project Plan & Phased Implementation Roadmap

**Personal Activity Tracking & Progress Reporting System**  
**Workspace:** `d:\Projects\PATPRS` (inspected — currently clean/empty, ready for Phase 1)  
**Companion Doc:** [ARCHITECTURE.md](file:///d:/Projects/PATPRS/ARCHITECTURE.md)  
**Status:** Planning Complete — Waiting for Your Approval Before Writing Code

---

## 1. Project Goals & Ground Rules

### Objective
Build a clean, fast, zero-cost personal productivity and digital activity web app using **HTML5, CSS3, JavaScript, Chart.js, Google Apps Script, Google Sheets, Google APIs, and GitHub API** — with a dark hacker-style interface (green, cyan, and subtle blue accents).

### Non-Negotiable Rules
1. **Incremental delivery:** One phase at a time. Each phase ends with a runnable checkpoint and your review before moving forward.
2. **No unnecessary frameworks or paid services:** Pure web standards + free Google Workspace tiers.
3. **Single automation only:** Monday 8:00 AM (`Asia/Kolkata`) weekly report emailed via Gmail (`MailApp` send-only). Daily reports, monthly reports, reminders, and all other scheduled triggers stay disabled.
4. **Interactive dashboard input first:** Activities are entered inside PATPRS 2.0 (no Google Forms).
5. **Read-only, on-demand integrations:** Google and GitHub sync only run when you click **Sync Now**.
6. **Zero invented data:** Empty charts and clear empty states instead of fake demo activity.
7. **Data preservation & safety:** Soft deletes, non-destructive migrations, pre-restore safety backups, strict input validation, secret redaction, and tokens kept strictly in `PropertiesService`.
8. **Explicit approval gate:** No deployment, OAuth authorization, or external account connections happen without your approval.

---

## 2. How We Will Work Together (Mentor Approach)

For every phase, I will:
1. Briefly explain **what** we are building and **why** in plain language.
2. Write clean, modular, commented code only for that phase.
3. Provide a clear **Manual Verification Checklist** so you can test every feature on real empty/self-entered data.
4. Pause and wait for your green light before starting the next phase.

---

## 3. Phased Implementation Roadmap (8 Focused Phases)

```mermaid
flowchart LR
    P0["Phase 0\nArchitecture\n(Complete)"] --> P1["Phase 1\nFoundation & Shell\n+ Categories/Settings"]
    P1 --> P2["Phase 2\nCore Tracking\n(Activity, Timer, Tasks)"]
    P2 --> P3["Phase 3\nPlanning & Growth\n(Projects, Goals, Learn, Skills)"]
    P3 --> P4["Phase 4\nKnowledge, Timeline\n& Global Search"]
    P4 --> P5["Phase 5\nDashboard, Analytics\n& Chart.js"]
    P5 --> P6["Phase 6\nWeekly Report &\nSingle Monday Trigger"]
    P6 --> P7["Phase 7\nGoogle & GitHub\nOn-Demand Sync"]
    P7 --> P8["Phase 8\nBackup, Import/Export\n& Hardening"]
```

---

### Phase 0 — Inspection & Architecture *(Current Phase — Complete)*
- **Deliverables:** Workspace inspection, [ARCHITECTURE.md](file:///d:/Projects/PATPRS/ARCHITECTURE.md), [PROJECT_PLAN.md](file:///d:/Projects/PATPRS/PROJECT_PLAN.md).
- **No application code written yet.**
- **Gate to exit:** Your review and approval of architecture, schema, folder layout, and open decisions (Section 5 below).

---

### Phase 1 — Core Backend Foundation & Dark UI Shell
- **Modules Delivered:** `#17 Custom Categories` (foundation), `#19 Settings` (base prefs & app log viewer), plus SPA shell for all 19 nav entries.
- **What we build:**
  - `src/appsscript.json` (starting with **minimal Core scopes** only)
  - Backend core: `constants.gs`, `env.gs`, `bootstrap.gs` (creates all 16 sheet tabs with frozen headers & plain-text ISO date formatting), `repository.gs` (batch CRUD + `LockService` + soft-delete), `cache.gs`, `validator.gs`, `security.gs` (formula guard + redaction), `logger.gs`, `errors.gs`, `router.gs`, `webApp.gs`
  - Initial `categoryService.gs` & `settingsService.gs`
  - Frontend shell: `index.html`, dark hacker-style CSS tokens & responsive layout (`tokens.html`, `layout.html`, `components.html`), collapsible sidebar + mobile drawer, API wrapper (`api.html`), client router (`router.html`), toast/modal/table components, and safe DOM helpers (`utils.html`)
  - Views for **Custom Categories** and **Settings**
  - `.gitignore`, `.claspignore`, and beginner-friendly `README.md`
- **Verification Checklist:**
  - Running `bootstrapDatabase()` creates all 16 tabs safely and running it a second time makes **zero duplicate tabs or overwrites**.
  - Web app renders dark theme cleanly on desktop and mobile widths.
  - Adding/editing/archiving a custom category persists across browser refreshes.
  - Entering `=SUM(1,1)` in a text field stores safely as escaped text, not a live formula.
- **Beginner Concept You'll Learn:** How `google.script.run` bridges frontend JS to backend Apps Script, and why batching Sheets calls beats reading one cell at a time.

---

### Phase 2 — Core Daily Tracking Modules
- **Modules Delivered:** `#2 Activity Manager`, `#3 Time Tracker`, `#4 Task Manager`.
- **What we build:**
  - `activityService.gs`, `timeTrackerService.gs`, `taskService.gs`
  - `activitiesView.html`: Quick-add modal, filters (date range, type, category, source), search, soft archive, duration calculator
  - `timeTrackerView.html`: Live stopwatch + Pomodoro modes, server-persisted running state (survives browser reloads!), pause/resume, complete -> optionally logs linked activity automatically, manual duration entry
  - `tasksView.html`: List + Kanban status views (`backlog` → `done`), priority badges, due dates, "Start Timer" shortcut, estimate vs actual time rollup
- **Verification Checklist:**
  - Starting a timer, refreshing the page, and resuming keeps exact elapsed time.
  - Completing a task timer creates a linked activity with accurate `duration_minutes` and updates task `actual_minutes`.
  - Invalid inputs (negative durations, bad dates, empty titles) are rejected by the backend with clear messages.
- **Beginner Concept You'll Learn:** Server-persisted state vs browser-only timers, and relational links using IDs in Google Sheets.

---

### Phase 3 — Planning & Personal Growth Modules
- **Modules Delivered:** `#5 Project Manager`, `#6 Goal Manager`, `#7 Learning Tracker`, `#8 Skill Development Tracker`.
- **What we build:**
  - `projectService.gs`, `goalService.gs`, `learningService.gs`, `skillService.gs`
  - `projectsView.html`: Project cards, detail view, manual or auto-calculated progress %, tech stack tags, optional GitHub `owner/repo` field, linked tasks/activities
  - `goalsView.html`: Multi-horizon goals, numeric target bars, `goal_checkins` history log, status flags (`on_track` / `at_risk`)
  - `learningView.html`: Course/book/article tracker, unit completion calculator, linked skill, rating & takeaways
  - `skillsView.html`: Skill matrix, current vs target gap visualization (Chart.js bar/radar preview), practice hours & freshness indicator
- **Verification Checklist:**
  - Moving a linked task to `done` updates `auto_tasks` project progress percentage automatically.
  - Recording a goal check-in updates `current_value` and stores a historical row in `goal_checkins`.
  - Updating learning units recalculates `progress_pct` accurately (0–100%).
- **Beginner Concept You'll Learn:** Derived/computed metrics (source of truth vs calculated rollups).

---

### Phase 4 — Knowledge, Milestones & Global Search
- **Modules Delivered:** `#9 Personal Knowledge Base`, `#10 Achievement Timeline`, `#18 Global Search`.
- **What we build:**
  - `knowledgeService.gs`, `achievementService.gs`, `searchService.gs`
  - `knowledgeView.html`: Safe Markdown editor & rendered preview (strict HTML escaping), tags, pinning, linked skill/project, copy code snippet button
  - `achievementsView.html`: Vertical timeline grouped by year/month, milestone types, evidence URL validation, optional non-intrusive prompt to log an achievement when a project/goal reaches 100%
  - `commandPalette.html` (`Ctrl+K` / `Cmd+K`) + `searchView.html`: Fast cross-module search across titles, descriptions, tags, and KB notes
- **Verification Checklist:**
  - `<script>alert(1)</script>` pasted into a KB note renders harmlessly as plain text.
  - Searching a keyword in `Ctrl+K` surfaces matches from activities, tasks, projects, goals, learning items, skills, KB notes, and achievements with click-to-navigate links.
- **Beginner Concept You'll Learn:** Cross-site scripting (XSS) defense and building safe Markdown rendering from scratch.

---

### Phase 5 — Overview Dashboard & Full Analytics (Chart.js)
- **Modules Delivered:** `#1 Overview Dashboard`, `#11 Analytics`.
- **What we build:**
  - `dashboardService.gs`, `analyticsService.gs`, `scripts/core/charts.html`
  - `dashboardView.html`: Clean executive overview — today's focus time, active timer widget, due/overdue tasks, active projects snapshot, goal progress bars, 7-day trend chart, recent activities, quick-add buttons, honest empty states when database has no entries
  - `analyticsView.html`: Date range picker (7d / 30d / 90d / custom), time-by-category chart, daily focus trend line, focus level breakdown, task completion rate, learning vs coding split, real streak counter calculated strictly from actual logged dates
- **Verification Checklist:**
  - With an empty database, every KPI reads `0` and charts show clean empty-state prompts (zero invented figures).
  - After logging known test rows in the Dev sheet, every total, percentage, and streak matches manual calculation 100%.
  - Charts resize cleanly on desktop, tablet, and mobile.
- **Beginner Concept You'll Learn:** Server-side aggregation vs client-side rendering with Chart.js and configuring responsive dark-mode charts.

---

### Phase 6 — Reports Engine & Single Monday 8:00 AM Automation
- **Modules Delivered:** `#12 Reports` + Single Allowed Scheduled Trigger.
- **What we build:**
  - `reportService.gs`, `automation/weeklyReportTrigger.gs`, `templates/weeklyReportEmail.html`
  - Native GAS `Charts` PNG generator (no third-party image APIs, keeps your data inside Google)
  - Rule-based improvement suggestions engine driven solely by real week-over-week deltas
  - `reportsView.html`: In-app report preview, manual "Send Now" button, `reports_log` history table, **Automation Status Panel** verifying ONLY the single Monday 8:00 AM `Asia/Kolkata` trigger exists (and confirming daily/monthly/reminders are hard-disabled)
  - Scope update in `appsscript.json` (adds `script.send_mail` and `script.scriptapp` only after your approval)
- **Verification Checklist:**
  - In-app preview matches your logged week's numbers identically.
  - Manual test email renders cleanly in Gmail with **inline charts visible** (dark theme, green/cyan/blue accents).
  - Trigger audit confirms **at most 1 trigger** (`runWeeklyReportTrigger`, Monday, 8:00 AM `Asia/Kolkata`).
  - Daily/monthly/reminder triggers do not exist anywhere in the codebase.
- **Beginner Concept You'll Learn:** Why JavaScript charts cannot run inside emails, inline `cid:` images, and least-privilege `MailApp` permissions.

---

### Phase 7 — On-Demand Google & GitHub Integrations (Read-Only)
- **Modules Delivered:** `#13 Google Account Integration`, `#14 GitHub Integration`.
- **What we build:**
  - `googleSyncService.gs`: Read-only on-demand sync for **Google Calendar** events -> `activities` and **Google Tasks** -> `tasks` (with calendar picker, date lookback, and `external_id` deduplication)
  - `githubSyncService.gs`: Read-only on-demand sync via GitHub REST API v3 (commits, PRs, issues, repo metadata -> `activities` / optional `tasks`). Fine-grained PAT stored exclusively in `PropertiesService.getUserProperties()`.
  - `integrationsView.html`: Connection status (masked token last 4 chars only), "Sync Now" buttons, dry-run preview count, scope badges (`READ-ONLY`), disconnect/clear-token button, and recent `sync_logs`
  - `futureIngestStub.gs`: Clean, disabled documentation stub defining the future Windows/Android JSON ingestion format
- **Verification Checklist:**
  - Clicking "Sync Now" twice in a row creates **0 duplicate rows**.
  - Inspecting all 16 sheet tabs, browser Network/Console, and `app_logs` confirms the GitHub token **never appears** anywhere except `UserProperties`.
  - Disconnecting GitHub immediately wipes the stored token.
  - Zero background sync triggers are created.
- **Beginner Concept You'll Learn:** Idempotent synchronization, `external_id` deduplication, and secure secret management with `PropertiesService`.

---

### Phase 8 — Backup/Restore, Import/Export & Final Hardening
- **Modules Delivered:** `#15 Backup and Restore`, `#16 Data Import and Export`, full security/QA pass.
- **What we build:**
  - `backupService.gs`: Drive backup folder creation (`drive.file` scope), timestamped JSON snapshot backups, local JSON download, safe restore with **diff preview + automatic pre-restore safety backup**
  - CSV/JSON single-module export, full JSON workbook export, validated CSV/JSON import with row-by-row error reporting, duplicate mode (`skip` / `update`), and formula-injection sanitization
  - `backupView.html`: Clean UI for backups, restore safety checks, import wizard, and exports
  - Security & QA audit across all 19 modules: verify input validation, XSS escaping, formula guards, error envelopes, log redaction, single-trigger audit, mobile responsiveness, and README documentation
- **Verification Checklist:**
  - Exporting full JSON from Dev sheet and restoring into a fresh test sheet reproduces exact record counts and relationships.
  - Importing a malformed CSV rejects bad rows with clear line numbers without corrupting valid rows.
  - Trigger check confirms still only 1 trigger max.
  - Final production deployment (with your explicit approval) as **Execute as: Me** / **Who has access: Only myself**.
- **Beginner Concept You'll Learn:** Safe disaster recovery, dry-run previews, and defensive import validation.

---

## 4. Future Roadmap (Out of Scope for Initial v2.0 Build)
- **Phase 9 (Future):** Windows desktop activity tracker agent (local window/app duration collector posting signed batches to PATPRS).
- **Phase 10 (Future):** Android digital activity tracker agent (screen-time/app-usage summaries via approved APIs).
- **Database ready today:** `activities.source`, `activities.external_id`, `activities.device_id`, and `meta_json` are already built into Phase 1's schema.

---

## 5. Open Decisions Needed Before Starting Phase 1

Please review both documents and let me know your preferences on these quick items:

1. **Architecture & Schema Approval:** Do the 16 Google Sheets tabs, folder layout, and dark hacker-style color palette look good to you?
2. **Code Sync Workflow:** Would you like to develop locally using **`clasp`** (Google's CLI tool — keeps Git history clean and pushes automatically once you authorize it later) or prefer **manual copy/paste** into the Apps Script editor?
3. **Weekly Report Scope (for Phase 6 planning):** Do you confirm we should use **native Google Apps Script Charts (`cid:` inline PNGs)** for the Monday 8:00 AM Gmail report so your data never leaves Google?
4. **Google Sync Scope (for Phase 7 planning):** Starting with **Google Calendar (read-only)** + **Google Tasks (read-only)** covers most personal productivity needs — any other read-only Google API you'd want included later (e.g., Drive recent files metadata)?

Once you confirm (or share any tweaks), I will begin **Phase 1** only and wait for your check-in before moving to Phase 2!
