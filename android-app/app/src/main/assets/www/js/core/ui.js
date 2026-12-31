/* © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Safe DOM Builder, SVG Icon Library, Modal, Toast, Heatmap & Helpers
 * Strictly zero HTML string injection (`textContent` / DOM nodes only).
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.UI = (function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ICON_PATHS = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    activity: 'M3 12h4l3-8 4 16 3-8h4',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-14v4l3 2',
    calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-6a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-4h.01',
    book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2 2 0 0 1 2-2h14v18H6.5A2.5 2.5 0 0 1 4 19.5z',
    zap: 'M13 2L3 14h7l-1 8 10-12h-7z',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6M8 13h8M8 17h5',
    award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zm-4 1-1 6 5-3 5 3-1-6',
    chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
    report: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6M8 14h2m2 0h4M8 18h8',
    link: 'M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07L13 19.07',
    database: 'M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3-3.58 3-8 3-8-1.34-8-3zm0 0v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3',
    tag: 'M20.59 13.41 11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82zM7.5 7.5h.01',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.35-4.35',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1l2-1.5-2-3.4-2.3.9a7.7 7.7 0 0 0-1.7-1L15 3h-6l-.4 2.4a7.7 7.7 0 0 0-1.7 1L4.6 5.5l-2 3.4L4.7 11a7.4 7.4 0 0 0 0 2l-2 1.5 2 3.4 2.3-.9a7.7 7.7 0 0 0 1.7 1L9 21h6l.4-2.4a7.7 7.7 0 0 0 1.7-1l2.3.9 2-3.4-2.1-1.5a7.4 7.4 0 0 0 .1-1z',
    plus: 'M12 5v14M5 12h14',
    x: 'M18 6 6 18M6 6l12 12',
    menu: 'M3 6h18M3 12h18M3 18h18',
    edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
    trash: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14',
    sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-15v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    monitor: 'M3 5h18v12H3zM8 21h8m-4-4v4',
    cloud: 'M17.5 19H7a5 5 0 0 1-.5-9.97A6 6 0 0 1 18.2 10.5 4.5 4.5 0 0 1 17.5 19z',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
    code: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z',
    users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.9m-4-12a4 4 0 0 1 0 7.8',
    cpu: 'M6 6h12v12H6zm3 3h6v6H9zm0-6v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3',
    globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20',
    terminal: 'm4 17 6-6-6-6m8 14h8',
    copy: 'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5m-5 5V3',
    upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m12-7-5-5-5 5m5-5v12',
    star: 'M12 2l3.1 6.3L22 9.3l-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z',
    refresh: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  };

  function icon(name, size) {
    const px = size || 16;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(px));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ICON_PATHS[name] || ICON_PATHS.tag);
    svg.appendChild(path);
    return svg;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach((dk) => { node.dataset[dk] = String(v[dk]); });
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    append(node, children);
    return node;
  }

  function append(parent, children) {
    if (children === undefined || children === null || children === false) return;
    if (Array.isArray(children)) {
      children.forEach((c) => append(parent, c));
    } else if (children instanceof Node) {
      parent.appendChild(children);
    } else {
      parent.appendChild(document.createTextNode(String(children)));
    }
  }

  function clear(node) {
    if (node) node.textContent = '';
  }

  function formatMinutes(min) {
    const n = Math.max(0, Math.round(Number(min) || 0));
    const h = Math.floor(n / 60);
    const m = n % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function haptic() {
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.triggerHaptic === 'function') {
      try { window.PATPRS_NATIVE.triggerHaptic(); return; } catch (_) {}
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(10); } catch (_) {}
    }
  }

  function toast(message, type) {
    if (type === 'success') haptic();
    let region = document.getElementById('toast-region');
    if (!region) {
      region = el('div', { id: 'toast-region', className: 'toast-region', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(region);
    }
    const item = el('div', { className: 'toast ' + (type || 'info'), text: message });
    region.appendChild(item);
    setTimeout(() => { item.remove(); }, 3400);
  }

  function openModal(opts) {
    const o = opts || {};
    const dialog = el('dialog', { className: 'app-modal' + (o.wide ? ' wide-doc' : '') });
    const close = () => {
      if (dialog.open) dialog.close();
      dialog.remove();
      if (o.onClose) o.onClose();
    };
    const header = el('div', { className: 'modal-header' }, [
      el('h3', { className: 'modal-title', text: o.title || 'Modal' }),
      el('button', { type: 'button', className: 'btn btn-ghost btn-sm', 'aria-label': 'Close', onClick: close }, icon('x', 18)),
    ]);
    const body = el('div', { className: 'modal-body' });
    append(body, o.body);
    dialog.appendChild(header);
    dialog.appendChild(body);
    if (o.footer) {
      const footer = el('div', { className: 'modal-footer' });
      append(footer, o.footer);
      dialog.appendChild(footer);
    }
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) close();
    });
    document.body.appendChild(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return { dialog, close, body };
  }

  function confirmDialog(title, message, confirmLabel, onConfirm) {
    let m = null;
    m = openModal({
      title: title || 'Confirm',
      body: el('p', { text: message, style: 'margin:0;color:var(--text-secondary);' }),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => m.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-danger',
          text: confirmLabel || 'Confirm',
          onClick: async () => {
            m.close();
            if (onConfirm) await onConfirm();
          },
        }),
      ],
    });
  }

  function emptyState(iconName, title, message, ctaLabel, onCta) {
    return el('div', { className: 'empty-state' }, [
      el('div', { className: 'empty-state-icon' }, icon(iconName || 'activity', 20)),
      el('h3', { text: title }),
      el('p', { text: message }),
      ctaLabel ? el('button', { type: 'button', className: 'btn btn-primary', text: ctaLabel, onClick: onCta }) : null,
    ]);
  }

  function dataTable(columns, rows, emptyMsg) {
    if (!rows || !rows.length) {
      return el('div', { className: 'empty-state', text: emptyMsg || 'No records found.' });
    }
    const thead = el('thead', {}, el('tr', {}, columns.map((c) => el('th', { text: c.label }))));
    const tbody = el('tbody', {}, rows.map((r) => el('tr', {}, columns.map((c) => {
      const td = el('td');
      const val = typeof c.render === 'function' ? c.render(r) : (r[c.key] != null ? r[c.key] : '');
      append(td, val);
      return td;
    }))));
    return el('div', { className: 'table-wrap' }, el('table', { className: 'data-table' }, [thead, tbody]));
  }

  function renderHeatmap(days, onViewDay, opts) {
    const S = window.PATPRS.Security;
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const parseUtc = (ymd) => {
      const [y, m, d] = String(ymd).split('-').map(Number);
      return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    };
    const fmtFullDate = (ymd) => {
      const dt = parseUtc(ymd);
      return `${DAYS_SHORT[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
    };

    const byDateAll = (opts && opts.byDateAll) ? opts.byDateAll : {};
    if (!opts || !opts.byDateAll) {
      (days || []).forEach((d) => { byDateAll[d.date] = { minutes: d.minutes, count: d.count }; });
    }
    const today = S.todayIst();
    const curYear = Number(today.slice(0, 4)) || 2026;
    const years = (opts && Array.isArray(opts.years) && opts.years.length)
      ? opts.years
      : [curYear];

    let selectedYear = years[0];
    let selectedBtn = null;

    const rootWrap = el('div', { className: 'gh-contrib-wrap' });
    const mainCol = el('div', { className: 'gh-contrib-main' });
    const yearCol = el('div', { className: 'gh-year-list', role: 'tablist', 'aria-label': 'Year' });
    const countTitle = el('div', { className: 'gh-contrib-title' });
    const box = el('div', { className: 'gh-contrib-box' });
    const scroller = el('div', { className: 'gh-contrib-scroll' });
    const detail = el('span', { className: 'gh-contrib-detail', text: 'Tap any square to inspect a day' });

    function isWideMode() {
      if (typeof window === 'undefined' || !window.matchMedia) return true;
      return window.matchMedia('(orientation: landscape)').matches || window.innerWidth >= 680;
    }

    function drawYear(year) {
      selectedYear = year;
      selectedBtn = null;
      const wide = isWideMode();
      clear(yearCol);
      years.forEach((y) => {
        yearCol.appendChild(el('button', {
          type: 'button',
          className: 'gh-year-btn' + (y === selectedYear ? ' active' : ''),
          text: String(y),
          onClick: () => drawYear(y),
        }));
      });

      let weeks = [];
      let rangeStart = '';
      let rangeEnd = '';
      let clipYear = false;
      const jan1 = `${year}-01-01`;
      const dec31 = `${year}-12-31`;

      if (wide) {
        // Full 1 year (Jan - Dec) aligned Sun..Sat
        clipYear = true;
        const startDow = parseUtc(jan1).getUTCDay();
        const endDow = parseUtc(dec31).getUTCDay();
        const gridStart = S.addDays(jan1, -startDow);
        const gridEnd = S.addDays(dec31, 6 - endDow);
        let cur = gridStart;
        while (cur <= gridEnd) {
          weeks.push(cur);
          cur = S.addDays(cur, 7);
        }
        rangeStart = jan1;
        rangeEnd = dec31;
      } else {
        // Portrait: last 4 months (17 weeks) best fit
        const numWeeks = 17;
        const anchor = year === curYear ? today : dec31;
        const anchorDow = parseUtc(anchor).getUTCDay();
        const endWeekSun = S.addDays(anchor, -anchorDow);
        const startSun = S.addDays(endWeekSun, -((numWeeks - 1) * 7));
        for (let w = 0; w < numWeeks; w++) weeks.push(S.addDays(startSun, w * 7));
        rangeStart = startSun;
        rangeEnd = S.addDays(endWeekSun, 6);
      }

      let totalCount = 0;
      Object.keys(byDateAll).forEach((ymd) => {
        if (ymd >= rangeStart && ymd <= rangeEnd && ymd <= today) totalCount += (byDateAll[ymd].count || 0);
      });
      if (wide) {
        countTitle.textContent = `${totalCount} activit${totalCount === 1 ? 'y' : 'ies'} in ${year}`;
      } else {
        countTitle.textContent = year === curYear
          ? `${totalCount} activit${totalCount === 1 ? 'y' : 'ies'} in the last 4 months`
          : `${totalCount} activit${totalCount === 1 ? 'y' : 'ies'} in ${year} (last 4 months)`;
      }

      clear(detail);
      detail.textContent = 'Tap any square to inspect a day';

      const table = el('div', {
        className: 'gh-grid ' + (wide ? 'gh-grid-year' : 'gh-grid-4m'),
        style: `grid-template-columns: 28px repeat(${weeks.length}, minmax(0, 1fr));`,
      });

      // Month row above week columns
      table.appendChild(el('span', { className: 'gh-corner' }));
      let lastMonthShown = -1;
      weeks.forEach((wkStart, wi) => {
        let label = '';
        for (let r = 0; r < 7; r++) {
          const ymd = S.addDays(wkStart, r);
          if (clipYear && (ymd < jan1 || ymd > dec31)) continue;
          const dt = parseUtc(ymd);
          const m = dt.getUTCMonth();
          if ((wi === 0 && r === 0) || dt.getUTCDate() === 1 || (clipYear && ymd === jan1)) {
            if (m !== lastMonthShown) {
              label = MONTHS[m];
              lastMonthShown = m;
              break;
            }
          }
        }
        table.appendChild(el('span', { className: 'gh-month-lbl', text: label }));
      });

      // 7 rows (Sun..Sat), show Mon / Wed / Fri like GitHub
      const rowLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
      for (let r = 0; r < 7; r++) {
        table.appendChild(el('span', { className: 'gh-day-lbl', text: rowLabels[r] }));
        weeks.forEach((wkStart) => {
          const ymd = S.addDays(wkStart, r);
          if (clipYear && (ymd < jan1 || ymd > dec31)) {
            table.appendChild(el('span', { className: 'gh-cell gh-cell-fit gh-out', 'aria-hidden': 'true' }));
            return;
          }
          const isFuture = ymd > today;
          const isToday = ymd === today;
          const d = byDateAll[ymd] || { minutes: 0, count: 0 };
          const lvl = isFuture ? 0 : (d.minutes <= 0 ? 0 : d.minutes < 45 ? 1 : d.minutes < 120 ? 2 : d.minutes < 240 ? 3 : 4);
          const fullLbl = fmtFullDate(ymd);
          const btn = el('button', {
            type: 'button',
            className: `gh-cell gh-cell-fit gh-lvl-${lvl}` + (isFuture ? ' gh-future' : '') + (isToday ? ' gh-today' : ''),
            title: `${fullLbl}: ${formatMinutes(d.minutes)} (${d.count} logs)`,
            'aria-label': `${fullLbl}: ${formatMinutes(d.minutes)}`,
            onClick: () => {
              if (selectedBtn) selectedBtn.classList.remove('selected');
              selectedBtn = btn;
              btn.classList.add('selected');
              clear(detail);
              append(detail, [
                el('span', { text: `${fullLbl}${isToday ? ' (Today)' : ''} · ${formatMinutes(d.minutes)} (${d.count} log${d.count === 1 ? '' : 's'})` }),
                onViewDay && !isFuture
                  ? el('button', { type: 'button', className: 'gh-view-link', text: 'View →', onClick: () => onViewDay(ymd) })
                  : null,
              ]);
            },
          });
          table.appendChild(btn);
        });
      }

      clear(scroller);
      scroller.appendChild(table);
    }

    const footer = el('div', { className: 'gh-contrib-footer' }, [
      detail,
      el('span', { className: 'gh-legend' }, [
        'Less',
        ...[0, 1, 2, 3, 4].map((l) => el('span', { className: `gh-cell gh-lvl-${l} gh-swatch` })),
        'More',
      ]),
    ]);

    box.appendChild(scroller);
    box.appendChild(footer);
    mainCol.appendChild(countTitle);
    mainCol.appendChild(box);
    rootWrap.appendChild(mainCol);
    rootWrap.appendChild(yearCol);

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(orientation: landscape)');
      const onOrient = () => {
        if (!document.body.contains(rootWrap)) {
          if (mq.removeEventListener) mq.removeEventListener('change', onOrient);
          else if (mq.removeListener) mq.removeListener(onOrient);
          return;
        }
        drawYear(selectedYear);
      };
      if (mq.addEventListener) mq.addEventListener('change', onOrient);
      else if (mq.addListener) mq.addListener(onOrient);
    }

    drawYear(selectedYear);
    return rootWrap;
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.saveFile === 'function') {
      try {
        window.PATPRS_NATIVE.saveFile(filename, mime || 'text/plain', content);
        return;
      } catch (_) {}
    }
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function field(label, inputNode, hint, full) {
    return el('div', { className: 'form-group' + (full ? ' full' : '') }, [
      el('label', { className: 'form-label', text: label }),
      inputNode,
      hint ? el('span', { className: 'form-hint', text: hint }) : null,
    ]);
  }

  function selectInput(options, value, attrs) {
    const s = el('select', { className: 'select', ...(attrs || {}) });
    (options || []).forEach((opt) => {
      const o = typeof opt === 'string' ? { value: opt, label: opt.replace(/_/g, ' ') } : opt;
      const node = el('option', { value: o.value, text: o.label });
      if (String(o.value) === String(value)) node.selected = true;
      s.appendChild(node);
    });
    return s;
  }

  function safeExternalAnchor(url, label, className) {
    if (!window.PATPRS.Security.isSafeHttpUrl(url)) return null;
    return el('a', {
      href: url.trim(),
      target: '_blank',
      rel: 'noopener noreferrer',
      className: className || 'badge badge-cyan',
      text: label || url,
    });
  }

  return {
    icon,
    el,
    append,
    clear,
    formatMinutes,
    toast,
    openModal,
    confirmDialog,
    emptyState,
    dataTable,
    renderHeatmap,
    downloadFile,
    field,
    selectInput,
    safeExternalAnchor,
    haptic,
  };
})();
