<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Self-Hosted Web App (`v3.15.0`)

`web-app/web/` is a **100% static web application** (HTML5, CSS3, vanilla JavaScript, Chart.js) with **zero Google Apps Script dependency**. Deploy it on **any** static host you control.

## Folder Structure
```text
web-app/
├── README.md
└── web/
    ├── index.html          # App entry point, script loader & Search Console meta tag
    ├── config.js           # Public OAuth 2.0 Client ID & unified ALL_GOOGLE_SCOPES (no secrets)
    ├── manifest.json       # PWA metadata
    ├── privacy.html        # Privacy Policy (Drive + Calendar + Gmail scopes)
    ├── terms.html          # Terms of Service
    ├── assets/logo.svg     # Shield-pulse vector logo
    ├── styles/
    │   ├── tokens.css      # Dark/Light theme design tokens
    │   ├── layout.css      # App shell, logo-only nav, responsive & landscape Focus Mode
    │   └── components.css  # Cards, modals, tables, attachments, GitHub heatmap & UI kit
    └── js/
        ├── app.js          # Auth gate, router, sync pill, Ctrl+K palette, pull-to-refresh
        ├── core/           # constants, security, theme, auth, driveSync, calendarSync, db, files, reportPdf, ui, charts, reminders
        ├── services/       # domain.js (CRUD, rollups, heatmap, analytics, email reports, search, backups)
        └── views/          # coreViews, calendarView, growthViews, insightViews, systemViews
```

## Key Features
- **5 MB File Attachments (`files.js`):** Upload PDF, images, Office docs, TXT/MD/CSV, and ZIP files on **Activities** & **Projects** (per-user IndexedDB storage with inline preview & strict security allowlist).
- **Logo-Only Navigation:** Zero hamburger `≡` icons — click/tap the **PATPRS logo** to toggle sidebar/drawer on desktop & mobile.
- **All-in-One Google Sign-In:** Requests **Drive**, **two-way Calendar**, and **Gmail Send** in one single consent prompt (or choose **Local Database** offline).
- **Daily & Weekly Email Reports:** Primary + optional Alternative CC email via Email App (`mailto:`), direct Gmail API, Auto-Send Weekly option, or Copy.
- **Adaptive GitHub Heatmap:** **4 months** in portrait, full **1 year** in landscape/desktop, starting from `first_login_year`.
- **Landscape Focus Mode:** Reverse countdown timer + 50/50 scrollable **Session Label** & sticky-title **To-Do List**.
- **Strict DOM safety:** Zero `innerHTML`, `outerHTML`, or `document.write`.

## Deploy on Your Own Server
Copy `web-app/web/` to Nginx, Apache, Caddy, Netlify, Cloudflare Pages, Vercel, or GitHub Pages (`.github/workflows/pages.yml` deploys automatically on push to `main`).
