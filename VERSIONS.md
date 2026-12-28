# PATPRS — Versions, Live Links & References

Complete release history, live deployment URLs, local paths, and technical references for **PATPRS** (Personal Activity Tracking & Progress Reporting System).

---

## Repository
- **GitHub:** https://github.com/HackerG3121/PATPRS
- **Clone URL:** `https://github.com/HackerG3121/PATPRS.git`
- **Default Branch:** `main`
- **Latest Tag:** `v3.0.4`

---

## Current Final Release — PATPRS v3 (`v3.0.4`)

Organized cleanly into three top-level app folders:
- **`web-app/`** — 19-module HTML/CSS/JS frontend + Google Apps Script (`USER_ACCESSING`, `drive.file`) backend
- **`windows-app/`** — Native Windows desktop launcher (System Tray, custom `patprs.ico`, Desktop/Start Menu shortcuts) + privacy-first **Desktop Monitor**
- **`android-app/`** — Kotlin/Gradle Android project + ready-to-install **`PATPRS-v3-final.apk`** (`com.hackerg.patprs.v3`, works without Developer Mode)

### Live Links (v3)
| Resource | Link / Reference |
| --- | --- |
| **v3 Live Web App (`@5`)** | https://script.google.com/macros/s/AKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ/exec |
| **v3 Google AccountChooser URL** | https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ%2Fexec |
| **v3 Apps Script Project** | https://script.google.com/d/1DCy0hPRtjTL_yDC0vynlsxu2Trw8xNlpva_asGWKepY9Cd58LwGEnqKB/edit |
| **v3 Deployment ID** | `AKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ` (`@5`) |
| **v3 Final Android APK** | [`android-app/PATPRS-v3-final.apk`](android-app/PATPRS-v3-final.apk) (`3.51 MB`, `com.hackerg.patprs.v3`) |
| **v3 Local Dev Server** | `http://localhost:3100` (`node dev/localServer.js`) |
| **v3 Desktop Monitor API** | `http://localhost:3100/api/desktop-sessions` |
| **v3 Windows Icon** | [`windows-app/patprs.ico`](windows-app/patprs.ico) |
| **v3 Web Logo SVG** | [`web-app/web/assets/logo.svg`](web-app/web/assets/logo.svg) |
| **v3 Per-User Drive Storage Path** | `My Drive / PATPRS Data / patprs_v3_database.json` (private inside each user's own Google account) |

### v3 Version History
| Version | Summary |
| --- | --- |
| **`v3.0.4`** | Final restructured workspace (`web-app/`, `windows-app/`, `android-app/`, `dev/`, `archive-v2/`); Google **AccountChooser** routing in Chrome + fallback button; auto sign-in inside Apps Script Web App; `PATPRS-v3-final.apk` (`0` Kotlin warnings); Windows desktop launcher & shortcuts. |
| **`v3.0.3`** | Added **Desktop Monitor** module (`desktopView.js`, domain rules, privacy blocklist, deduplicated import, `/api/desktop-sessions`) + pure PowerShell Windows companion (`windows-app/desktop-monitor/monitor.ps1`, `start-monitor.bat`). |
| **`v3.0.2`** | Theme simplified to **Dark / Light only** (removed `System Default`, added toggle on Sign-In home page); replaced `>_` glyph with custom emerald/cyan **shield-pulse** SVG/vector logo across web & Android. |
| **`v3.0.1`** | Removed all OAuth Client ID setup prompts; Sign-In screen streamlined to **Sign in with Google** & **Try Offline**; wired Apps Script `executeAs: USER_ACCESSING` backend (`drive.file`). |
| **`v3.0.0`** | Ground-up v3 rebuild: all 19 modules, Notion-style Knowledge Base (`/` slash menu, 5 templates, interactive checkboxes, toggles, callouts, tables, `[[wiki links]]`, backlinks), 12-week heatmap, click-through charts, strict per-user `sub` local cache isolation, `updated_at` Drive merge, zero `innerHTML`, formula-injection guard, secret redaction. |

---

## Previous Legacy Release — PATPRS 2.0 (`archive-v2/`)

Preserved inside [`archive-v2/`](archive-v2/) for reference and rollback safety.

### Legacy Links (v2)
| Resource | Link / Reference |
| --- | --- |
| **v2 Live Web App (`@4`)** | https://script.google.com/macros/s/AKfycbyRM8vTlTlzqui6ugKxMEDemLJTZ8nSA-Y_UQc-6QF7xBzN7JHuG2UGpiOoPrxH0WYCUg/exec |
| **v2 Apps Script Project** | https://script.google.com/d/1gqATXHeN6nT6aGdOR1s1voVGdKCZ7Cn5-BGH_sssEZe5QTIGo1pV4e11/edit |
| **v2 Deployment ID** | `AKfycbyRM8vTlTlzqui6ugKxMEDemLJTZ8nSA-Y_UQc-6QF7xBzN7JHuG2UGpiOoPrxH0WYCUg` (`@4`) |
| **v2 Google Sheet** | https://drive.google.com/open?id=12e3d-0Kv7bE91dvdfOP7Ql51fjQT6J_P5xiOqyVMVek |
| **v2 Key Commits** | `d5cddcd`, `4ab6bb2`, `dff0966`, `5945062`, `6b5df99`, `8e2bbf8`, `964a3ff`, `694d633` |

---

## Documentation & Verification Scripts
- **Master README:** [`README.md`](README.md)
- **Architecture:** [`ARCHITECTURE.md`](ARCHITECTURE.md)
- **Project Plan:** [`PROJECT_PLAN.md`](PROJECT_PLAN.md)
- **QA Suite (11/11 Checks):** `node dev/verifyV3.js`
- **Bundle Web → Apps Script:** `node dev/buildGas.js`
- **Sync Web → Android Assets:** `node dev/syncWebToAndroid.js`
- **Windows App Guide:** [`windows-app/README.md`](windows-app/README.md)
- **Desktop Monitor Guide:** [`windows-app/desktop-monitor/README.md`](windows-app/desktop-monitor/README.md)

## Security & Excluded Files
Never committed to Git (blocked by [`.gitignore`](.gitignore)):
- `.clasprc.json`, `.clasp.json`, OAuth tokens, GitHub PATs, `.env`, private keys
- `windows-app/desktop-monitor/sessions.json` and local backups/exports
- Gradle build caches, `local.properties`, and unsigned `*.exe` files
