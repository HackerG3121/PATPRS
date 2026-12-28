# PATPRS 2.0 — Technical Architecture

**Personal Activity Tracking & Progress Reporting System**
**Status:** Architecture Draft (Awaiting Approval — No Application Code Written Yet)
**Timezone Standard:** `Asia/Kolkata` (IST, UTC+05:30)

---

## 1. Architecture Philosophy & Beginner-Friendly Decisions

PATPRS 2.0 is designed as a **zero-cost, single-user, privacy-first personal operating system** built entirely on free Google infrastructure and standard web technologies (HTML5, CSS3, vanilla JavaScript, Chart.js).

Before diving into diagrams and tables, here are the most important architectural decisions and **why** we made them:

| Decision                             | What We Chose                                                                             | Why (Beginner-Friendly Explanation)                                                                                                                                                                                                                                                                                                    |
| :----------------------------------- | :---------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No frontend framework**      | Vanilla HTML5 + CSS3 + modular ES6 JavaScript                                             | Frameworks like React or Vue add build tools, `node_modules`, and complexity you don't need for a Google Apps Script web app. Clean vanilla JS runs directly, loads fast, and is easier to understand and debug.                                                                                                                     |
| **Server-side backend**        | Google Apps Script (GAS)                                                                  | It runs free on Google's servers, connects natively to Sheets, Gmail, Calendar, Drive, and triggers, and handles OAuth automatically without you managing a server or VPS.                                                                                                                                                             |
| **Database**                   | One Google Spreadsheet with 16 structured tabs                                            | Google Sheets acts as a visual, human-readable database. You can inspect, audit, and even back it up manually if you ever want to. Zero database fees.                                                                                                                                                                                 |
| **Frontend-to-backend bridge** | `google.script.run` (Async RPC)                                                         | Instead of building a separate REST API with CORS headaches and JWT tokens, GAS lets frontend JS call backend functions directly over Google's authenticated channel.                                                                                                                                                                  |
| **Charts (Web vs Email)**      | **Chart.js** in the browser + **native GAS Charts service** for Gmail reports | **Crucial catch:** Gmail strips JavaScript inside emails, so Chart.js cannot run inside an email! For the weekly Monday email, our backend generates PNG chart images internally using Google's built-in `Charts` service and embeds them inline (`cid:`). Your data never leaves Google to hit a third-party chart service. |
| **Secret storage**             | `PropertiesService.getUserProperties()`                                                 | API tokens (like your GitHub PAT) are **never** placed in Google Sheets, frontend code, or Git. `PropertiesService` stores them privately inside Apps Script's encrypted server-side key-value store.                                                                                                                          |
| **Formula & XSS protection**   | Escape HTML on output + neutralize `= + - @` on sheet writes                            | Prevents malicious or accidental strings (like a GitHub commit starting with `=IMPORTXML(...)`) from executing formulas in Sheets or scripts in your dashboard.                                                                                                                                                                      |
| **Single scheduled trigger**   | One Monday 8:00 AM IST trigger only                                                       | Matches your rule strictly. Daily/monthly reports and reminders do not exist as triggers.                                                                                                                                                                                                                                              |
| **Zero invented data**         | Empty-state UI + explicit user/sync entries                                               | When you start fresh, every chart and counter shows `0` / "No data yet" — never fake demo activity mixed into your real database.                                                                                                                                                                                                   |

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (HTML5 / CSS3 / JS / Chart.js)"]
        UI["Single-Page Dashboard Shell\n(Sidebar + Views + Modals)"]
        STATE["Client State Store\n(In-Memory Cache + Sync Status)"]
        CHARTS["Chart.js Renderer\n(Interactive Analytics)"]
        BRIDGE["API Client Wrapper\n(Promise wrapper over google.script.run)"]
    end

    subgraph GAS["Google Apps Script Runtime (Backend)"]
        WEBAPP["Web App Entry\n(doGet + Template Loader)"]
        ROUTER["API Controller Layer\n(Request Validation + Error Envelope)"]
        SERVICES["Domain Services\n(Activities, Tasks, Projects, Goals, Learning, Skills, KB, Achievements, Categories, Search, Analytics)"]
        INTEG["Integration Services\n(On-Demand Google Sync + GitHub Sync)"]
        REPORT["Report Engine\n(Weekly HTML + Inline PNG Charts)"]
        BACKUP["Backup & Export Service\n(JSON/CSV + Drive Copy)"]
        REPO["Repository / Sheet ORM\n(Batch Read/Write + LockService + CacheService)"]
        SEC["Security & Validation\n(Input Validator, Formula Guard, Log Redactor)"]
        LOG["Audit & Error Logger"]
    end

    subgraph Storage["Google Workspace Storage & Services"]
        SHEETS[("Google Sheets Workbook\n(16 Data Tables)")]
        PROPS[("PropertiesService\n(Encrypted Tokens & Config)")]
        DRIVE["Google Drive\n(Dedicated Backup Folder - drive.file scope)"]
        MAIL["MailApp\n(Send-Only Weekly Report Delivery)"]
        GAPI["Google Calendar & Tasks APIs\n(Read-Only, On-Demand)"]
    end

    subgraph External["External APIs"]
        GH["GitHub REST API v3\n(Read-Only, On-Demand)"]
    end

    subgraph Future["Future Phases (Disabled in v2.0 MVP)"]
        WIN["Windows Activity Agent"]
        AND["Android Activity Agent"]
    end

    UI --> STATE
    UI --> CHARTS
    STATE --> BRIDGE
    BRIDGE <-->|"Authenticated RPC"| ROUTER
    WEBAPP --> UI
    ROUTER --> SEC
    ROUTER --> SERVICES
    ROUTER --> INTEG
    ROUTER --> REPORT
    ROUTER --> BACKUP
    SERVICES --> REPO
    INTEG --> REPO
    REPORT --> REPO
    BACKUP --> REPO
    REPO <--> SHEETS
    INTEG <--> PROPS
    INTEG <-->|"UrlFetchApp"| GH
    INTEG <-->|"Read-Only"| GAPI
    BACKUP <--> DRIVE
    REPORT -->|"Monday 8 AM IST Trigger"| MAIL
    SERVICES --> LOG
    INTEG --> LOG
    REPORT --> LOG
    LOG --> REPO
    WIN -.->|"Future doPost Contract"| ROUTER
    AND -.->|"Future doPost Contract"| ROUTER
