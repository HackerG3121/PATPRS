/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Security, Validation, Redaction & IST Date Utilities
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Security = (function () {
  const IST_OFFSET_MIN = 330; // +05:30

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeHttpUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed) return false;
    try {
      const u = new URL(trimmed);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch (_) {
      return false;
    }
  }

  /**
   * Guards CSV/Spreadsheet cells against formula injection (=, +, -, @, tab, CR).
   */
  function sanitizeForSheet(val) {
    if (val == null) return '';
    const s = String(val);
    if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
    return s;
  }

  function restoreFromSheet(val) {
    if (typeof val === 'string' && /^'[=+\-@\t\r]/.test(val)) {
      return val.slice(1);
    }
    return val;
  }

  function maskToken(token) {
    if (!token || typeof token !== 'string') return '';
    if (token.length <= 8) return '****';
    return token.slice(0, 4) + '••••' + token.slice(-4);
  }

  function maskEmail(email) {
    if (!email || typeof email !== 'string' || email.indexOf('@') === -1) return '';
    const parts = email.split('@');
    const local = parts[0];
    const vis = local.length <= 2 ? local[0] || '' : local.slice(0, 2);
    return vis + '***@' + parts[1];
  }

  function redactText(text) {
    if (text == null) return '';
    return String(text)
      .replace(/(ghp_[A-Za-z0-9]{10,}|github_pat_[A-Za-z0-9_]{10,})/g, '[REDACTED_GH_TOKEN]')
      .replace(/(ya29\.[A-Za-z0-9\-_.]{10,})/g, '[REDACTED_OAUTH_TOKEN]')
      .replace(/(Bearer\s+)[A-Za-z0-9\-_.~+/=]{12,}/gi, '$1[REDACTED_TOKEN]')
      .replace(/([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g, (m) => maskEmail(m));
  }

  function redactObject(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(redactObject);
    const out = {};
    Object.keys(obj).forEach((k) => {
      if (/token|secret|password|authorization|credential|pat/i.test(k)) {
        out[k] = '[REDACTED]';
      } else if (typeof obj[k] === 'string') {
        out[k] = redactText(obj[k]);
      } else if (obj[k] && typeof obj[k] === 'object') {
        out[k] = redactObject(obj[k]);
      } else {
        out[k] = obj[k];
      }
    });
    return out;
  }

  function uuidHex() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID().replace(/-/g, '');
    }
    let out = '';
    const chars = '0123456789abcdef';
    for (let i = 0; i < 32; i++) out += chars[Math.floor(Math.random() * 16)];
    return out;
  }

  function makeId(prefix) {
    return (prefix || 'id') + '_' + uuidHex();
  }

  /**
   * Returns current Date shifted to IST wall-clock components.
   */
  function istParts(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
    const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
    const ist = new Date(utcMs + IST_OFFSET_MIN * 60000);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      year: ist.getFullYear(),
      month: pad(ist.getMonth() + 1),
      day: pad(ist.getDate()),
      hour: pad(ist.getHours()),
      minute: pad(ist.getMinutes()),
      second: pad(ist.getSeconds()),
      dow: ist.getDay(), // 0 Sun..6 Sat
    };
  }

  function nowIstIso() {
    const p = istParts(new Date());
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+05:30`;
  }

  function todayIst() {
    const p = istParts(new Date());
    return `${p.year}-${p.month}-${p.day}`;
  }

  function addDays(ymd, delta) {
    const [y, m, d] = String(ymd).split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + Number(delta || 0)));
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  }

  function isValidYmd(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
  }

  function weekRangeMonday(refYmd) {
    const base = isValidYmd(refYmd) ? refYmd : todayIst();
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = dt.getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const start = addDays(base, diffToMon);
    return { start, end: addDays(start, 6) };
  }

  function csvCell(val) {
    const safe = sanitizeForSheet(val == null ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val));
    if (/[",\r\n]/.test(safe)) {
      return '"' + safe.replace(/"/g, '""') + '"';
    }
    return safe;
  }

  function toCsv(headers, rows) {
    const lines = [headers.map(csvCell).join(',')];
    rows.forEach((r) => {
      lines.push(headers.map((h) => csvCell(r[h])).join(','));
    });
    return lines.join('\r\n');
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    const src = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(restoreFromSheet(cell));
        cell = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        row.push(restoreFromSheet(cell));
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        cell = '';
      } else if (ch === '\r') {
        row.push(restoreFromSheet(cell));
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    row.push(restoreFromSheet(cell));
    if (row.some((c) => c !== '')) rows.push(row);
    if (!rows.length) return { headers: [], records: [] };
    const headers = rows[0].map((h) => h.trim());
    const records = rows.slice(1).map((r) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] != null ? r[idx] : ''; });
      return obj;
    });
    return { headers, records };
  }

  function safeStorageKeyPart(str) {
    return String(str || 'anon').replace(/[^A-Za-z0-9_\-]/g, '_').slice(0, 80);
  }

  return {
    escapeHtml,
    isSafeHttpUrl,
    sanitizeForSheet,
    restoreFromSheet,
    maskToken,
    maskEmail,
    redactText,
    redactObject,
    makeId,
    istParts,
    nowIstIso,
    todayIst,
    addDays,
    isValidYmd,
    weekRangeMonday,
    toCsv,
    parseCsv,
    safeStorageKeyPart,
  };
})();
