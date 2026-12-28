# PATPRS 2.0 — Personal Activity Tracking & Progress Reporting System

A zero-cost, single-user, privacy-first personal productivity web application built with **HTML5, CSS3, vanilla JavaScript, Chart.js, Google Apps Script, and Google Sheets**.

- Architecture & schema: [ARCHITECTURE.md](ARCHITECTURE.md)
- Phased roadmap: [PROJECT_PLAN.md](PROJECT_PLAN.md)
- Current phase: **Phase 1 — Foundation, Dark UI Shell, Custom Categories & Settings**

---

## Core Rules & Guarantees
- **Single automation only (enabled in Phase 6):** Weekly report email every Monday at 8:00 AM (`Asia/Kolkata`). Daily reports, monthly reports, reminders, and automatic background sync remain disabled.
- **Zero invented data:** Empty databases show empty states (`0` / "No records yet"), never fake demo metrics.
- **Read-only, least-privilege scopes:** Phase 1 requests only `spreadsheets`. Later phases add `drive.file`, `script.send_mail`, `script.scriptapp`, `calendar.readonly`, `tasks.readonly`, and `script.external_request` only when approved.
- **Secrets stay out of Sheets & Git:** Future API tokens (e.g., GitHub PAT) are stored exclusively in `PropertiesService.getUserProperties()`.
- **Access control:** Always deploy as **Execute as: Me** and **Who has access: Only myself**.

---

## Phase 1 Setup (Manual — Only When You Choose to Connect Your Google Account)

> Nothing has been deployed or connected automatically. Follow these steps when you are ready to test Phase 1 on a **DEV Google Sheet** first.

1. Create a new Google Sheet named `PATPRS 2.0 - DEV`.
2. Open **Extensions → Apps Script** inside that Sheet (container-bound script is easiest for beginners).
3. Copy the contents of `src/` into your Apps Script project (using the same names, e.g., `backend/config/constants`, `frontend/index`, etc.), **OR** use Google's `clasp` CLI locally with `"rootDir": "src"` in your local `.clasp.json` (git-ignored).
4. In Apps Script **Project Settings**, enable **"Show `appsscript.json` manifest file in editor"** and paste `src/appsscript.json`.
5. Select the function `bootstrapDatabase` in `backend/core/bootstrap.gs` and click **Run** (approve Google's Sheets permission prompt).
   - Running `bootstrapDatabase()` creates all **16 database tabs** with frozen dark headers and Plain Text (`@`) formatting for IDs/ISO dates.
   - Running it a second time makes **zero duplicate tabs** and preserves all existing edits.
6. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Only myself`
7. Open the Web App URL.

---

## Phase 1 Verification Checklist
- [ ] `bootstrapDatabase()` creates all 16 tabs safely; re-running creates 0 duplicates.
- [ ] Dark hacker-style layout works cleanly on desktop, tablet, and mobile widths (plus desktop sidebar collapse/expand).
- [ ] **Custom Categories:** Create, edit, filter by scope, search, archive, and restore custom categories; confirm default `CORE` categories cannot be archived.
- [ ] **Formula Guard:** Creating a category description starting with `=SUM(1,1)` stores safely as plain text (`'=SUM(1,1)` in the Sheet cell, rendered cleanly as `=SUM(1,1)` in the UI).
- [ ] **Settings:** Save preferences (Display Name, Timezone, Daily Focus Target, Pomodoro, Weekly Report Email) and confirm they persist after refreshing the browser.
- [ ] **Database Status & Logs:** Confirm all 16 tables report `READY` and redacted events appear under **System Logs**.
- [ ] **Automation Policy:** Confirm daily reports, monthly reports, reminders, and auto-sync are listed as `BLOCKED`.