```

### How a Typical Action Flows (Example: Adding an Activity)

1. You fill in the "Log Activity" form in the browser and click **Save**.
2. Frontend JS checks basic required fields (instant UX feedback) and calls `Api.call('activity.create', payload)`.
3. The promise wrapper sends the request via `google.script.run` to the Apps Script router.
4. Backend `Validator` checks types, lengths, valid category ID, valid ISO timestamp, and sanitizes formula-trigger characters.
5. Backend acquires a short `LockService.getUserLock()` so simultaneous saves never overwrite the same row.
6. `SheetRepository` appends the validated row with a server-generated UUID, updates the relevant cache keys, logs no errors, and returns `{ ok: true, data: newRecord }`.
7. Frontend updates its in-memory state, re-renders the table/charts, and shows a subtle toast confirmation.

### Important Google Apps Script Platform Limits (Design Constraints)

Understanding these early prevents painful surprises later:

- **6-minute max execution time** per script run — all sync and report jobs use pagination and incremental cursors (`since` timestamps) so they finish in seconds.
- **No native nested `.css` / `.js` static serving** — in GAS, everything stored in the cloud project must be either `.gs` (server code) or `.html` (views/styles/scripts included via template scriptlets `<?!= include('...'); ?>`). Our local folder structure keeps them neatly organized, and we wrap CSS/JS cleanly in `.html` partial files (or bundle cleanly during sync with `clasp`).
- **Sheet read/write speed** — reading/writing one cell at a time is very slow. Our `SheetRepository` always reads whole sheets into memory (`getValues()`) and batches writes (`setValues()`), backed by `CacheService` (up to 100 KB per key, chunked when needed) for fast dashboard loads.
- **10 million cell workbook limit** — at ~100 activity rows/day (~20 columns), you'd use ~730,000 cells per year — plenty of room for 10+ years of personal use. Archiving yearly rows into Drive backups keeps daily loads snappy.
- **Trigger timing window** — Google Apps Script's `atHour(8)` Monday trigger executes in the `Asia/Kolkata` timezone near 8:00 AM (Google's scheduler reserves a slight variance window around the hour; using `.nearMinute(0)` requests execution as close to 08:00 IST as possible).
- **Daily quotas (consumer Gmail account)** — `MailApp`: ~100 recipients/day (we use 1 email/week!); `UrlFetchApp`: ~20,000 calls/day (on-demand sync uses <50/sync).

---

## 3. Complete Frontend & Backend Folder Structure

We use a clean modular layout inside `d:\Projects\PATPRS`. When pushing to Google Apps Script (later, via `clasp` or manual paste), `clasp` preserves subfolder paths in script filenames (e.g., `backend/services/activityService.gs`), which keeps the codebase clean even inside Google's editor.

```text
d:\Projects\PATPRS\
├── PROJECT_PLAN.md                 # Phased roadmap, acceptance criteria, mentor guide
├── ARCHITECTURE.md                 # This document
├── README.md                       # Setup & usage guide (created in Phase 1)
├── .claspignore                    # Keeps local docs/tests out of GAS deployment
├── .gitignore                      # Prevents committing .clasprc.json, secrets, exports
│
└── src/
    ├── appsscript.json             # GAS manifest: timezone, runtime V8, least-privilege scopes
    │
    ├── backend/
    │   ├── config/
    │   │   ├── constants.gs        # App name, schema version, table names, enums, limits
    │   │   └── env.gs              # Spreadsheet ID lookup, Drive backup folder ID, feature flags
    │   │
    │   ├── core/
    │   │   ├── bootstrap.gs        # First-run DB initializer & non-destructive schema migrator
    │   │   ├── router.gs           # Single entry point apiDispatch(action, payload) + response envelope
    │   │   ├── repository.gs       # Generic Sheet CRUD: batch read/write, UUID, soft-delete, locking
    │   │   ├── cache.gs            # Chunked CacheService wrapper + invalidation helpers
    │   │   ├── validator.gs        # Schema-driven input validation & sanitization
    │   │   ├── security.gs         # Formula injection guard, token masking, redaction, safe URL checks
    │   │   ├── logger.gs           # Structured logging into app_logs (with auto secret redaction)
    │   │   └── errors.gs           # Custom error codes (VALIDATION_ERROR, NOT_FOUND, SYNC_ERROR, etc.)
    │   │
    │   ├── services/               # One focused service per domain module
    │   │   ├── dashboardService.gs     # Aggregated KPIs & Overview Dashboard payload
    │   │   ├── activityService.gs      # Module 2: Activity Manager
    │   │   ├── timeTrackerService.gs   # Module 3: Time Tracker (start/stop/manual/active session)
    │   │   ├── taskService.gs          # Module 4: Task Manager
    │   │   ├── projectService.gs       # Module 5: Project Manager
    │   │   ├── goalService.gs          # Module 6: Goal Manager + Check-ins
    │   │   ├── learningService.gs      # Module 7: Learning Tracker
    │   │   ├── skillService.gs         # Module 8: Skill Development Tracker
    │   │   ├── knowledgeService.gs     # Module 9: Personal Knowledge Base
    │   │   ├── achievementService.gs   # Module 10: Achievement Timeline
    │   │   ├── analyticsService.gs     # Module 11: Cross-module metrics, streaks, trends
    │   │   ├── reportService.gs        # Module 12: Weekly report builder, insights engine, inline charts
    │   │   ├── categoryService.gs      # Module 17: Custom Categories
    │   │   ├── searchService.gs        # Module 18: Global Search across all modules
    │   │   ├── settingsService.gs      # Module 19: Settings & single-trigger status audit
    │   │   └── backupService.gs        # Modules 15 & 16: Backup, Restore, Import & Export
    │   │
    │   ├── integrations/
    │   │   ├── googleSyncService.gs    # Module 13: On-demand Calendar & Tasks read-only sync
    │   │   ├── githubSyncService.gs    # Module 14: On-demand GitHub REST API read-only sync
    │   │   └── futureIngestStub.gs     # Disabled placeholder documenting future Win/Android contract
    │   │
    │   ├── automation/
    │   │   └── weeklyReportTrigger.gs  # ONLY allowed trigger: Monday 8:00 AM Asia/Kolkata
    │   │
    │   └── webapp/
    │       └── webApp.gs               # doGet(e), include() template helper, future doPost guard
    │
    └── frontend/
        ├── index.html                  # Main SPA shell (viewport, layout, sidebar, content root, modals)
        │
        ├── styles/                     # CSS wrapped in <style> tags for GAS HtmlService inclusion
        │   ├── tokens.html             # Design tokens: dark surfaces, green/cyan/blue accents, spacing
        │   ├── layout.html             # Sidebar, header, responsive mobile drawer, grid utilities
        │   ├── components.html         # Cards, tables, forms, badges, modals, toasts, empty states
        │   └── charts.html             # Chart container sizing & dark-theme overrides
        │
        ├── scripts/                    # JS wrapped in <script> tags for GAS HtmlService inclusion
        │   ├── core/
        │   │   ├── api.html            # Promise wrapper for google.script.run + loading/error handling
        │   │   ├── store.html          # Lightweight in-memory state + event pub/sub
        │   │   ├── router.html         # Client-side view navigation (no full page reloads)
        │   │   ├── utils.html          # Safe DOM escaping, date/IST formatting, duration helpers
        │   │   └── charts.html         # Reusable Chart.js builders with PATPRS dark theme presets
        │   │
        │   ├── components/
        │   │   ├── sidebar.html        # Collapsible sidebar + mobile bottom/drawer navigation
        │   │   ├── modal.html          # Accessible modal/dialog controller
        │   │   ├── toast.html          # Clean notification banners
        │   │   ├── commandPalette.html # Global Search overlay (Ctrl+K / Cmd+K)
        │   │   └── dataTable.html      # Reusable sortable, filterable table component
        │   │
        │   └── views/                  # One modular view per required feature
        │       ├── dashboardView.html      # 1. Overview Dashboard
        │       ├── activitiesView.html     # 2. Activity Manager
        │       ├── timeTrackerView.html    # 3. Time Tracker
        │       ├── tasksView.html          # 4. Task Manager
        │       ├── projectsView.html       # 5. Project Manager
        │       ├── goalsView.html          # 6. Goal Manager
        │       ├── learningView.html       # 7. Learning Tracker
        │       ├── skillsView.html         # 8. Skill Development Tracker
        │       ├── knowledgeView.html      # 9. Personal Knowledge Base
        │       ├── achievementsView.html   # 10. Achievement Timeline
        │       ├── analyticsView.html      # 11. Analytics
        │       ├── reportsView.html        # 12. Reports (history, preview, manual run)
        │       ├── integrationsView.html   # 13 & 14. Google & GitHub Integration Hub
        │       ├── backupView.html         # 15 & 16. Backup/Restore & Import/Export
        │       ├── categoriesView.html     # 17. Custom Categories
        │       ├── searchView.html         # 18. Global Search Results
        │       └── settingsView.html       # 19. Settings & Automation Audit
        │
        └── templates/
            └── weeklyReportEmail.html  # Responsive email HTML template with cid: chart placeholders
