/**
 * PATPRS 2.0 — Module 14: On-Demand Read-Only GitHub Integration
 *
 * Security Rules:
 * - Fine-grained read-only Personal Access Token stored EXCLUSIVELY in
 *   PropertiesService.getUserProperties() — NEVER in Sheets, logs, or UI responses.
 * - Strict host allowlist: only `https://api.github.com` requests are permitted.
 * - Strictly on-demand when the user clicks "Sync Now" (no scheduled polling).
 */

const GithubSyncService = {
  API_ORIGIN: 'https://api.github.com',

  getToken: function () {
    return PropertiesService.getUserProperties().getProperty(Env.PROP_KEYS.GITHUB_PAT) || '';
  },

  saveToken: function (payload) {
    const token = Validator.requireString(payload.token, 'GitHub token', 300);
    if (!/^(ghp_|github_pat_|gho_)[A-Za-z0-9_]{16,}$/.test(token)) {
      throw AppErrors.validation('Token format looks invalid. Use a fine-grained read-only GitHub PAT (github_pat_... or ghp_...).');
    }
    const username = Validator.optionalString(payload.username, 'GitHub username', 60);
    if (username && !/^[A-Za-z0-9\-]+$/.test(username)) {
      throw AppErrors.validation('Invalid GitHub username format.');
    }

    PropertiesService.getUserProperties().setProperty(Env.PROP_KEYS.GITHUB_PAT, token);

    const now = Validator.nowIsoIst();
    Repository.upsertById(Constants.TABLES.INTEGRATIONS_META, 'github', {
      is_enabled: true,
      account_label: username || 'GitHub User',
      scopes_summary: 'read-only PAT (UserProperties)',
      sync_config_json: JSON.stringify({ lookback_days: 14 }),
      last_status: 'never',
      updated_at: now,
    });

    LoggerService.info('githubSync', 'saveToken', 'Stored GitHub PAT securely in UserProperties.');
    return this.getStatus();
  },

  disconnect: function () {
    PropertiesService.getUserProperties().deleteProperty(Env.PROP_KEYS.GITHUB_PAT);
    const now = Validator.nowIsoIst();
    Repository.upsertById(Constants.TABLES.INTEGRATIONS_META, 'github', {
      is_enabled: false,
      account_label: '',
      scopes_summary: 'disconnected',
      last_status: 'never',
      updated_at: now,
    });
    LoggerService.info('githubSync', 'disconnect', 'Removed GitHub PAT from UserProperties.');
    return this.getStatus();
  },

  getStatus: function () {
    const token = this.getToken();
    const meta = GoogleSyncService.getMeta('github');
    return {
      connected: Boolean(token),
      token_masked: Security.maskToken(token),
      account_label: String(meta.account_label || ''),
      scopes_summary: String(meta.scopes_summary || 'read-only'),
      last_sync_at: String(meta.last_sync_at || ''),
      last_status: String(meta.last_status || 'never'),
    };
  },

  /**
   * Host-allowlisted GET request to GitHub REST API v3.
   */
  apiGet: function (pathStr, token) {
    const url = this.API_ORIGIN + pathStr;
    if (url.indexOf(this.API_ORIGIN + '/') !== 0) {
      throw AppErrors.forbidden('Blocked external request outside api.github.com allowlist.');
    }
    if (typeof UrlFetchApp === 'undefined') {
      throw AppErrors.config('Live GitHub HTTP calls run inside Google Apps Script.');
    }
    const resp = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'PATPRS-2.0',
      },
    });
    const code = resp.getResponseCode();
    if (code < 200 || code >= 300) {
      throw AppErrors.internal('GitHub API returned HTTP ' + code);
    }
    return JSON.parse(resp.getContentText() || '[]');
  },

  /**
   * Pure event-to-activity mapper (idempotent on `external_id`).
   */
  ingestEvents: function (events) {
    const existingMap = GoogleSyncService.indexByExternalId(Constants.TABLES.ACTIVITIES);
    const stats = { fetched: events.length, created: 0, updated: 0, skipped: 0 };

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const extId = 'gh_event:' + String(ev.id || '');
      if (!ev.id || existingMap[extId]) {
        stats.skipped++;
        continue;
      }
      const repoName = ev.repo && ev.repo.name ? String(ev.repo.name) : 'repo';
      let title = '';
      let desc = '';
      let actType = 'coding';

      if (ev.type === 'PushEvent') {
        const count = ev.payload && Array.isArray(ev.payload.commits) ? ev.payload.commits.length : 1;
        title = 'Pushed ' + count + ' commit(s) to ' + repoName;
        desc = ev.payload && ev.payload.commits && ev.payload.commits[0] ? String(ev.payload.commits[0].message || '') : '';
      } else if (ev.type === 'PullRequestEvent') {
        const action = ev.payload && ev.payload.action ? ev.payload.action : 'updated';
        const prTitle = ev.payload && ev.payload.pull_request ? ev.payload.pull_request.title : '';
        title = 'PR ' + action + ' in ' + repoName + (prTitle ? ': ' + prTitle : '');
      } else if (ev.type === 'IssuesEvent') {
        const iAct = ev.payload && ev.payload.action ? ev.payload.action : 'updated';
        const iTitle = ev.payload && ev.payload.issue ? ev.payload.issue.title : '';
        title = 'Issue ' + iAct + ' in ' + repoName + (iTitle ? ': ' + iTitle : '');
        actType = 'planning';
      } else {
        stats.skipped++;
        continue;
      }

      ActivityService.create({
        title: title.slice(0, 200),
        description: desc.slice(0, 1000),
        activity_type: actType,
        start_time: ev.created_at || Validator.nowIsoIst(),
        duration_minutes: 0, // Never fabricate coding durations from commit timestamps!
        tags: 'github,' + Validator.slugify(repoName.split('/')[1] || repoName),
        source: 'github',
        external_id: extId,
        meta_json: JSON.stringify({ repo: repoName, event_type: ev.type }),
      });
      existingMap[extId] = true;
      stats.created++;
    }
    return stats;
  },

  syncNow: function () {
    const startMs = Date.now();
    const token = this.getToken();
    if (!token) {
      throw AppErrors.validation('Connect your read-only GitHub PAT first.');
    }

    try {
      if (typeof UrlFetchApp === 'undefined') {
        const note = 'Local preview mode: live GitHub API sync runs inside Google Apps Script.';
        const log = GoogleSyncService.recordSyncLog('github_sync', 'partial', {}, startMs, note, '');
        return { runtime_available: false, status: 'preview', stats: { fetched: 0, created: 0, updated: 0, skipped: 0 }, note: note, log: log };
      }

      const me = this.apiGet('/user', token);
      const login = Validator.requireString(me.login, 'GitHub login', 60);
      const events = this.apiGet('/users/' + encodeURIComponent(login) + '/events?per_page=50', token);
      const stats = this.ingestEvents(Array.isArray(events) ? events : []);

      const nowIso = Validator.nowIsoIst();
      Repository.upsertById(Constants.TABLES.INTEGRATIONS_META, 'github', {
        is_enabled: true,
        account_label: login,
        scopes_summary: 'read-only PAT (UserProperties)',
        last_sync_at: nowIso,
        last_status: 'success',
        updated_at: nowIso,
      });

      const summary = 'Synced ' + stats.created + ' GitHub event(s) for @' + login + ' (' + stats.skipped + ' skipped).';
      const log = GoogleSyncService.recordSyncLog('github_sync', 'success', stats, startMs, summary, '');
      return { runtime_available: true, status: 'success', stats: stats, summary: summary, log: log };
    } catch (err) {
      const msg = Security.redactText(err && err.message ? err.message : String(err));
      GoogleSyncService.recordSyncLog('github_sync', 'failed', {}, startMs, 'GitHub sync failed', msg);
      throw AppErrors.internal('GitHub sync failed: ' + msg);
    }
  },

  getOverview: function () {
    const syncLogs = Repository.listAll(Constants.TABLES.SYNC_LOGS, { useCache: false });
    syncLogs.sort(function (a, b) {
      return String(b.created_at).localeCompare(String(a.created_at));
    });
    return {
      github: this.getStatus(),
      google_calendar: GoogleSyncService.getMeta('google_calendar'),
      google_tasks: GoogleSyncService.getMeta('google_tasks'),
      sync_logs: syncLogs.slice(0, 20),
    };
  },
};
