/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS — Single-Command Version Bumper
 * Updates watermark headers and version strings across Web, Windows, Linux & Android.
 *
 * Usage:
 *   node dev/bumpVersion.js <newVersion> [androidVersionCode]
 * Example:
 *   node dev/bumpVersion.js 3.14.0 29
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const newVer = String(process.argv[2] || '').replace(/^v/i, '').trim();
const newCode = process.argv[3] ? Number(process.argv[3]) : null;

if (!/^\d+\.\d+\.\d+$/.test(newVer)) {
  console.error('Usage: node dev/bumpVersion.js <X.Y.Z> [androidVersionCode]');
  process.exit(1);
}
if (newCode !== null && (!Number.isInteger(newCode) || newCode <= 0)) {
  console.error('androidVersionCode must be a positive integer.');
  process.exit(1);
}

const SKIP_DIRS = new Set(['.git', 'node_modules', '.gradle', 'build', '.kotlin', 'archive-v2', '__pycache__']);
const TEXT_EXTS = new Set(['.js', '.kt', '.xml', '.kts', '.ps1', '.sh', '.py', '.cs', '.css', '.html', '.md', '.yml', '.yaml']);

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      if (rel === 'android-app/app/src/main/assets/www') continue;
      if (/^releases\/v\d/.test(rel)) continue;
      walk(full, out);
    } else if (TEXT_EXTS.has(path.extname(e.name).toLowerCase())) {
      if (rel === 'CHANGELOG.md') continue;
      out.push({ full, rel });
    }
  }
}

let touched = 0;
function updateFile(rel, fn) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return;
  const orig = fs.readFileSync(full, 'utf8');
  const next = fn(orig);
  if (next !== orig) {
    fs.writeFileSync(full, next, 'utf8');
    touched++;
    console.log('  updated:', rel);
  }
}

// 1. Update all © 2026 HackerG · PATPRS vX.Y.Z watermark headers
const files = [];
walk(ROOT, files);
files.forEach(({ full, rel }) => {
  const orig = fs.readFileSync(full, 'utf8');
  const next = orig.replace(/(© 2026 HackerG · PATPRS v)\d+\.\d+\.\d+/g, `$1${newVer}`);
  if (next !== orig) {
    fs.writeFileSync(full, next, 'utf8');
    touched++;
    console.log('  header:', rel);
  }
});

// 2. Update explicit version literals across platforms
updateFile('web-app/web/js/core/constants.js', (s) =>
  s.replace(/const APP_VERSION = '\d+\.\d+\.\d+';/, `const APP_VERSION = '${newVer}';`)
);
updateFile('android-app/app/build.gradle.kts', (s) => {
  let out = s.replace(/versionName = "\d+\.\d+\.\d+"/, `versionName = "${newVer}"`);
  if (newCode !== null) out = out.replace(/versionCode = \d+/, `versionCode = ${newCode}`);
  return out;
});
updateFile('windows-app/build-all-exe.ps1', (s) =>
  s.replace(/\[string\]\$Version = '\d+\.\d+\.\d+'/, `[string]$Version = '${newVer}'`)
);
updateFile('windows-app/install.ps1', (s) =>
  s.replace(/\$AppVersion = '\d+\.\d+\.\d+'/, `$AppVersion = '${newVer}'`)
);
updateFile('windows-app/launch-patprs.ps1', (s) =>
  s.replace(/PATPRS v\d+\.\d+\.\d+ · Built by HackerG/, `PATPRS v${newVer} · Built by HackerG`)
);
updateFile('linux-app/build-deb.py', (s) =>
  s.replace(/VERSION = sys\.argv\[1\] if len\(sys\.argv\) > 1 else "\d+\.\d+\.\d+"/, `VERSION = sys.argv[1] if len(sys.argv) > 1 else "${newVer}"`)
);
updateFile('linux-app/install.sh', (s) =>
  s.replace(/Installing PATPRS v\d+\.\d+\.\d+ to:/, `Installing PATPRS v${newVer} to:`)
);
updateFile('linux-app/patprs-launcher.sh', (s) =>
  s.replace(/APP_VERSION="\d+\.\d+\.\d+"/, `APP_VERSION="${newVer}"`)
);

console.log(`\nBumped to v${newVer}${newCode !== null ? ` (Android versionCode=${newCode})` : ''} — ${touched} file updates.`);