```

> **Why `.html` extension for CSS & JS files?**
> Google Apps Script only accepts `.gs` (server JavaScript) and `.html` (client assets) inside an Apps Script project. By wrapping CSS inside `<style>...</style>` and JS inside `<script>...</script>` in those `.html` partials, our backend's `include('frontend/styles/tokens')` injects them seamlessly with zero build tools!

---

## 4. Database Schema (Google Sheets)

### 4.1 Global Schema Conventions

Every table (sheet tab) follows strict conventions so data stays clean, reliable, and safe to migrate:

- **Tab Names:** lowercase `snake_case`.
- **Row 1:** Frozen header row containing exact column names. Never reordered manually.
- **Primary Key:** `id` — server-generated UUID v4 (or readable prefixed UUID like `act_...`, `tsk_...`) stored as plain text.
- **Timestamps:** Stored as **ISO-8601 strings** with explicit offset (e.g., `2026-12-26T21:15:00+05:30`) formatted as **Plain Text (`@`)** in Sheets so Google Sheets never silently converts date strings across locales.
- **Soft Delete:** User records use `is_archived` (`TRUE`/`FALSE`) or `deleted_at` so accidental deletes can be recovered and historical analytics stay intact.
- **Source & Deduplication:** Records that can originate from external sync or future desktop/mobile agents include `source` and `external_id` to guarantee **idempotent syncs** (re-running sync updates or skips duplicates instead of duplicating rows!).
- **Multi-value Fields:** `tags` stored as comma-separated normalized slugs (e.g., `javascript,gas,backend`) or JSON arrays where structured (e.g., `meta_json`).
- **No Secrets in Sheets:** Tokens, passwords, and API keys are strictly prohibited in every sheet tab.

### 4.2 Entity Relationship Diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ ACTIVITIES : classifies
    CATEGORIES ||--o{ TASKS : classifies
    CATEGORIES ||--o{ PROJECTS : classifies
    CATEGORIES ||--o{ LEARNING_ITEMS : classifies
    CATEGORIES ||--o{ SKILLS : classifies
    CATEGORIES ||--o{ KNOWLEDGE_NOTES : classifies

    PROJECTS ||--o{ ACTIVITIES : tracks
    PROJECTS ||--o{ TIME_SESSIONS : logs
    PROJECTS ||--o{ TASKS : groups
    PROJECTS ||--o{ KNOWLEDGE_NOTES : documents
    PROJECTS ||--o{ ACHIEVEMENTS : earns

    GOALS ||--o{ GOAL_CHECKINS : snapshots
    GOALS ||--o{ PROJECTS : aligns
    GOALS ||--o{ TASKS : drives
    GOALS ||--o{ ACHIEVEMENTS : celebrates

    TASKS ||--o{ TIME_SESSIONS : timed_by
    SKILLS ||--o{ LEARNING_ITEMS : developed_by
    SKILLS ||--o{ KNOWLEDGE_NOTES : referenced_in

    CATEGORIES {
        string id PK
        string name
        string scope
        string color_hex
    }
    ACTIVITIES {
        string id PK
        string title
        string category_id FK
        string project_id FK
        string source
        string external_id
    }
    TIME_SESSIONS {
        string id PK
        string project_id FK
        string task_id FK
        string activity_id FK
        number duration_minutes
    }
    TASKS {
        string id PK
        string project_id FK
        string goal_id FK
        string category_id FK
        string status
    }
    PROJECTS {
        string id PK
        string category_id FK
        string goal_id FK
        string status
        string github_repo
    }
    GOALS {
        string id PK
        string horizon
        number target_value
        number current_value
    }
    GOAL_CHECKINS {
        string id PK
        string goal_id FK
        number recorded_value
        string note
    }
    LEARNING_ITEMS {
        string id PK
        string category_id FK
        string skill_id FK
        number progress_pct
    }
    SKILLS {
        string id PK
        string category_id FK
        number current_level
        number target_level
    }
    KNOWLEDGE_NOTES {
        string id PK
        string category_id FK
        string project_id FK
        string skill_id FK
    }
    ACHIEVEMENTS {
        string id PK
        string project_id FK
        string goal_id FK
        string achieved_at
    }
```

### 4.3 Detailed Table Definitions (16 Sheet Tabs)

#### 1. `activities` — Core Digital & Manual Activity Log

