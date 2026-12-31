<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Developer Tooling (`dev/`)

Zero-dependency scripts to run, sync, bump versions, and verify all 4 platforms.

| Script | Purpose |
| --- | --- |
| `localServer.js` | Static dev server for `web-app/web/` at `http://localhost:3100` |
| `syncWebToAndroid.js` | Mirrors `web-app/web/` into `android-app/app/src/main/assets/www/` |
| `verifyV3.js` | Runs all **18 automated QA, security & parity checks** (syntax, zero `innerHTML`, formula guard, secret redaction, multi-user isolation, Drive/Calendar/Reports, 5 MB file attachments, Android parity) |
| `bumpVersion.js` | Updates watermark headers & version literals across Web, Windows, Linux & Android in one command |

## Quick Usage
```bash
node dev/localServer.js              # Run web app locally at http://localhost:3100
node dev/syncWebToAndroid.js         # Sync web-app/web/ -> android-app assets
node dev/verifyV3.js                 # Run all 18 automated checks
node dev/bumpVersion.js 3.15.0 30     # Bump version + Android versionCode
```
