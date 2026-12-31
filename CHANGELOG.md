# Changelog

All notable changes to **PATPRS** are documented here.

## [v3.15.0] - 2027-01-01
### Added
- **Dark Dashboard Vector PDF Reports** (`reportPdf.js`): zero-dependency offline A4 PDF (`%PDF-1.4`) matching the dark analytics dashboard with rounded `#161b22` cards on `#0d1117` canvas, target progress bar, 4 colored KPI tiles, vector **Daily Focus / Focus Score** bar chart, **true vector Doughnut Chart** (`Time by Category`), 2-column Type/Project breakdown cards, actionable insights, and paginated **Logged Activities** & **Completed Tasks** tables.
- **Classic Text Report Format card** (`Download TXT` / `Copy Text`) alongside `Download PDF`, `Export CSV`, and `Export JSON`.
- **Home Quick Report dropdown + `Send Report` button** (`coreViews.js`): pick `Today`, `Yesterday`, `Current Week (7d)`, `Previous Week`, or `This Month` and send PDF + classic text right from Home.
- **Auto-Send Weekly Report time picker** (`constants.js`, `domain.js`, `insightViews.js`): schedule both day of week and **Send Time (IST)** (`HH:MM`, default `09:00`).
### Changed
- **Streamlined Email Report card** (`insightViews.js`): single default primary button (**`Send via Gmail`** in Google mode / **`Send via Email`** in Local mode) sending **both PDF + classic text** by default with auto-saved Primary & CC emails.
- **Unified `v3.15.0` release** (`versionCode = 30` on Android) with freshly built Windows, Linux & Android packages in `releases/v3.15.0/`.
### Fixed
- **Gmail send error (`S.uuidHex is not a function`)** (`domain.js`): switched MIME `multipart/mixed` boundary generation to exported `S.makeId('rpt')` and added an automated test.

## [v3.14.0] - 2027-01-01
### Added
- **5 MB File Attachments on Activities & Projects** (`files.js`, `coreViews.js`, `growthViews.js`, `MainActivity.kt`, `file_paths.xml`): upload PDF, images (PNG/JPG/WebP/GIF), TXT/MD/CSV, Office docs & ZIP files stored per-user in IndexedDB (`patprs_files_v1`) with inline preview, safe allowlist, blocked dangerous extensions, Android multi-file selection + `FileProvider` open/share, and account-deletion wipe.
- **One-command developer version bumper** (`dev/bumpVersion.js`): updates all watermark headers & platform version literals across Web, Windows, Linux & Android in one command.
- **Documentation index (`docs/README.md`)** and updated folder maps across `web-app/`, `android-app/`, `docs/`, and `dev/`.
### Changed
- **Logo-only navigation across all 4 platforms** (`app.js`, `layout.css`): removed both redundant `≡` menu icons; clicking/tapping the **PATPRS logo** collapses/expands the sidebar on desktop and opens/closes the drawer on mobile & Android.
- **Unified `v3.14.0` release** (`versionCode = 29` on Android), cleaned duplicate `v3.12.0` block from `releases/README.md`, and updated `.github/workflows/release.yml` default tag.
- **Fixed Activity card category badge** (`coreViews.js`) so the category color dot renders cleanly.
- **Detailed Analytics Reports** (`domain.js`, `insightViews.js`, `components.css`): added `This Month`, `Last Month`, and `Custom` (`From → To`, auto-swap if reversed) date ranges, Target Progress bar, KPI deltas vs previous equal-length period, Daily Focus bar chart / Focus Score distribution, full Category doughnut chart, Activity Type & Project breakdown bars, Highlights (`Active Days`, `Avg/Day`, `Mood Avg`, `Peak Day`), tabbed Activities & Completed Tasks tables (with attachment badges), **Export CSV**, snapshot delete, RFC 2047 UTF-8 Gmail subject encoding (`TextEncoder`), and post-send auto-weekly snapshot save.
- **Vector PDF Report Download & Email Sharing** (`reportPdf.js`, `domain.js`, `insightViews.js`, `MainActivity.kt`): offline zero-dependency A4 PDF generator (`%PDF-1.4`) with vector charts, breakdown bars, insights & paginated tables; **`Download PDF`**, **classic plain-text format card** (`Download TXT` / `Copy Text`), Gmail `multipart/mixed` **PDF + classic text** attachment, and Android `shareEmailWithPdf` native mail intent via `FileProvider`.
- **GitHub Pages deploy fix** (`.github/workflows/pages.yml`): split into `build` → `deploy` jobs to prevent artifact indexing race conditions.