| Column                  | Type         | Notes                                                                                                                      |
| :---------------------- | :----------- | :------------------------------------------------------------------------------------------------------------------------- |
| `id`                  | string (PK)  | `act_<uuid>`                                                                                                             |
| `title`               | string       | Required, max 200 chars                                                                                                    |
| `description`         | string       | Optional notes, max 2000 chars                                                                                             |
| `category_id`         | string (FK)  | Links to `categories.id`                                                                                                 |
| `project_id`          | string (FK)  | Optional link to `projects.id`                                                                                           |
| `task_id`             | string (FK)  | Optional link to `tasks.id`                                                                                              |
| `goal_id`             | string (FK)  | Optional link to `goals.id`                                                                                              |
| `activity_type`       | enum         | `work`, `study`, `coding`, `meeting`, `planning`, `review`, `health`, `personal`, `other`                |
| `start_time`          | string (ISO) | Required, `Asia/Kolkata` offset                                                                                          |
| `end_time`            | string (ISO) | Optional                                                                                                                   |
| `duration_minutes`    | number       | Non-negative integer (auto-calculated if start & end provided)                                                             |
| `productivity_rating` | number       | Optional 1–5 self-rating                                                                                                  |
| `focus_level`         | enum         | Optional: `deep`, `moderate`, `shallow`                                                                              |
| `tags`                | string       | Comma-separated tags                                                                                                       |
| `source`              | enum         | `manual`, `timer`, `google_calendar`, `google_tasks`, `github`, `import`, `windows_agent`, `android_agent` |
| `external_id`         | string       | Unique external key for dedup (e.g., `gh_commit:abc123`, `gcal:eventId`)                                               |
| `device_id`           | string       | Empty for web; populated in future Windows/Android phases                                                                  |
| `meta_json`           | string       | Optional JSON metadata (e.g., repo name, commit URL, event link)                                                           |
| `is_archived`         | boolean      | Soft-delete flag                                                                                                           |
| `created_at`          | string (ISO) | Record creation timestamp                                                                                                  |
| `updated_at`          | string (ISO) | Last modification timestamp                                                                                                |

#### 2. `time_sessions` — Active & Historical Timer Entries

| Column               | Type         | Notes                                                 |
| :------------------- | :----------- | :---------------------------------------------------- |
| `id`               | string (PK)  | `tim_<uuid>`                                        |
| `title`            | string       | Session label                                         |
| `mode`             | enum         | `stopwatch`, `pomodoro`, `manual`               |
| `status`           | enum         | `running`, `paused`, `completed`, `discarded` |
| `project_id`       | string (FK)  | Optional                                              |
| `task_id`          | string (FK)  | Optional                                              |
| `category_id`      | string (FK)  | Optional                                              |
| `activity_id`      | string (FK)  | Linked activity created upon completion               |
| `started_at`       | string (ISO) | Timer start                                           |
| `ended_at`         | string (ISO) | Empty while running                                   |
| `paused_seconds`   | number       | Cumulative paused duration                            |
| `duration_minutes` | number       | Net active duration when completed                    |
| `notes`            | string       | Optional wrap-up note                                 |
| `created_at`       | string (ISO) |                                                       |
| `updated_at`       | string (ISO) |                                                       |

#### 3. `tasks` — Task Manager

| Column                | Type                | Notes                                                         |
| :-------------------- | :------------------ | :------------------------------------------------------------ |
| `id`                | string (PK)         | `tsk_<uuid>`                                                |
| `title`             | string              | Required                                                      |
| `description`       | string              | Optional details                                              |
| `status`            | enum                | `backlog`, `todo`, `in_progress`, `blocked`, `done` |
| `priority`          | enum                | `low`, `medium`, `high`, `critical`                   |
| `project_id`        | string (FK)         | Optional                                                      |
| `goal_id`           | string (FK)         | Optional                                                      |
| `category_id`       | string (FK)         | Optional                                                      |
| `due_date`          | string (YYYY-MM-DD) | Optional                                                      |
| `estimated_minutes` | number              | Optional                                                      |
| `actual_minutes`    | number              | Rollup from linked `time_sessions` / `activities`         |
| `completed_at`      | string (ISO)        | Populated when moved to `done`                              |
| `tags`              | string              | Comma-separated                                               |
| `source`            | enum                | `manual`, `google_tasks`, `github_issue`, `import`    |
| `external_id`       | string              | Dedup key for synced tasks/issues                             |
| `is_archived`       | boolean             | Soft-delete                                                   |
| `created_at`        | string (ISO)        |                                                               |
| `updated_at`        | string (ISO)        |                                                               |

#### 4. `projects` — Project Manager

| Column             | Type                | Notes                                                            |
| :----------------- | :------------------ | :--------------------------------------------------------------- |
| `id`             | string (PK)         | `prj_<uuid>`                                                   |
| `name`           | string              | Required                                                         |
| `summary`        | string              | Project scope & objective                                        |
| `status`         | enum                | `planned`, `active`, `paused`, `completed`, `archived` |
| `priority`       | enum                | `low`, `medium`, `high`                                    |
| `category_id`    | string (FK)         | Optional                                                         |
| `goal_id`        | string (FK)         | Optional                                                         |
| `start_date`     | string (YYYY-MM-DD) | Optional                                                         |
| `target_date`    | string (YYYY-MM-DD) | Optional                                                         |
| `completed_date` | string (YYYY-MM-DD) | Optional                                                         |
| `progress_pct`   | number              | 0–100 (manual or derived from tasks)                            |
| `progress_mode`  | enum                | `manual` or `auto_tasks`                                     |
| `tech_stack`     | string              | Comma-separated technologies                                     |
| `github_repo`    | string              | Optional `owner/repo` link for GitHub sync                     |
| `url`            | string              | Optional live/docs URL (validated `https://` or `http://`)   |
| `is_archived`    | boolean             |                                                                  |
| `created_at`     | string (ISO)        |                                                                  |
| `updated_at`     | string (ISO)        |                                                                  |

#### 5. `goals` — Goal Manager

| Column            | Type                | Notes                                                                           |
| :---------------- | :------------------ | :------------------------------------------------------------------------------ |
| `id`            | string (PK)         | `gol_<uuid>`                                                                  |
| `title`         | string              | Required                                                                        |
| `description`   | string              | Why this goal matters / success criteria                                        |
| `horizon`       | enum                | `weekly`, `monthly`, `quarterly`, `yearly`, `long_term`               |
| `category_id`   | string (FK)         | Optional                                                                        |
| `metric_unit`   | string              | e.g., `hours`, `tasks`, `chapters`, `commits`, `%`                    |
| `target_value`  | number              | Must be > 0                                                                     |
| `current_value` | number              | Updated via check-ins or manual edits                                           |
| `start_date`    | string (YYYY-MM-DD) |                                                                                 |
| `target_date`   | string (YYYY-MM-DD) |                                                                                 |
| `status`        | enum                | `active`, `on_track`, `at_risk`, `completed`, `paused`, `cancelled` |
| `is_archived`   | boolean             |                                                                                 |
| `created_at`    | string (ISO)        |                                                                                 |
| `updated_at`    | string (ISO)        |                                                                                 |

#### 6. `goal_checkins` — Goal Progress History

| Column             | Type         | Notes                          |
| :----------------- | :----------- | :----------------------------- |
| `id`             | string (PK)  | `chk_<uuid>`                 |
| `goal_id`        | string (FK)  | Required                       |
| `recorded_value` | number       | Snapshot value                 |
| `delta_value`    | number       | Change since previous check-in |
| `note`           | string       | Optional reflection            |
| `recorded_at`    | string (ISO) |                                |

