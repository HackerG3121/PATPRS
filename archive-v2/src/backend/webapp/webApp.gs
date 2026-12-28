/**
 * PATPRS 2.0 — Google Apps Script Web App Entry Point
 *
 * Serves the Single-Page Dashboard via HtmlService and exposes `include()`
 * so our modular CSS and JS partials inside src/frontend/ inject cleanly.
 */

function doGet() {
  const template = HtmlService.createTemplateFromFile('frontend/index');
  template.appName = Constants.APP_NAME;
  template.appVersion = Constants.APP_VERSION;
  template.timezone = Constants.TIMEZONE;

  return template
    .evaluate()
    .setTitle(Constants.APP_NAME + ' — Personal Activity Tracker')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/**
 * Disabled placeholder for future Windows & Android activity ingestion (Phases 9–10).
 * Intentionally rejects all POST requests in v2.0 MVP so there is zero open attack surface.
 */
function doPost() {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: false,
      error: {
        code: 'NOT_IMPLEMENTED',
        message: 'External ingestion endpoint is disabled in PATPRS 2.0 MVP.',
      },
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Server-side template helper used inside HTML files:
 *   <?!= include('frontend/styles/tokens'); ?>
 *
 * Note: Only includes static project files from an explicit path prefix
 * so nothing outside src/frontend/ can ever be pulled in.
 */
function include(filename) {
  const safePath = String(filename || '').trim();
  if (safePath.indexOf('frontend/') !== 0 || safePath.indexOf('..') !== -1) {
    throw AppErrors.forbidden('Disallowed template include path.');
  }
  return HtmlService.createHtmlOutputFromFile(safePath).getContent();
}