## [v3.13.0] - 2027-01-01
### Added
- **Major Unified Cross-Platform Release (`Web`, `Windows`, `Linux Ubuntu/Kali`, `Android` `versionCode = 28`):**
  - **Key-free `Connect GitHub`** button & modal inside **Integrations → GitHub** (optional token tucked neatly under Advanced).
  - **GitHub-style `Delete account` Danger Zone** inside **Settings** (live record counts, dual check for Google users, phrase-only `delete my account` for Local users, optional Google Drive backup deletion).
  - **One-time Notification Setup card on the Home page** (`30m`–`6h`, default `3h`, **Enable Reminders** / **Not now**).
  - **Auto-Send Weekly Report** schedule inside **Reports** (`Mon`–`Sun`, direct Gmail API when connected, deduplicated per week, Email App fallback).
  - **File Attachments on Activities & Projects (up to 5 MB per file):** upload PDF, images (PNG/JPG/WebP/GIF), TXT/MD/CSV, Office docs, and ZIP files stored per-user in IndexedDB (`patprs_files_v1`), with inline image/text preview, safe type allowlist, blocked executable/HTML/SVG guard, Android multi-file picker + `FileProvider` open/share, and lightweight metadata only in `localStorage`/Drive sync.
### Fixed
- **New Year IST timezone fix** (`db.js`, `domain.js`): `first_login_year` now converts UTC ISO timestamps to IST year so new accounts created between `00:00–05:30 IST` on Jan 1 stay in the current year.

## [v3.12.0] - 2026-12-31
### Changed
- **Unified `v3.12.0` Cross-Platform Release (Web, Windows, Linux & Android):**
  - Includes **Google Search Console verification meta tag** inside `web-app/web/index.html` and Android asset bundle for live `https://hackerg3121.github.io/PATPRS/` ownership verification.
  - Aligned version `3.12.0` (`versionCode = 27` on Android) and freshly rebuilt **Windows single `PATPRS-Setup.exe`**, **Linux Ubuntu/Kali `.deb` & `.tar.gz`**, and **Android APK** in `releases/v3.12.0/`.
  - Added **`Connect GitHub`** button right inside **Integrations → GitHub** as an easy alternative to manually pasting a GitHub key: instant key-free public account connect (with profile verification, avatar & repo count), auto-username detection if a token is provided, one-click pre-filled GitHub token helper link, **`Switch Account`**, and **`Disconnect`**.
  - Added GitHub-style **Danger Zone — Delete Account** inside **Settings** (`systemViews.js`, `db.js`, `driveSync.js`, `components.css`): shows live record counts, optional Google Drive backup deletion, dual verification (`Your email` + exact phrase `delete my account` for Google users; `delete my account` only for Local users), permanently wipes all per-user local data & secrets, and signs out cleanly.
  - Added **one-time Notification Setup card on the Home page** (`coreViews.js`, `reminders.js`, `constants.js`): pick your reminder timer (`30m`–`6h`, default `3h`) and tap **Enable Reminders** (or **Not now**) once — never shown again afterward, and notifications fire automatically by timer (changeable anytime in Settings).
  - Added **Auto-Send Weekly Report** setup inside **Reports** (`insightViews.js`, `domain.js`, `app.js`, `constants.js`): choose Enabled/Disabled + day of week (`Mon`–`Sun`), automatically saves the previous week snapshot and sends via Gmail API when connected (deduplicated per week, with graceful Email App prompt fallback).