#### 7. `learning_items` — Learning Tracker

| Column              | Type                | Notes                                                                                            |
| :------------------ | :------------------ | :----------------------------------------------------------------------------------------------- |
| `id`              | string (PK)         | `lrn_<uuid>`                                                                                   |
| `title`           | string              | Course, book, article, video, doc                                                                |
| `resource_type`   | enum                | `course`, `book`, `article`, `video`, `tutorial`, `documentation`, `certification` |
| `provider`        | string              | e.g., Coursera, MDN, YouTube, Book Author                                                        |
| `url`             | string              | Optional safe link                                                                               |
| `category_id`     | string (FK)         | Optional                                                                                         |
| `skill_id`        | string (FK)         | Optional linked skill                                                                            |
| `status`          | enum                | `queued`, `in_progress`, `completed`, `paused`                                           |
| `total_units`     | number              | e.g., modules, chapters, hours                                                                   |
| `completed_units` | number              |                                                                                                  |
| `progress_pct`    | number              | Auto-calculated 0–100                                                                           |
| `hours_spent`     | number              | Rollup or manual                                                                                 |
| `rating`          | number              | Optional 1–5                                                                                    |
| `notes`           | string              | Key takeaways                                                                                    |
| `started_at`      | string (YYYY-MM-DD) | Optional                                                                                         |
| `completed_at`    | string (YYYY-MM-DD) | Optional                                                                                         |
| `is_archived`     | boolean             |                                                                                                  |
| `created_at`      | string (ISO)        |                                                                                                  |
| `updated_at`      | string (ISO)        |                                                                                                  |

#### 8. `skills` — Skill Development Tracker

| Column                | Type         | Notes                                                                |
| :-------------------- | :----------- | :------------------------------------------------------------------- |
| `id`                | string (PK)  | `skl_<uuid>`                                                       |
| `name`              | string       | Unique per active skill (e.g., `JavaScript`, `SQL`, `Linux`)   |
| `category_id`       | string (FK)  | Optional                                                             |
| `current_level`     | number       | 0–100 (or 1–5 scale mapped cleanly)                                |
| `target_level`      | number       | 0–100                                                               |
| `proficiency_band`  | enum         | `novice`, `beginner`, `intermediate`, `advanced`, `expert` |
| `hours_practiced`   | number       | Cumulative practice hours                                            |
| `last_practiced_at` | string (ISO) | Optional                                                             |
| `notes`             | string       | Next milestone / practice focus                                      |
| `is_archived`       | boolean      |                                                                      |
| `created_at`        | string (ISO) |                                                                      |
| `updated_at`        | string (ISO) |                                                                      |

#### 9. `knowledge_notes` — Personal Knowledge Base

| Column          | Type         | Notes                                                                                   |
| :-------------- | :----------- | :-------------------------------------------------------------------------------------- |
| `id`          | string (PK)  | `knb_<uuid>`                                                                          |
| `title`       | string       | Required                                                                                |
| `summary`     | string       | Short searchable snippet                                                                |
| `content_md`  | string       | Plain-text / Markdown body (rendered safely without raw HTML!)                          |
| `note_type`   | enum         | `note`, `snippet`, `cheatsheet`, `troubleshooting`, `reference`, `decision` |
| `category_id` | string (FK)  | Optional                                                                                |
| `project_id`  | string (FK)  | Optional                                                                                |
| `skill_id`    | string (FK)  | Optional                                                                                |
| `tags`        | string       | Comma-separated                                                                         |
| `source_url`  | string       | Optional reference link                                                                 |
| `is_pinned`   | boolean      | Pin key references to top                                                               |
| `is_archived` | boolean      |                                                                                         |
| `created_at`  | string (ISO) |                                                                                         |
| `updated_at`  | string (ISO) |                                                                                         |

#### 10. `achievements` — Achievement Timeline

| Column               | Type                | Notes                                                                                                    |
| :------------------- | :------------------ | :------------------------------------------------------------------------------------------------------- |
| `id`               | string (PK)         | `ach_<uuid>`                                                                                           |
| `title`            | string              | Milestone headline                                                                                       |
| `description`      | string              | What was accomplished & impact                                                                           |
| `achievement_type` | enum                | `milestone`, `project_launch`, `goal_hit`, `certification`, `streak`, `learning`, `custom` |
| `achieved_at`      | string (YYYY-MM-DD) | Date displayed on timeline                                                                               |
| `project_id`       | string (FK)         | Optional                                                                                                 |
| `goal_id`          | string (FK)         | Optional                                                                                                 |
| `skill_id`         | string (FK)         | Optional                                                                                                 |
| `evidence_url`     | string              | Optional certificate/PR/release link                                                                     |
| `is_archived`      | boolean             |                                                                                                          |
| `created_at`       | string (ISO)        |                                                                                                          |
| `updated_at`       | string (ISO)        |                                                                                                          |

#### 11. `categories` — Custom Categories

| Column          | Type         | Notes                                                                                             |
| :-------------- | :----------- | :------------------------------------------------------------------------------------------------ |
| `id`          | string (PK)  | `cat_<uuid>`                                                                                    |
| `name`        | string       | Required                                                                                          |
| `slug`        | string       | Unique within `scope`                                                                           |
| `scope`       | enum         | `global`, `activity`, `task`, `project`, `goal`, `learning`, `skill`, `knowledge` |
| `color_hex`   | string       | Validated `#RRGGBB` accent                                                                      |
| `icon`        | string       | Simple icon key (from safe allowlist)                                                             |
| `description` | string       | Optional                                                                                          |
| `is_default`  | boolean      | Protects core categories from accidental deletion                                                 |
| `is_active`   | boolean      |                                                                                                   |
| `created_at`  | string (ISO) |                                                                                                   |
| `updated_at`  | string (ISO) |                                                                                                   |

#### 12. `reports_log` — Weekly & Manual Report History

| Column               | Type                | Notes                                                         |
| :------------------- | :------------------ | :------------------------------------------------------------ |
| `id`               | string (PK)         | `rpt_<uuid>`                                                |
| `report_type`      | enum                | `weekly_scheduled`, `weekly_manual`, `custom_range`     |
| `period_start`     | string (YYYY-MM-DD) | Start of reported window                                      |
| `period_end`       | string (YYYY-MM-DD) | End of reported window                                        |
| `metrics_json`     | string              | Snapshot of aggregated stats (no invented numbers)            |
| `suggestions_json` | string              | Rule-based improvement suggestions generated from real deltas |
| `delivery_channel` | enum                | `email`, `in_app_preview`                                 |
| `recipient_masked` | string              | Masked email (e.g., `u***@gmail.com`)                       |
| `status`           | enum                | `generated`, `sent`, `failed`, `skipped_disabled`     |
| `error_message`    | string              | Populated only if failed                                      |
| `created_at`       | string (ISO)        |                                                               |

