# Contributing to PATPRS

Thank you for helping improve **PATPRS**!

## How to Contribute
1. Fork the repository and create a branch from `main`.
2. Keep changes minimal, modular, and clean across `web-app/`, `windows-app/`, `linux-app/`, and `android-app/`.
3. Never commit secrets, OAuth tokens, `.clasprc.json`, `.clasp.json`, or personal activity logs (`sessions.json`, backups).
4. Run the automated verification suite before opening a Pull Request:
   ```text
   node dev/verifyV3.js
   ```
   When changing `web-app/web/`, also run `node dev/syncWebToAndroid.js` so Android assets stay in sync.
5. Open a Pull Request describing **what** changed, **why**, and any verification steps completed.

## Code Guidelines
- Avoid raw HTML string injection (`innerHTML`, `outerHTML`, `document.write`) — use safe DOM helpers in `web-app/web/js/core/ui.js`.
- Guard spreadsheet/CSV exports against formula injection (`=`, `+`, `-`, `@`).
- Keep integrations least-privilege and read-only wherever possible.
