# PATPRS 2.0 — One-Command Google Apps Script Deployment Helper
# Run this yourself in PowerShell inside d:\Projects\PATPRS:
#   powershell -ExecutionPolicy Bypass -File dev\deploy-gas.ps1
#
# Prerequisites (10 seconds):
#   Open https://script.google.com/home/usersettings and toggle "Google Apps Script API" ON.

$ErrorActionPreference = "Stop"

Write-Host "`n=== PATPRS 2.0 -> Google Apps Script Deploy ===" -ForegroundColor Cyan

# Step 1: Authenticate with Google (only if not already signed in)
if (-not (Test-Path "$env:USERPROFILE\.clasprc.json")) {
  Write-Host "`n[1/4] Signing in with Google OAuth (opens your browser)..." -ForegroundColor Green
  & npx.cmd -y @google/clasp login
  if ($LASTEXITCODE -ne 0) { throw "clasp login failed." }
} else {
  Write-Host "`n[1/4] Existing Google clasp login found — skipping sign-in." -ForegroundColor DarkCyan
}

# Step 2: Create Google Sheet + bound Apps Script project (only if .clasp.json missing)
if (-not (Test-Path ".clasp.json")) {
  Write-Host "`n[2/4] Creating real Google Sheet 'PATPRS 2.0 - LIVE'..." -ForegroundColor Green
  & npx.cmd -y @google/clasp create --type sheets --title "PATPRS 2.0 - LIVE" --rootDir src
  if ($LASTEXITCODE -ne 0) { throw "clasp create failed. Make sure Google Apps Script API is ON at https://script.google.com/home/usersettings" }

  # Preserve our least-privilege appsscript.json manifest (clasp create may overwrite it)
  Write-Host "Restoring verified least-privilege src\appsscript.json..." -ForegroundColor DarkCyan
  git checkout -- src/appsscript.json
} else {
  Write-Host "`n[2/4] Existing .clasp.json found — updating linked project." -ForegroundColor DarkCyan
}

# Step 3: Push all src/ files
Write-Host "`n[3/4] Pushing PATPRS 2.0 backend & frontend files..." -ForegroundColor Green
& npx.cmd -y @google/clasp push --force
if ($LASTEXITCODE -ne 0) { throw "clasp push failed." }

# Step 4: Open Apps Script editor for bootstrapDatabase() & Deploy Web App
Write-Host "`n[4/4] Opening Apps Script editor..." -ForegroundColor Green
& npx.cmd -y @google/clasp open

Write-Host "`n=== Next 2 clicks in your browser ===" -ForegroundColor Cyan
Write-Host "1. Open backend/core/bootstrap.gs -> select 'bootstrapDatabase' -> click Run (approve permissions)."
Write-Host "2. Click Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Only myself -> Deploy!"
Write-Host "   Bookmark the Web App URL — it works on BOTH laptop and phone!`n"