#### 13. `sync_logs` — Integration, Backup & Import/Export History

| Column              | Type         | Notes                                                                                                             |
| :------------------ | :----------- | :---------------------------------------------------------------------------------------------------------------- |
| `id`              | string (PK)  | `syn_<uuid>`                                                                                                    |
| `operation`       | enum         | `google_calendar_sync`, `google_tasks_sync`, `github_sync`, `backup`, `restore`, `import`, `export` |
| `status`          | enum         | `success`, `partial`, `failed`                                                                              |
| `records_fetched` | number       |                                                                                                                   |
| `records_created` | number       |                                                                                                                   |
| `records_updated` | number       |                                                                                                                   |
| `records_skipped` | number       | Deduplicated or invalid rows                                                                                      |
| `duration_ms`     | number       | Execution runtime                                                                                                 |
| `summary`         | string       | Short human-readable summary                                                                                      |
| `error_details`   | string       | Redacted error text if failed                                                                                     |
| `created_at`      | string (ISO) |                                                                                                                   |

#### 14. `app_logs` — Operational & Error Logs

| Column           | Type         | Notes                                     |
| :--------------- | :----------- | :---------------------------------------- |
| `id`           | string (PK)  | `log_<uuid>`                            |
| `level`        | enum         | `INFO`, `WARN`, `ERROR`             |
| `module`       | string       | e.g., `activityService`, `githubSync` |
| `action`       | string       | e.g., `create`, `syncNow`             |
| `message`      | string       | Redacted, concise message                 |
| `context_json` | string       | Redacted diagnostic metadata              |
| `created_at`   | string (ISO) |                                           |

#### 15. `settings` — Application Preferences (NO Secrets!)

