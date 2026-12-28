/**
 * PATPRS v3 — Bundles web/ into a single self-contained gas/Index.html
 * for deployment via Google Apps Script (`executeAs: USER_ACCESSING`).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'web-app', 'web');
const OUT = path.join(ROOT, 'web-app', 'gas', 'Index.html');

const cssFiles = [
  'styles/tokens.css',
  'styles/layout.css',
  'styles/components.css',
];

const jsFiles = [
  'config.js',
  'js/core/constants.js',
  'js/core/security.js',
  'js/core/theme.js',
  'js/core/auth.js',
  'js/core/driveSync.js',
  'js/core/db.js',
  'js/core/ui.js',
  'js/core/charts.js',
  'js/services/domain.js',
  'js/views/coreViews.js',
  'js/views/desktopView.js',
  'js/views/growthViews.js',
  'js/views/insightViews.js',
  'js/views/systemViews.js',
  'js/app.js',
];

const cssBundle = cssFiles.map((f) => fs.readFileSync(path.join(WEB, f), 'utf8')).join('\n');
const jsBundle = jsFiles.map((f) => {
  const src = fs.readFileSync(path.join(WEB, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `\n/* === ${f} === */\n${src}`;
}).join('\n');

const html = `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#090d14">
  <title>PATPRS — Personal Activity Tracker</title>
  <script>
    (function () {
      try {
        var pref = localStorage.getItem('patprs_v3_theme');
        var active = pref === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', active);
      } catch (e) {}
    })();
  </script>
  <style>
${cssBundle}
  </style>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js" defer></script>
</head>
<body>
  <div id="app-root"></div>
  <script>
${jsBundle}
  </script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html, 'utf8');
console.log(`Built gas/Index.html (${Math.round(html.length / 1024)} KB)`);