## [v3.11.0] - 2026-12-31
### Changed
- **All-in-One Google Sign-In (`drive.file` + `calendar.events` + `calendar.calendarlist.readonly` + `gmail.send`):**
  - Signing in with Google on **Web, Windows, or Android** now requests **all required Google APIs in ONE single consent prompt** (with graceful fallback to Drive-only if optional Calendar/Gmail scopes aren't approved yet).
  - Reuses the single granted access token across **Google Drive**, **Google Calendar**, and **Gmail Send** automatically (`auth.js`, `config.js`, `MainActivity.kt`).
  - Automatically syncs **Google Calendar** in the background right after Sign-In completes (`app.js`).
  - Includes the single all-in-one **`PATPRS-Setup.exe`** (`v3.11.0`) with first-time-only mode picker and instant reopen from the system tray.
### Added
- **Linux Desktop App for Ubuntu & Kali Linux (`linux-app/`):**
  - Universal Debian package **`PATPRS-v3.11.0-linux-all.deb`** (`Architecture: all`, installs via `sudo apt install ./PATPRS-v3.11.0-linux-all.deb`, uninstalls cleanly via `sudo apt remove patprs`).
  - Portable tarball **`PATPRS-v3.11.0-linux.tar.gz`** with rootless per-user `install.sh` / `uninstall.sh`.
  - First-time-only mode chooser (`zenity` / `kdialog` / Tkinter / terminal, saved to `~/.config/patprs/config.json`), Chromium/Chrome/Brave/Edge `--app` standalone window, automatic Node.js / built-in Python 3 offline server (`127.0.0.1:3100`), `.desktop` menu entry with right-click quick actions, and cross-platform Python `.deb` builder (`linux-app/build-deb.py`).

## [v3.10.3] - 2026-12-31
### Changed
- **Single All-in-One Windows Installer (`PATPRS-Setup.exe`):** consolidated all 4 separate Windows `.exe` files into **one single self-extracting `PATPRS-Setup.exe`** (`170 KB`, Python Setup style) handling **Install**, **Modify**, **Repair**, and **Uninstall** inside one unified two-column wizard.
  - Added optional CLI switches: `/install`, `/modify`, `/repair`, `/uninstall`.
  - Wired **Windows Settings → Apps → PATPRS** (`ModifyPath` & `UninstallString`) directly to the unified wizard (`install.ps1 -Mode Modify` / `-Mode Uninstall`), with deferred cleanup in `FormClosed` so `%LOCALAPPDATA%\PATPRS` deletes cleanly with zero locked files.
  - Unified `uninstall.ps1` to delegate to `install.ps1 -Mode Uninstall`, fixed `launch-patprs.ps1` to display crisp `patprs-logo.png` instead of `Icon.ToBitmap()`, replaced the dead-end `"already running in your system tray"` popup with named `EventWaitHandle` window activation, and persisted the chosen mode (`google` / `local`) in `%LOCALAPPDATA%\PATPRS\config.json` so the start chooser only appears on first run (switch anytime from the system tray menu).

## [v3.10.2] - 2026-12-31
### Fixed
- **Android 15 (`targetSdk = 35`) edge-to-edge layout fix** (`MainActivity.kt`): wrapped WebView in a theme-synced `FrameLayout` with dynamic `systemBars() | displayCutout() | ime()` insets so top bar, bottom nav, and soft keyboard never overlap system bars.
- **Google OAuth stale-token `401` loop fix** (`MainActivity.kt`, `auth.js`): added `clearNativeToken()` calling `GoogleAuthUtil.clearToken()` before refreshing Drive, Calendar, and Gmail tokens on Android so expired cached tokens always refresh cleanly.
- **Android lifecycle & stability hardening** (`MainActivity.kt`): saved/restored `pendingEmail` across `onSaveInstanceState` (fixes consent callbacks on low-RAM phones), guarded background executor against shutdown races, fixed permanent Back-button disable bug (`isEnabled` restored in `finally`), and strictly allowlisted/quoted `launch_action` in `onNewIntent` (preventing duplicate launches and unsafe interpolation).
- **Android notification icon fix** (`ReminderReceiver.kt`, `ic_stat_patprs.xml`): replaced multi-layer launcher icon with a crisp monochrome vector silhouette and `#10b981` accent color so status bar notifications render cleanly instead of a white square.
- **Web & sync fixes**: cleared stale Drive `fileId`/`folderId` on HTTP `404` (`driveSync.js`), guarded background Drive sync re-renders while a modal is open (`app.js`), prevented pull-to-refresh inside scrollable tables/heatmaps/lists (`app.js`), stopped auto-landscape Focus Mode from overwriting saved `last_route` (`app.js`), and corrected two-way Calendar subtitle wording (`calendarView.js`).

## [v3.10.1] - 2026-12-31
### Added
- **Smart Windows Installer & Repair suite (`PATPRS-Setup.exe` + ZIP):**
  - Classic **two-column Setup Wizard UI** (brand sidebar with `patprs-logo.png`, crisp white arrow-link rows):
    - **First run (not installed):** `→ Install Now` and `→ Customize installation` (shortcut & launch options).
    - **Next runs (already installed):** **`Modify Setup`** with `→ Modify`, `→ Repair`, and `→ Uninstall`.
  - Updated **Windows ZIP** (`PATPRS-v3.10.1-windows.zip`) with all 3 tools: **Setup** (`Install-PATPRS.bat` / `PATPRS-Setup.exe`), **Repair** (`Repair-PATPRS.bat` / `PATPRS-Repair.exe`), and **Uninstall** (`Uninstall-PATPRS.bat` / `PATPRS-Uninstall.exe`).
  - Enabled **Repair** (`ModifyPath`, `NoRepair = 0`, `Publisher = HackerG`) in **Windows Settings → Apps**.

## [v3.10.0] - 2026-12-30
### Added
- **Daily & Weekly Email Reports (Primary + Alternative CC Email)**:
  - Upgraded **Reports** with **`Today`**, **`Yesterday`**, **`Last 7 Days`**, and **`Prev Week`** views plus top category breakdown chips.
  - Added per-user persisted **`Your Email (Primary)`** (defaults to signed-in Google email) and **`Alternative Email (CC)`** settings synced via Google Drive.
  - Added **`Send via Email App`** (`mailto:` handler added on Android `MainActivity.kt` too — works instantly everywhere), **`Send via Gmail`** (direct send via optional `gmail.send` scope on Web, Windows & Android), and **`Copy Report`**.
  - Expanded automated QA suite (`verifyV3.js`) to **17 checks**.

## [v3.9.1] - 2026-12-30
### Added
- **Sync ALL Google Calendars except Birthdays & Holidays**: lists every calendar in the signed-in Google account (`calendar.calendarlist.readonly` with graceful primary-only fallback), automatically skips Google **Birthdays** and **Holidays** calendars (and `eventType: 'birthday'` events), deduplicates events, shows the source calendar badge on secondary calendars, and expanded `verifyV3.js` to **16 checks**.

## [v3.9.0] - 2026-12-30
### Added
- **Two-way Google Calendar save (`calendar.events`)**: events and meetings created in PATPRS now save directly into your **primary Google Calendar** on the same signed-in Google account.
  - Added **`+ Add Event`** modal (`openEventModal`) on the **Calendar** page and **`+ Add`** shortcut on **Overview**.
  - Added **`Also save to Google Calendar`** checkbox + **Start Time** inside **Log Activity** (auto-checked when selecting **`MEETING`**).
  - Automatic token scope check clears older read-only tokens cleanly so you reconnect once seamlessly.
  - Expanded automated QA suite (`verifyV3.js`) to **15 checks** covering IST timed payloads (with midnight rollover) and all-day events.

## [v3.8.0] - 2026-12-30
### Added
- **Dedicated Google Calendar page** (`Calendar` in the **Workspace** sidebar) with **`Upcoming`**, **`Today`**, and **`Past 7 Days`** tabs, KPI strip, safe **`Join Meet`** / **`Open in Calendar`** links, one-tap **`Log as Meeting`**, and bulk **`Import Past Meetings`**.
### Removed
- **Removed Desktop Monitor mode** across Web App (`desktopView.js`, sidebar entry, auto-sync timer, `domain.js` helpers), local dev server (`/api/desktop-sessions`), Windows launcher/uninstaller/scripts, and Privacy Policy. Replaced its Workspace slot directly with **Google Calendar**.

## [v3.7.0] - 2026-12-30
### Added
- **Google Calendar Read-Only Integration (Events & Meetings)**: connects to **Google Calendar** using the **same signed-in Google account** (`calendar.readonly` incremental OAuth on Web, Windows, and native Android `GoogleAuthUtil`). Displays upcoming events and meetings on **Overview** and inside **Integrations** with safe **`Join Meet`** links, one-tap **`Log`** into Activities, deduplicated **`Import Past Meetings`** (last 7 days), and offline/cross-device caching inside Google Drive.
- Expanded automated QA suite (`verifyV3.js`) to **14 checks** covering Calendar parsing, unsafe link stripping, and meeting deduplication.

## [v3.6.4] - 2026-12-30
### Changed
- **Adaptive GitHub Heatmap (4 months Portrait / 1 year Landscape)**: automatically fits **4 months (`17` weeks)** edge-to-edge in **portrait mode** and the full **1 year (`Jan`–`Dec`, 52–53 weeks)** edge-to-edge in **landscape / desktop mode** with zero horizontal scrollbar (`aspect-ratio: 1 / 1; width: 100%;`), live rotation updates, and year switcher starting strictly from the user's **`first_login_year`**.

## [v3.6.3] - 2026-12-30
### Changed
- **6-Month GitHub Heatmap**: expanded from 4 weeks (`28` days) to **6 months (`26` weeks / `182` days)** with crisp `13px` squares, `Mon`/`Wed`/`Fri` labels, monthly headers, auto-scroll to current week on mobile, and dynamic year switcher starting from the user's **`first_login_year`**.

## [v3.6.2] - 2026-12-30
### Changed
- **4-Week GitHub Heatmap starting from user login year**: tightened the GitHub-style heatmap to **only the last 4 weeks (`28` days, `24px` crisp squares)** with `Mon`/`Wed`/`Fri` labels, month headers, exact GitHub greens, and `Less → More` legend. Year switcher buttons now start strictly from the user's persisted **`first_login_year`** (no empty prior years before signup).
- Expanded automated QA suite (`verifyV3.js`) to **13 checks** including login-year verification and zero legacy Apps Script references.

## [v3.6.1] - 2026-12-30
### Changed
- **GitHub-exact Activity Heatmap**: matched GitHub's contribution graph with full-year `Jan`–`Dec` month labels, `Mon` / `Wed` / `Fri` weekday axis, clean solid `11px` green squares (`#161b22` → `#39d353` dark, `#ebedf0` → `#216e39` light), interactive **year switcher (`2026` / `2025` / `2024`)** with active blue pill, `Less [][][][][] More` legend, tap-to-inspect date/minutes footer, and horizontal scroll auto-aligned to current weeks on mobile.

## [v3.6.0] - 2026-12-30
### Changed
- **GitHub-style 8-Week Focus Consistency Heatmap**: upgraded from a plain 12-week grid to a calendar-aligned **8-week (`Sun–Sat`) GitHub-style heatmap** with weekday labels on the left (`Sun`–`Sat`), week start **date headers** along the top (`Nov 8`, `Nov 15`, ..., `Dec 27`), day-of-month numbers inside each square, cyan outline on **Today**, dimmed future cells for the current week, and full day/date detail on tap (`Wed, 30 Dec 2026 · ...`). Updated `buildHeatmapDays()` default and Analytics heatmap to **8 weeks (56 days)**.

## [v3.5.8] - 2026-12-30
### Changed
- **Sticky To-Do List title header in Landscape Focus Mode**: pinned `.timer-todo-panel .card-header` flush at the top (`position: sticky; top: 0; background: var(--bg-surface);`) with a subtle bottom divider so the **To-Do List** title stays fixed at the top while tasks scroll underneath.

## [v3.5.7] - 2026-12-30
### Fixed
- **Scrollable To-Do List card in Landscape Focus Mode**: matched `.timer-todo-panel` to `.timer-session-card` (`html.landscape-focus`, `padding: 10px 12px`, `overflow-y: auto; overscroll-behavior: contain;`, `> * { flex-shrink: 0; }`) so the entire **To-Do List** card scrolls smoothly inside its 50% box when tasks overflow, while the Timer and outer page stay locked.

## [v3.5.6] - 2026-12-30

### Fixed

- **Scrollable Session Label card in Landscape Focus Mode** (keeping the exact `v3.5.4` layout with all controls visible): enabled contained vertical scrolling inside `.timer-session-card` with `justify-content: flex-start` and `flex-shrink: 0` on children so the heading, label input, **Category**, **Project**, and **Linked Task** are all cleanly visible and scrollable inside their 50% card without moving the rest of the screen.

## [v3.5.4] - 2026-12-30

### Changed

- **Landscape Focus proportions**: resized the timer circle SVG (`width: 100%; height: 100%;` + `clamp(148px, 60vh, 212px)`) and larger countdown digits (`clamp(28px, 9.5vh, 42px)`) to scale cleanly on Android WebView, and split the right column **50 / 50** (`grid-template-rows: minmax(0, 1fr) minmax(0, 1fr)`) between **Session Label** (top) and **To-Do List** (bottom).

## [v3.5.3] - 2026-12-30

### Fixed

- **Landscape Focus Mode scroll lock**: locked the landscape viewport (`html.landscape-focus`, `position: fixed; inset: 0; overflow: hidden; overscroll-behavior: none`), disabled Pull-to-Refresh dragging in landscape focus mode, and scaled the timer ring responsively (`clamp(128px, 50vh, 176px)`) so the entire screen fits cleanly with zero outer page scrolling. Only the To-Do list scrolls inside its own container when tasks overflow.

## [v3.5.2] - 2026-12-30

### Changed

- **Landscape Focus Split refined**: Left column shows **only the Reverse Timer** (bigger `185px` ring, presets, controls). Right column is **split along the X-axis** with **Session Label** on top and a scrollable **To-Do List** below.

## [v3.5.1] - 2026-12-30

### Changed

- **Distraction-free Landscape Focus Mode**: automatically hides the topbar, bottom navigation bar, and sidebar menu list in phone landscape so the **Reverse Timer** and **To-Do List** fill 100% of the screen. Menus reappear automatically when rotating back to portrait.

## [v3.5.0] - 2026-12-30

### Added

- **Auto Landscape Focus Mode** on mobile: rotating your phone to landscape automatically switches to the **Reverse Timer** (`15m / 25m / 45m / 60m` presets) side-by-side with an interactive **To-Do Task List** (check off done, add new tasks inline, or tap any task to link the countdown timer to it). Rotating back to portrait restores your previous screen.

## [v3.4.0] - 2026-12-30

### Added

- **Native mobile polish** on Android & mobile web:
  - Dynamic **status bar & navigation bar theme sync** matching Dark/Light mode (`WindowInsetsControllerCompat`).
  - Subtle **haptic feedback** on navigation, saves, and pull-to-refresh.
  - Long-press launcher **App Shortcuts** (`Log Activity`, `Start Timer`, `Tasks`).
  - **Smart Android Back button** (closes open modal → closes drawer → returns to Overview before exiting).
  - **Pull-to-Refresh** gesture syncing with Google Drive when signed in.
  - **Mobile Quick-Action strip** (`Log`, `Timer`, `Tasks`, `Notes`) on Overview Dashboard.
  - **Last-route restore** so reopening the app lands on your previous screen.
  - Disabled WebView zoom jitter, overscroll glow, and mobile tap highlight flashes.

## [v3.3.0] - 2026-12-29

### Added

- **Recurring Activity Check-In Push Notifications** (default **every 3 hours**, customizable 15m–12h in Settings, instant **Send Test Notification**, `BOOT_COMPLETED` reschedule on Android, browser Notification API on Web/Windows). Tapping the notification opens **PATPRS → Quick Log Activity**.
- **Native Android Home-Screen Widget (`PATPRS Quick Log`)** showing Today's Focus, Active Streak, Open Tasks, active check-in interval, and a one-tap **`+ Log Current Activity`** button synced live from the app.
- Built `releases/v3.3.0/{windows,android}/` packages.

## [v3.2.1] - 2026-12-29

### Added

- Connected public **Google OAuth 2.0 Web Client ID** in `web-app/web/config.js` so **Web** (`hackerg3121.github.io`, `patprs.netlify.app`, `localhost:3100`), **Windows**, and **Android** all share the exact same Gmail + Drive sync (`My Drive / PATPRS Data / patprs_v3_database.json`).
- Updated Windows desktop launcher (`PATPRS.exe` / `launch-patprs.ps1`) to open the live HTTPS Web App for **Sign in with Google** and `localhost:3100` for **Offline Workspace**.
- Published fresh `releases/v3.2.1/{windows,android}/` packages.

## [v3.2.0] - 2026-12-29

### Added

- **Native Android Google Sign-In** (`play-services-auth:21.3.0`) — native Gmail picker right over the app with background `GoogleAuthUtil` Drive token refresh (`drive.file` scope).
- Dynamic Google Identity Services loader (`loadGisScript`) and `clearAllGoogleState()` reset helper in `auth.js`.
- **Privacy Policy** (`privacy.html`) and **Terms of Service** (`terms.html`) linked from Sign-In card.
- PNG app logo kit under `assets/` (`120x120`, `256x256`, `512x512`, `patprs-logo.svg`).
- Automated **GitHub Pages** deployment workflow (`.github/workflows/pages.yml`).

## [v3.1.1] - 2026-12-29

### Added

- Full **Android landscape mode** (`android:screenOrientation="fullSensor"`, state-preserving `configChanges`, responsive landscape CSS, `"orientation": "any"`).
- **Windows one-click Installer & Uninstaller** — both `.exe` (`PATPRS-Setup.exe`, `PATPRS-Uninstall.exe`, `PATPRS.exe`) and `.bat`/`.ps1` scripts inside `PATPRS-v3.1.1-windows.zip`.
- Organized versioned builds inside `releases/v3.1.1/{windows,android}/` and `releases/v3.1.0/{windows,android}/`.

## [v3.1.0] - 2026-12-29

### Added

- Complete removal of Google Apps Script dependencies (100% self-hosted `web-app/web/`).
- Persistent login across app/browser restarts and exact 2-option start screen (`Sign in with Google` & `Local Database`).
- **Desktop Monitor Auto-Sync** (every 30s, pushes laptop sessions to Google Drive when signed in).

## [v3.0.5] - 2026-12-29

### Added

- Automated **GitHub Actions** CI (`ci.yml`) running automated QA verification on every push and pull request.
- Automated **GitHub Releases** workflow (`release.yml`) packaging and attaching Android APK and Windows App zip assets automatically on version tags.
- Standard repository community files: `LICENSE` (MIT), `CONTRIBUTING.md`, `SECURITY.md`, issue templates, and pull request template.
- Termux-style download badges and direct download links in `README.md`.

## [v3.0.4] - 2026-12-29

### Added

- Final restructured layout: `web-app/`, `windows-app/`, and `android-app/`.
- Ready-to-install `android-app/PATPRS-v3-final.apk` (`com.hackerg.patprs.v3`, works without Developer Mode).
- Native Windows desktop launcher with System Tray, custom `patprs.ico`, and Desktop/Start Menu shortcuts.
- Packaged portable Windows release zip (`releases/PATPRS-v3.0.4-windows.zip`).

### Fixed

- Google **AccountChooser** routing for multi-account safety on Android and Windows.
- Auto sign-in flow when running inside the Google Apps Script Web App (`executeAs: USER_ACCESSING`).
- Removed deprecated WebView `databaseEnabled` warning (`0` Kotlin warnings).

## [v3.0.3] - 2026-12-28

### Added

- **Desktop Monitor** module with privacy blocklist, keyword-to-category mapping, deduplicated import, and live laptop sync endpoint (`/api/desktop-sessions`).
- Pure PowerShell Windows companion (`windows-app/desktop-monitor/monitor.ps1`, `start-monitor.bat`).

## [v3.0.2] - 2026-12-28

### Changed

- Simplified theme selector to **Dark / Light** only, including directly on the Sign-In screen.
- Replaced text glyph with custom emerald/cyan **shield-pulse** SVG/vector logo across Web, Windows, and Android.

## [v3.0.1] - 2026-12-28

### Changed

- Streamlined Sign-In screen to only **Sign in with Google** and **Try Offline** (removed OAuth Client ID setup prompts).
- Connected standalone Google Apps Script backend (`executeAs: USER_ACCESSING`, least-privilege `drive.file` scope).

## [v3.0.0] - 2026-12-28

### Added

- Complete v3 ground-up rebuild with all 19 productivity modules and Notion-style Knowledge Base.
- Strict per-user account isolation (`patprs_u_<subId>_db` local cache + private Google Drive JSON file per user).
- Multi-device `updated_at` timestamp merge, formula-injection guards, redacted logs, and zero `innerHTML` rendering.