| Column          | Type         | Notes                                                                                                                                                          |
| :-------------- | :----------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`         | string (PK)  | e.g., `schema_version`, `timezone`, `weekly_report_enabled`, `weekly_report_email`, `date_format`, `pomodoro_minutes`, `daily_focus_target_mins` |
| `value`       | string       | Plain text or JSON value                                                                                                                                       |
| `value_type`  | enum         | `string`, `number`, `boolean`, `json`                                                                                                                  |
| `description` | string       | Shown in Settings UI                                                                                                                                           |
| `updated_at`  | string (ISO) |                                                                                                                                                                |

#### 16. `integrations_meta` — Non-Secret Integration State

| Column               | Type         | Notes                                                       |
| :------------------- | :----------- | :---------------------------------------------------------- |
| `provider`         | string (PK)  | `google_calendar`, `google_tasks`, `github`           |
| `is_enabled`       | boolean      | Toggle for on-demand sync                                   |
| `account_label`    | string       | Non-sensitive display label (e.g., GitHub username)         |
| `scopes_summary`   | string       | e.g., `read-only`                                         |
| `sync_config_json` | string       | Selected calendar IDs, selected GitHub repos, lookback days |
| `last_sync_at`     | string (ISO) | Used for incremental fetching                               |
| `last_status`      | enum         | `never`, `success`, `partial`, `failed`             |
| `updated_at`       | string (ISO) |                                                             |

> **Where are Backups stored?**
> Backups are **NOT** stored inside the main spreadsheet as tabs (that would defeat the purpose of backing it up!). Instead, `backupService.gs` saves timestamped `.json` full-workbook snapshots (and optional spreadsheet copies) into a dedicated **Google Drive folder** created by PATPRS 2.0 using the minimal `drive.file` permission.

---

## 5. Module-by-Module Technical Coverage (All 19 Modules)

| # | Module                     | Primary Table(s)                                             | Key Capabilities                                                                                                                                                                                                                                                                                                        |
| :-: | :------------------------- | :----------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 | Overview Dashboard         | Read-only aggregation across core tables                     | Today's focus time, active timer banner, due/overdue tasks, active project progress, goal rings, 7-day activity Chart.js spark/bar chart, recent logs, quick-add actions. Empty states when zero data exists.                                                                                                           |
| 2 | Activity Manager           | `activities`, `categories`, `projects`                 | CRUD, quick-log drawer, filter by date/type/category/source/project, bulk archive, duplicate entry check.                                                                                                                                                                                                               |
| 3 | Time Tracker               | `time_sessions`, `activities`                            | Live stopwatch & Pomodoro modes (persisted server-side so refreshing the browser never loses an active timer!), pause/resume, complete -> auto-logs linked activity, manual session entry.                                                                                                                              |
| 4 | Task Manager               | `tasks`, `projects`, `goals`                           | List + Kanban status views (`backlog` → `done`), priority badges, due dates, time estimate vs actual, one-click "Start Timer for Task", filters.                                                                                                                                                                   |
| 5 | Project Manager            | `projects`, `tasks`, `activities`                      | Project cards + detail panel, manual or auto-calculated progress %, linked GitHub repo tag, tech stack tags, related tasks/notes/activities.                                                                                                                                                                            |
| 6 | Goal Manager               | `goals`, `goal_checkins`                                 | Horizons (weekly→long-term), numeric target bars, check-in history chart, status detection (`on_track` / `at_risk`), optional achievement suggestion on 100% completion.                                                                                                                                           |
| 7 | Learning Tracker           | `learning_items`, `skills`                               | Track courses/books/docs/videos, unit progress calculator, hours logged, completion timeline, takeaway notes, rating.                                                                                                                                                                                                   |
| 8 | Skill Development Tracker  | `skills`, `learning_items`                               | Skill cards & radar/bar Chart.js chart, current vs target proficiency gap, practice hours, last-practiced freshness indicator.                                                                                                                                                                                          |
| 9 | Personal Knowledge Base    | `knowledge_notes`                                          | Safe Markdown editor & preview (no raw HTML injection), tags, pinning, linked skill/project, note type filter, copy-snippet helper.                                                                                                                                                                                     |
| 10 | Achievement Timeline       | `achievements`                                             | Chronological milestone feed grouped by year/month, filter by type, evidence link, manual log + prompt to record milestones when projects/goals complete.                                                                                                                                                               |
| 11 | Analytics                  | Read-only aggregation                                        | Date range selector, time-by-category donut, daily focus trend line, productivity/focus heatmap or bar breakdown, task completion rate, learning vs coding ratio, current streak (strictly computed from real rows).                                                                                                    |
| 12 | Reports                    | `reports_log` + native GAS `Charts`                      | Preview weekly report inside dashboard, rule-based improvement suggestions engine (e.g., overdue ratio, neglected goals, unbalanced categories, focus dips), manual "Send Test/Now" button, report history log, Monday 8 AM IST status panel.                                                                           |
| 13 | Google Account Integration | `integrations_meta`, `sync_logs`                         | On-demand, read-only sync for **Google Calendar** events -> `activities` and **Google Tasks** -> `tasks`. Calendar picker, lookback window, preview-before-import option, idempotent deduplication via `external_id`.                                                                                 |
| 14 | GitHub Integration         | `integrations_meta`, `sync_logs` + `PropertiesService` | On-demand, read-only sync via GitHub REST API v3 using fine-grained PAT stored in `UserProperties`. Fetches owned/selected repo metadata, recent commits/PRs/issues -> `activities` (and optional `tasks` for assigned issues). Token status shows masked last 4 chars only; disconnect clears token immediately. |
| 15 | Backup and Restore         | Drive folder + `sync_logs`                                 | Create timestamped JSON snapshot to Drive, download JSON backup locally, restore with **dry-run diff preview** + mandatory automatic pre-restore safety backup before touching any sheet!                                                                                                                         |
| 16 | Data Import and Export     | CSV / JSON + `sync_logs`                                   | Export any single module (CSV/JSON) or full database (JSON). Import CSV/JSON with strict schema validation, preview table, error report per row, duplicate handling (`skip` / `update`), formula-injection sanitization.                                                                                            |
| 17 | Custom Categories          | `categories`                                               | Create/edit/archive custom categories scoped to modules or global, hex color picker (validated), allowlisted icon selector, safe protection preventing deletion of categories currently referenced without reassignment.                                                                                                |
| 18 | Global Search              | Read-only indexed scan                                       | Instant search overlay (`Ctrl+K` / `Cmd+K`) + dedicated results page searching titles, descriptions, notes, and tags across activities, tasks, projects, goals, learning items, skills, KB notes, and achievements.                                                                                                 |
| 19 | Settings                   | `settings` + `automation/weeklyReportTrigger.gs`         | Display name, timezone (`Asia/Kolkata`), weekly report recipient email, daily focus target, Pomodoro duration, module visibility toggles, single-trigger health/audit viewer (verifies ONLY the Monday 8 AM trigger exists), error log viewer.                                                                        |

---

## 6. Automation Policy & Weekly Report Engine

### Strictly Enforced Single-Automation Policy

| Automation Type                                                         |         Allowed?         | Implementation                                                                |
| :---------------------------------------------------------------------- | :----------------------: | :---------------------------------------------------------------------------- |
| **Weekly Report Email** (Every Monday, 8:00 AM, `Asia/Kolkata`) | **YES (ONLY ONE)** | Single `ScriptApp` time-driven trigger calling `runWeeklyReportTrigger()` |
| Daily reports                                                           | **NO (Disabled)** | No function, no trigger                                                       |
| Monthly reports                                                         | **NO (Disabled)** | No function, no trigger                                                       |
| Reminders / nudges / auto-sync triggers                                 | **NO (Disabled)** | No function, no trigger                                                       |

**Trigger Guard Rail:** When the user enables the weekly report in Settings (only after approval), `installWeeklyReportTrigger()`:

1. Lists all existing project triggers via `ScriptApp.getProjectTriggers()`.
2. Deletes any duplicate triggers for `runWeeklyReportTrigger` and flags any unexpected triggers in the Settings audit panel.
3. Creates exactly **one** trigger:
   ```javascript
   ScriptApp.newTrigger('runWeeklyReportTrigger')
     .timeBased()
     .onWeekDay(ScriptApp.WeekDay.MONDAY)
     .atHour(8)
     .nearMinute(0)
     .inTimezone('Asia/Kolkata')
     .create();
   ```
4. Logs the action into `app_logs` (with zero sensitive details).

### How the Weekly Report Works (Including Real Charts in Gmail)

Because email clients block JavaScript, Chart.js **cannot** run inside Gmail. Here is how PATPRS 2.0 delivers real, crisp visual charts inside every Monday email **without sending your data to any third-party service**:

1. Aggregate data for the previous **Monday 00:00 → Sunday 23:59 (`Asia/Kolkata`)** (plus the week before it for honest week-over-week deltas).
2. If there were zero records in a section, display `"No data recorded this week"` — never synthesize numbers.
3. Build server-side dark-styled chart images using GAS's built-in `Charts` service (`newColumnChart`, `newPieChart` / donut-style, `newLineChart` -> `.getBlob().setName(...)`).
4. Populate `templates/weeklyReportEmail.html` with inline CSS (email-safe table layout, dark slate theme with green/cyan/blue accents) and `cid:` references to those blobs via `inlineImages` in `MailApp.sendEmail()`.
5. Attach deterministic, **rule-based improvement suggestions** calculated strictly from real metrics (examples):
   - *"3 high-priority tasks are overdue — consider re-scoping or scheduling them early this week."*
   - *"Deep focus sessions dropped 22% vs last week (4.5h → 3.5h)."*
   - *"Goal 'Complete SQL Course' hasn't received a check-in in 14 days."*
   - *"Your top category accounted for 74% of logged time — check if other active goals need blocks."*
6. Record the run in `reports_log` so you can browse every past report inside the dashboard.

---

## 7. Security, Privacy & Least-Privilege Requirements

### 7.1 OAuth Scopes (`src/appsscript.json`)

We request the **narrowest possible permissions** and document why each exists:

| Scope                                                       | Permission Level             | Why It Is Needed                                                                                                     |       Optional?       |
| :---------------------------------------------------------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------- | :--------------------: |
| `https://www.googleapis.com/auth/spreadsheets`            | Read/Write Sheets            | Read/write the PATPRS 2.0 database workbook (we restrict code strictly to the single configured `SPREADSHEET_ID`). |          Core          |
| `https://www.googleapis.com/auth/drive.file`              | App-Created Files Only       | Create and read PATPRS 2.0's own backup folder/files in Drive. Cannot read your other Drive files!                   |   Core (for Backups)   |
| `https://www.googleapis.com/auth/script.send_mail`        | Send Email Only              | Deliver the Monday 8:00 AM weekly report via `MailApp`. Cannot read, search, or delete your Gmail inbox!           |   Core (for Report)   |
| `https://www.googleapis.com/auth/script.scriptapp`        | Manage Own Triggers          | Install/audit/remove the single Monday 8:00 AM trigger.                                                              |   Core (for Report)   |
| `https://www.googleapis.com/auth/script.external_request` | Outbound HTTP                | On-demand calls to `https://api.github.com` only (strict host allowlist in code).                                  |   Optional (GitHub)   |
| `https://www.googleapis.com/auth/calendar.readonly`       | **Read-Only** Calendar | On-demand sync of Google Calendar events into activities. Cannot create/modify/delete events.                        | Optional (Google Sync) |
| `https://www.googleapis.com/auth/tasks.readonly`          | **Read-Only** Tasks    | On-demand sync of Google Tasks into Task Manager. Cannot modify/delete tasks.                                        | Optional (Google Sync) |

