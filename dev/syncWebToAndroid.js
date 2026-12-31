/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Copies web/ assets into android/app/src/main/assets/www/
 * Zero manual copy-paste required.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'web-app', 'web');
const DST = path.join(ROOT, 'android-app', 'app', 'src', 'main', 'assets', 'www');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, dstPath);
    else fs.copyFileSync(srcPath, dstPath);
  }
}

if (fs.existsSync(DST)) fs.rmSync(DST, { recursive: true, force: true });
copyDir(SRC, DST);
console.log('Synced web-app/web/ -> android-app/app/src/main/assets/www/');
