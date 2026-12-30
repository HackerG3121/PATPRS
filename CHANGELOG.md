# Changelog

All notable changes to **PATPRS** are documented here.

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