> **Mentor Note:** We can even start Phase 1–5 with only the Core scopes (`spreadsheets`), and add `drive.file`, `send_mail`, `scriptapp`, `external_request`, `calendar.readonly`, and `tasks.readonly` only in the phases where those features are built and approved!

### 7.2 Credential & Token Protection

- **GitHub PAT:** Use a **Fine-Grained Personal Access Token** scoped to selected repositories with **read-only** permissions (`Metadata: Read`, `Contents: Read`, `Issues: Read`, `Pull requests: Read`) and a reasonable expiration (e.g., 90 days).
- Stored strictly in `PropertiesService.getUserProperties().setProperty('GITHUB_PAT', token)`.
- Backend never returns the full token to the browser — only `{ connected: true, masked: '••••a1b2', updatedAt: '...' }`.
- `logger.gs` runs regex redaction on every log entry (`ghp_...`, `github_pat_...`, `Bearer ...`, email addresses in diagnostics).
- Future `.gitignore` excludes `.clasprc.json`, `.env`, local JSON backups, and CSV exports.

### 7.3 Web App Access & Input/Output Hardening

- **Deployment Access:** Always deploy as:
  - **Execute as:** `Me` (your Google account)
  - **Who has access:** `Only myself` (never `Anyone` for a personal productivity database!)
- **Server-Side Validation:** Never trust frontend checks alone. Every API call validates required fields, allowed enum values, string lengths, positive numbers, hex colors, and URL schemes (`http:`/`https:` only — blocks `javascript:` URLs).
- **Spreadsheet Formula Injection Guard:** On every cell write, strings starting with `=`, `+`, `-`, `@`, tab (`\t`), or carriage return (`\r`) are prefixed with a leading apostrophe (`'`) when written to Sheets (and stripped back cleanly if needed for display only when safe), preventing formula injection from imported CSVs or GitHub commit messages.
- **XSS Protection:** Frontend builds DOM safely using `textContent` and a strict HTML escape helper. Knowledge Base Markdown renderer escapes HTML first and only allows safe structural tags (`h1-h3`, `p`, `code`, `pre`, `ul`, `ol`, `li`, `strong`, `em`, `a` with `https://` + `rel="noopener noreferrer"`).
- **API Host Allowlist:** `UrlFetchApp` wrapper refuses to call any host outside `api.github.com`.
- **Safe Restore:** Restoring a backup always creates a fresh pre-restore safety snapshot first and shows a diff summary before committing changes.

---

## 8. Design System Specification (Dark Hacker-Style, Clean & Professional)

A calm, sharp, terminal-inspired aesthetic — readable for hours without garish neon fatigue.

### Color Palette Tokens

| Token                   | Hex                          | Usage                                                   |
| :---------------------- | :--------------------------- | :------------------------------------------------------ |
| `--bg-canvas`         | `#0a0e14`                  | Main app background                                     |
| `--bg-surface`        | `#10161f`                  | Sidebar, top bar, cards                                 |
| `--bg-elevated`       | `#161f2c`                  | Modals, dropdowns, hover rows                           |
| `--border-subtle`     | `#1f2d3d`                  | Dividers, card borders, table lines                     |
| `--border-focus`      | `#22d3ee`                  | Focused inputs & active indicators                      |
| `--text-primary`      | `#e2e8f0`                  | Main readable body text                                 |
| `--text-secondary`    | `#94a3b8`                  | Labels, metadata, subtitles                             |
| `--text-muted`        | `#64748b`                  | Placeholders, disabled text                             |
| `--accent-green`      | `#10b981`                  | Primary brand accent, streaks, completed, active status |
| `--accent-green-soft` | `rgba(16, 185, 129, 0.14)` | Subtle green badge/chip fill                            |
| `--accent-cyan`       | `#06b6d4`                  | Secondary highlight, charts, active nav border          |
| `--accent-blue`       | `#3b82f6`                  | Tertiary charts, links, informational states            |
| `--status-warn`       | `#f59e0b`                  | At-risk goals, approaching due dates                    |
| `--status-danger`     | `#ef4444`                  | Overdue items, errors, destructive confirmations        |

### Typography & Spacing

- **UI Font:** `Inter`, system-ui, `-apple-system`, sans-serif (clean and crisp).
- **Mono Font:** `JetBrains Mono`, `Fira Code`, `Consolas`, monospace (used for live timer digits, durations, IDs, keyboard shortcuts like `Ctrl+K`, and code/KB snippets).
- **Spacing Scale:** Strict 4px base (`4, 8, 12, 16, 24, 32px`).
- **Motion:** Subtle `150ms ease` hover/drawer/modal transitions only — respects `prefers-reduced-motion`.
- **Responsive Breakpoints:**
  - **Desktop (`≥ 1024px`):** Fixed collapsible left sidebar (240px → 68px icon rail) + multi-column dashboard grid.
  - **Tablet (`768px – 1023px`):** Collapsible sidebar drawer + 2-column card grid.
  - **Mobile (`< 768px`):** Slide-over navigation drawer + compact top bar + quick-add FAB + single-column cards + horizontally scrollable tables.

---

## 9. Deployment & Environment Strategy

Nothing is deployed or connected until you explicitly approve it. When we reach deployment:

1. **Two Environments (Recommended Best Practice):**
   - **Dev Spreadsheet** (`PATPRS 2.0 - DEV`) for testing schema changes, imports, and manual report previews without risking real data.
   - **Prod Spreadsheet** (`PATPRS 2.0 - PROD`) for your actual daily personal data.
2. **Code Sync Options:**
   - **Option A (Recommended):** Use Google's official `clasp` CLI locally to push `src/` cleanly to Apps Script while keeping full Git version history here in `d:\Projects\PATPRS`.
   - **Option B (Manual):** Copy/paste files directly in the Apps Script web editor if you prefer not to install Node/`clasp`.
3. **Deployment Settings:**
   - Google Apps Script → **Deploy → New deployment → Web app**
   - Description: `PATPRS 2.0 vX.Y.Z`
   - Execute as: **Me**
   - Who has access: **Only myself**
4. **Versioned Rollback:** Every meaningful milestone uses a versioned deployment in GAS so rolling back takes 10 seconds if an update ever misbehaves.

---

## 10. Future Phase Readiness (Windows & Android Activity Tracking)

Windows and Android tracking are **out of scope** for the initial build, but the architecture is already prepared so you will **never have to rewrite the database**:

- `activities` already contains `source` (`windows_agent`, `android_agent`), `external_id` (for idempotent batch retries), `device_id`, and `meta_json`.
- `src/backend/integrations/futureIngestStub.gs` will document the planned JSON payload contract (app/window title, category suggestion, start/end ISO timestamps, client event UUID).
- In a future phase, `doPost(e)` can accept authenticated signed payloads (e.g., HMAC/bearer token verified against `ScriptProperties`) — **disabled by default** in v2.0 MVP so there is zero open public attack surface now.
