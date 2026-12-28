# Security Policy

## Reporting a Vulnerability
If you discover a security or privacy issue in **PATPRS**, please do **not** open a public issue with sensitive details.

Instead, report it privately via **GitHub Security Advisories** (`Security → Advisories → Report a vulnerability`) on https://github.com/HackerG3121/PATPRS.

## Security Design
- **Per-user data isolation:** Each Google account stores its data privately inside its own Google Drive (`PATPRS Data/patprs_v3_database.json`) using the least-privilege `drive.file` scope.
- **No secrets in the repo:** OAuth credentials, tokens, `.clasprc.json`, `.env`, and personal activity exports are excluded via `.gitignore`.
- **Safe rendering:** Zero `innerHTML` / `outerHTML` / `document.write` across `web-app/web/`.
- **Safe exports:** Formula-injection guards sanitize `=`, `+`, `-`, `@` prefixes.
- **Privacy-first Desktop Monitor:** Opt-in active-window tracking only; no keystrokes, no screenshots, and configurable keyword exclusion blocklist.
