<!-- © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Developer Tooling (`dev/`)

| Script | Purpose |
| --- | --- |
| `localServer.js` | Zero-dependency static dev server for `web-app/web/` at `http://localhost:3100` |
| `syncWebToAndroid.js` | Mirrors `web-app/web/` into `android-app/app/src/main/assets/www/` |
| `verifyV3.js` | Runs all **17 automated QA, security & parity checks** (zero `innerHTML`, formula guard, secret redaction, multi-user isolation, Drive/Calendar/Reports, Android parity) |

## Quick Usage
```bash
node dev/localServer.js
node dev/syncWebToAndroid.js
node dev/verifyV3.js
```
