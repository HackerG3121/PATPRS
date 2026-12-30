<!-- © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Self-Hosted Web App (`v3.9.1`)

`web-app/web/` is a **100% static web application** (HTML5, CSS3, vanilla JavaScript, Chart.js) with **zero Google Apps Script dependency**. Deploy it on **any** static host you control.

## Folder Structure
```text
web-app/
├── README.md
└── web/
    ├── index.html          # App entry point & script loader
    ├── config.js           # Public OAuth 2.0 Client ID & scopes (no secrets)
    ├── manifest.json       # PWA metadata
    ├── privacy.html        # Privacy Policy (Drive + Calendar scopes)
    ├── terms.html          # Terms of Service
    ├── assets/logo.svg     # Shield-pulse vector logo
    ├── styles/
    │   ├── tokens.css      # Dark/Light theme design tokens
    │   ├── layout.css      # App shell, responsive nav & landscape Focus Mode
    │   └── components.css  # Cards, modals, tables, GitHub heatmap & UI kit
    └── js/
        ├── app.js          # Auth gate, router, sync pill, Ctrl+K palette
        ├── core/           # constants, security, theme, auth, driveSync, calendarSync, db, ui, charts, reminders
        ├── services/       # domain.js (CRUD, rollups, heatmap, analytics, reports, search, backups)
        └── views/          # coreViews, calendarView, growthViews, insightViews, systemViews
```

## Key Features
- **Two clean start options:** **Sign in with Google** (cross-device Drive sync) or **Local Database** (device-only).
- **Two-way Google Calendar:** Syncs all Google Calendars (excluding **Birthdays & Holidays**), creates new events & meetings from the app (`calendar.events` + `calendar.calendarlist.readonly`).
- **Adaptive GitHub Heatmap:** **4 months** in portrait, full **1 year** in landscape/desktop, starting from the user's `first_login_year`.
- **Landscape Focus Mode:** Reverse countdown timer + 50/50 scrollable **Session Label** & sticky-title **To-Do List**.
- **Strict DOM safety:** Zero `innerHTML`, `outerHTML`, or `document.write`.

## Deploy on Your Own Server
Copy `web-app/web/` to Nginx, Apache, Caddy, Netlify, Cloudflare Pages, Vercel, or GitHub Pages (`.github/workflows/pages.yml` deploys automatically on push to `main`).
