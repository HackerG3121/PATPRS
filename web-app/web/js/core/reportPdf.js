/* © 2026 HackerG · PATPRS v4.1.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v4.1 — Zero-Dependency Vector PDF Report Generator
 *
 * Produces a valid, crisp A4 PDF 1.4 binary (Helvetica + native vector charts/bars,
 * auto-pagination) 100% offline across Web, Windows, Linux, and Android WebView.
 * Also supports attaching the exact same PDF inside Gmail multipart/mixed emails
 * alongside the classic plain-text report body.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.ReportPdf = (function () {
  const PAGE_W = 595.28; // A4 width (pt)
  const PAGE_H = 841.89; // A4 height (pt)
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BOTTOM_SAFE = 44;

  function fmtMin(m) {
    const n = Math.max(0, Math.round(Number(m) || 0));
    const h = Math.floor(n / 60);
    const r = n % 60;
    if (!h) return r + 'm';
    if (!r) return h + 'h';
    return h + 'h ' + r + 'm';
  }

  function pdfSafe(str) {
    return String(str == null ? '' : str)
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/\u2192/g, '->')
      .replace(/\u2191/g, '+')
      .replace(/\u2193/g, '-')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2026/g, '...')
      .replace(/[^\x20-\x7e]/g, '')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function clipText(str, maxChars) {
    const s = String(str == null ? '' : str).replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e]/g, '').trim();
    if (s.length <= maxChars) return s;
    return s.slice(0, Math.max(1, maxChars - 3)) + '...';
  }

  function wrapLines(str, maxChars) {
    const clean = String(str == null ? '' : str)
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/\u2192/g, '->')
      .replace(/[^\x20-\x7e]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [''];
    const words = clean.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if (!cur) {
        cur = w;
      } else if ((cur + ' ' + w).length <= maxChars) {
        cur += ' ' + w;
      } else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function hexRgb(hex, fallback) {
    const h = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    const raw = h ? h[1] : (fallback || '10b981');
    const n = parseInt(raw, 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
  }

  function yTopToPdf(yFromTop) {
    return (PAGE_H - yFromTop).toFixed(2);
  }

  function buildPdfPages(report) {
    const r = report || {};
    const pages = [];
    let cmds = [];
    let y = MARGIN;

    const newPage = (continuationTitle) => {
      if (cmds.length) pages.push(cmds);
      cmds = [];
      y = MARGIN;
      if (continuationTitle) {
        rect(MARGIN, y, CONTENT_W, 24, '#0f172a');
        rect(MARGIN, y, 4, 24, '#10b981');
        text(MARGIN + 12, y + 16, continuationTitle, 10, true, '#f8fafc');
        y += 36;
      }
    };

    const ensureSpace = (needed, contTitle) => {
      if (y + needed > PAGE_H - BOTTOM_SAFE) {
        newPage(contTitle || `${r.period_label || 'PATPRS Report'} (cont.)`);
      }
    };

    const rect = (x, topY, w, h, fillHex, strokeHex, lineWidth) => {
      if (fillHex) cmds.push(`${hexRgb(fillHex)} rg`);
      if (strokeHex) {
        cmds.push(`${(lineWidth || 0.6).toFixed(2)} w`);
        cmds.push(`${hexRgb(strokeHex)} RG`);
      }
      const py = PAGE_H - topY - h;
      cmds.push(`${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fillHex && strokeHex ? 'B' : fillHex ? 'f' : 'S'}`);
    };

    const line = (x1, topY1, x2, topY2, strokeHex, width) => {
      cmds.push(`${(width || 0.6).toFixed(2)} w ${hexRgb(strokeHex || 'cbd5e1')} RG`);
      cmds.push(`${x1.toFixed(2)} ${yTopToPdf(topY1)} m ${x2.toFixed(2)} ${yTopToPdf(topY2)} l S`);
    };

    const text = (x, topBaselineY, str, size, bold, colorHex) => {
      const font = bold ? 'F2' : 'F1';
      cmds.push(`BT /${font} ${(size || 9).toFixed(1)} Tf ${hexRgb(colorHex || '0f172a')} rg ${x.toFixed(2)} ${yTopToPdf(topBaselineY)} Td (${pdfSafe(str)}) Tj ET`);
    };

    const textRight = (rightX, topBaselineY, str, size, bold, colorHex) => {
      const s = String(str == null ? '' : str);
      const estW = s.length * (size || 9) * (bold ? 0.53 : 0.49);
      text(Math.max(MARGIN, rightX - estW), topBaselineY, s, size, bold, colorHex);
    };

    // ===== 1. Header Banner =====
    rect(MARGIN, y, CONTENT_W, 66, '#0f172a');
    rect(MARGIN, y, 5, 66, '#10b981');
    text(MARGIN + 16, y + 23, 'PATPRS', 10, true, '#10b981');
    text(MARGIN + 64, y + 23, 'Personal Activity Tracking & Progress Report', 9, false, '#94a3b8');
    text(MARGIN + 16, y + 44, clipText(r.period_label || 'Detailed Report', 54), 15, true, '#f8fafc');
    const dateSpan = r.is_daily ? r.week_start : `${r.week_start} to ${r.week_end}`;
    text(MARGIN + 16, y + 58, `${dateSpan}  |  ${r.days_count || 1} day(s)  |  Type: ${r.report_type || 'REPORT'}`, 8, false, '#cbd5e1');
    rect(PAGE_W - MARGIN - 96, y + 20, 82, 26, '#10b981');
    const tLbl = `Target ${r.target_pct || 0}%`;
    text(PAGE_W - MARGIN - 55 - tLbl.length * 2.35, y + 36, tLbl, 9, true, '#052e16');
    y += 78;

    // ===== 2. Summary & Target Progress Bar =====
    const sumLines = wrapLines(r.summary_text || '', 96);
    const sumBoxH = 16 + sumLines.length * 12;
    rect(MARGIN, y, CONTENT_W, sumBoxH, '#f1f5f9', '#cbd5e1', 0.5);
    rect(MARGIN, y, 3, sumBoxH, '#06b6d4');
    sumLines.forEach((ln, idx) => text(MARGIN + 11, y + 14 + idx * 12, ln, 8.5, false, '#1e293b'));
    y += sumBoxH + 10;

    // Target bar
    text(MARGIN, y + 9, `Target Progress: ${r.target_pct || 0}%`, 8.5, true, '#0f172a');
    textRight(PAGE_W - MARGIN, y + 9, `${fmtMin(r.total_minutes)} / ${fmtMin(r.target_minutes || 0)}`, 8.5, false, '#475569');
    y += 14;
    rect(MARGIN, y, CONTENT_W, 9, '#e2e8f0');
    const fillW = Math.min(CONTENT_W, Math.max(0, (Number(r.target_pct || 0) / 100) * CONTENT_W));
    if (fillW > 0.5) rect(MARGIN, y, fillW, 9, Number(r.target_pct || 0) >= 100 ? '#10b981' : '#06b6d4');
    y += 20;

    // ===== 3. 4 KPI Tiles =====
    const gap = 8;
    const tileW = (CONTENT_W - gap * 3) / 4;
    const d = r.prev_delta || {};
    const fmtDelta = (val, fmt) => {
      if (!d.has_prev_data) return 'No prev data';
      if (!val) return 'Same vs prev';
      return `${val > 0 ? '+' : '-'}${fmt ? fmt(Math.abs(val)) : Math.abs(val)} vs prev`;
    };
    const kpis = [
      { label: 'FOCUS TIME', val: fmtMin(r.total_minutes), sub: fmtDelta(d.minutes_delta, fmtMin), color: '#10b981' },
      { label: 'ACTIVITIES', val: String(r.activity_count || 0), sub: fmtDelta(d.activities_delta), color: '#06b6d4' },
      { label: 'TASKS DONE', val: String(r.tasks_completed || 0), sub: fmtDelta(d.tasks_delta), color: '#3b82f6' },
      { label: 'AVG FOCUS', val: `${r.focus_avg || 0}/5`, sub: `Mood ${r.mood_avg || 0}/5`, color: '#f59e0b' },
    ];
    kpis.forEach((k, i) => {
      const tx = MARGIN + i * (tileW + gap);
      rect(tx, y, tileW, 54, '#f8fafc', '#cbd5e1', 0.5);
      rect(tx, y, 3.5, 54, k.color);
      text(tx + 10, y + 15, k.label, 7, true, '#64748b');
      text(tx + 10, y + 34, k.val, 15, true, '#0f172a');
      text(tx + 10, y + 46, clipText(k.sub, 20), 7.5, false, '#475569');
    });
    y += 66;

    // ===== 4. Vector Bar Chart (Daily Breakdown or Focus Score Distribution) =====
    ensureSpace(125);
    const chartTitle = r.is_daily ? 'Focus Score Distribution (1-5)' : 'Daily Focus Breakdown';
    text(MARGIN, y + 10, chartTitle, 10, true, '#0f172a');
    textRight(PAGE_W - MARGIN, y + 10, r.is_daily ? `${r.activity_count || 0} sessions` : `${r.active_days || 0}/${r.days_count || 1} active days`, 8, false, '#64748b');
    y += 16;
    const chartH = 92;
    rect(MARGIN, y, CONTENT_W, chartH, '#f8fafc', '#cbd5e1', 0.5);

    const series = r.is_daily
      ? [1, 2, 3, 4, 5].map((k) => ({ label: `${k}/5`, val: (r.focus_distribution && r.focus_distribution[k]) || 0 }))
      : (Array.isArray(r.daily_breakdown) && r.daily_breakdown.length ? r.daily_breakdown.slice(0, 31).map((x) => ({ label: x.label || x.date.slice(5), val: x.minutes || 0 })) : [{ label: '-', val: 0 }]);

    const maxV = Math.max(1, ...series.map((s) => s.val));
    const innerX = MARGIN + 14;
    const innerW = CONTENT_W - 28;
    const baseLineY = y + chartH - 20;
    const plotH = chartH - 34;
    line(innerX, baseLineY, innerX + innerW, baseLineY, '#cbd5e1', 0.6);
    line(innerX, baseLineY - plotH * 0.5, innerX + innerW, baseLineY - plotH * 0.5, '#e2e8f0', 0.4);

    const step = innerW / series.length;
    const barW = Math.min(28, Math.max(5, step * 0.64));
    series.forEach((pt, idx) => {
      const bx = innerX + idx * step + (step - barW) / 2;
      const bh = pt.val > 0 ? Math.max(3, (pt.val / maxV) * plotH) : 1.5;
      rect(bx, baseLineY - bh, barW, bh, pt.val > 0 ? (r.is_daily ? '#06b6d4' : '#10b981') : '#cbd5e1');
      if (series.length <= 16 || idx % 3 === 0) {
        text(bx + Math.max(0, (barW - pt.label.length * 3.5) / 2), baseLineY + 11, pt.label, 6.5, false, '#64748b');
      }
    });
    y += chartH + 16;

    // ===== 5. Category, Activity Type & Project Breakdowns =====
    const renderBreakdownSection = (title, items, getName, getColor) => {
      const rows = (items || []).slice(0, 6);
      ensureSpace(26 + Math.max(1, rows.length) * 18);
      text(MARGIN, y + 10, title, 10, true, '#0f172a');
      y += 15;
      line(MARGIN, y, PAGE_W - MARGIN, y, '#e2e8f0', 0.6);
      y += 6;
      if (!rows.length) {
        text(MARGIN, y + 9, 'No data logged in this period.', 8, false, '#64748b');
        y += 18;
        return;
      }
      const labelW = 155;
      const barStartX = MARGIN + labelW;
      const barMaxW = CONTENT_W - labelW - 108;
      rows.forEach((it) => {
        ensureSpace(20);
        const col = getColor(it);
        rect(MARGIN, y + 2, 7, 7, col);
        text(MARGIN + 11, y + 8.5, clipText(getName(it), 26), 8, true, '#1e293b');
        rect(barStartX, y + 2.5, barMaxW, 6.5, '#e2e8f0');
        const fw = Math.max(2, (Math.min(100, Number(it.pct || 0)) / 100) * barMaxW);
        rect(barStartX, y + 2.5, fw, 6.5, col);
        textRight(PAGE_W - MARGIN, y + 8.5, `${fmtMin(it.minutes)} | ${it.count} | ${it.pct || 0}%`, 7.5, false, '#475569');
        y += 16;
      });
      y += 6;
    };

    const TYPE_COLORS = {
      DEEP_WORK: '#10b981', CODING: '#06b6d4', STUDY: '#3b82f6',
      MEETING: '#f59e0b', PLANNING: '#8b5cf6', REVIEW: '#14b8a6',
      EXERCISE: '#22c55e', ADMIN: '#94a3b8', OTHER: '#64748b',
    };

    renderBreakdownSection('Time by Category', r.top_categories, (c) => c.name, (c) => c.color || '#10b981');
    renderBreakdownSection('Activity Type Breakdown', r.type_breakdown, (t) => String(t.type || 'OTHER').replace(/_/g, ' '), (t) => TYPE_COLORS[t.type] || '#64748b');
    renderBreakdownSection('Project Breakdown', r.project_breakdown, (p) => p.name, (p) => p.color || '#3b82f6');

    // Highlights line
    ensureSpace(26);
    const hl = [
      `Active Days: ${r.active_days || 0}/${r.days_count || 1}`,
      `Avg/Day: ${fmtMin(r.avg_daily_minutes || 0)}`,
      `Mood Avg: ${r.mood_avg || 0}/5`,
      r.best_day ? `Peak Day: ${r.best_day.date} (${fmtMin(r.best_day.minutes)})` : null,
    ].filter(Boolean).join('   |   ');
    rect(MARGIN, y, CONTENT_W, 20, '#f1f5f9', '#cbd5e1', 0.4);
    text(MARGIN + 10, y + 13, hl, 7.8, true, '#334155');
    y += 30;

    // ===== 6. Actionable Insights =====
    if (Array.isArray(r.suggestions) && r.suggestions.length) {
      ensureSpace(28);
      text(MARGIN, y + 10, 'Actionable Insights & Suggestions', 10, true, '#0f172a');
      y += 16;
      r.suggestions.forEach((s) => {
        const wLines = wrapLines(s, 96);
        const bh = 10 + wLines.length * 11;
        ensureSpace(bh + 4);
        rect(MARGIN, y, CONTENT_W, bh, '#ecfeff', '#a5f3fc', 0.4);
        rect(MARGIN, y, 3, bh, '#06b6d4');
        wLines.forEach((ln, idx) => text(MARGIN + 10, y + 11 + idx * 11, ln, 8, false, '#164e63'));
        y += bh + 4;
      });
      y += 8;
    }

    // ===== 7. Detailed Activity Log Table =====
    const acts = Array.isArray(r.activities_list) ? r.activities_list : [];
    ensureSpace(44);
    text(MARGIN, y + 10, `Logged Activities (${acts.length})`, 10, true, '#0f172a');
    y += 16;
    const drawActHeader = () => {
      rect(MARGIN, y, CONTENT_W, 18, '#0f172a');
      text(MARGIN + 6, y + 12, 'DATE', 7, true, '#f8fafc');
      text(MARGIN + 64, y + 12, 'ACTIVITY', 7, true, '#f8fafc');
      text(MARGIN + 278, y + 12, 'CATEGORY', 7, true, '#f8fafc');
      text(MARGIN + 370, y + 12, 'TYPE', 7, true, '#f8fafc');
      text(MARGIN + 440, y + 12, 'TIME', 7, true, '#f8fafc');
      text(MARGIN + 485, y + 12, 'FOCUS', 7, true, '#f8fafc');
      y += 18;
    };
    drawActHeader();
    if (!acts.length) {
      rect(MARGIN, y, CONTENT_W, 18, '#f8fafc', '#e2e8f0', 0.4);
      text(MARGIN + 8, y + 12, 'No activities logged in this period.', 7.8, false, '#64748b');
      y += 22;
    } else {
      acts.slice(0, 60).forEach((a, idx) => {
        if (y + 16 > PAGE_H - BOTTOM_SAFE) {
          newPage(`Logged Activities (cont.) — ${dateSpan}`);
          drawActHeader();
        }
        rect(MARGIN, y, CONTENT_W, 16, idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#e2e8f0', 0.3);
        text(MARGIN + 6, y + 11, a.date || '', 7.2, false, '#475569');
        const label = a.title + (a.attachment_count ? ` [${a.attachment_count} file${a.attachment_count > 1 ? 's' : ''}]` : '');
        text(MARGIN + 64, y + 11, clipText(label, 52), 7.4, true, '#0f172a');
        text(MARGIN + 278, y + 11, clipText(a.category_name || 'General', 17), 7.2, false, '#334155');
        text(MARGIN + 370, y + 11, clipText(String(a.activity_type || '').replace(/_/g, ' '), 13), 7, false, '#475569');
        text(MARGIN + 440, y + 11, fmtMin(a.duration_minutes), 7.2, true, '#047857');
        text(MARGIN + 485, y + 11, `${a.focus_score || 0}/5`, 7.2, false, '#334155');
        y += 16;
      });
      y += 10;
    }

    // ===== 8. Completed Tasks Table =====
    const tasks = Array.isArray(r.completed_tasks_list) ? r.completed_tasks_list : [];
    if (tasks.length) {
      ensureSpace(44);
      text(MARGIN, y + 10, `Completed Tasks (${tasks.length})`, 10, true, '#0f172a');
      y += 16;
      const drawTaskHeader = () => {
        rect(MARGIN, y, CONTENT_W, 18, '#1e293b');
        text(MARGIN + 6, y + 12, 'DONE ON', 7, true, '#f8fafc');
        text(MARGIN + 70, y + 12, 'TASK', 7, true, '#f8fafc');
        text(MARGIN + 320, y + 12, 'PRIORITY', 7, true, '#f8fafc');
        text(MARGIN + 390, y + 12, 'PROJECT', 7, true, '#f8fafc');
        text(MARGIN + 475, y + 12, 'ACTUAL', 7, true, '#f8fafc');
        y += 18;
      };
      drawTaskHeader();
      tasks.slice(0, 50).forEach((t, idx) => {
        if (y + 16 > PAGE_H - BOTTOM_SAFE) {
          newPage(`Completed Tasks (cont.) — ${dateSpan}`);
          drawTaskHeader();
        }
        rect(MARGIN, y, CONTENT_W, 16, idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#e2e8f0', 0.3);
        text(MARGIN + 6, y + 11, t.completed_date || '', 7.2, false, '#475569');
        text(MARGIN + 70, y + 11, clipText(t.title, 48), 7.4, true, '#0f172a');
        text(MARGIN + 320, y + 11, t.priority || 'MEDIUM', 7, false, '#334155');
        text(MARGIN + 390, y + 11, clipText(t.project_name || '-', 16), 7.2, false, '#475569');
        text(MARGIN + 475, y + 11, t.actual_minutes > 0 ? fmtMin(t.actual_minutes) : '-', 7.2, false, '#047857');
        y += 16;
      });
    }

    pages.push(cmds);

    // Stamp footer on every page
    const totalPages = pages.length;
    pages.forEach((pCmds, idx) => {
      const fY = PAGE_H - 22;
      pCmds.push(`0.50 w ${hexRgb('#cbd5e1')} RG ${MARGIN.toFixed(2)} ${(PAGE_H - (fY - 10)).toFixed(2)} m ${(PAGE_W - MARGIN).toFixed(2)} ${(PAGE_H - (fY - 10)).toFixed(2)} l S`);
      pCmds.push(`BT /F1 7.0 Tf ${hexRgb('#64748b')} rg ${MARGIN.toFixed(2)} ${yTopToPdf(fY)} Td (${pdfSafe('Generated by PATPRS v4.1.0  |  (c) 2026 HackerG  |  https://github.com/HackerG3121/PATPRS')}) Tj ET`);
      const pgLbl = `Page ${idx + 1} of ${totalPages}`;
      pCmds.push(`BT /F2 7.0 Tf ${hexRgb('#64748b')} rg ${(PAGE_W - MARGIN - pgLbl.length * 3.8).toFixed(2)} ${yTopToPdf(fY)} Td (${pgLbl}) Tj ET`);
    });

    return pages;
  }

  function assemblePdfBytes(pageCmdArrays) {
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length; // 1-indexed PDF object number
    };

    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj('');   // placeholder 2
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    pageCmdArrays.forEach((cmdList) => {
      const stream = cmdList.join('\n') + '\n';
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      const pageId = addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`);
      pageIds.push(pageId);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    const chunks = ['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'];
    const offsets = [0];
    let byteOffset = chunks[0].length;

    objects.forEach((objBody, i) => {
      offsets.push(byteOffset);
      const entry = `${i + 1} 0 obj\n${objBody}\nendobj\n`;
      chunks.push(entry);
      byteOffset += entry.length;
    });

    const xrefOffset = byteOffset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(xref, trailer);

    const fullStr = chunks.join('');
    const bytes = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i++) {
      bytes[i] = fullStr.charCodeAt(i) & 0xff;
    }
    return bytes;
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function filenameFor(report) {
    const r = report || {};
    const s = r.week_start || 'report';
    const e = r.week_end && r.week_end !== s ? `_${r.week_end}` : '';
    return `patprs_report_${s}${e}.pdf`;
  }

  function generateBytes(report) {
    return assemblePdfBytes(buildPdfPages(report));
  }

  function generateBase64(report) {
    return bytesToBase64(generateBytes(report));
  }

  function generateBlob(report) {
    return new Blob([generateBytes(report)], { type: 'application/pdf' });
  }

  function downloadPdf(report) {
    const filename = filenameFor(report);
    const bytes = generateBytes(report);
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.openBinaryFile === 'function') {
      window.PATPRS_NATIVE.openBinaryFile(filename, 'application/pdf', bytesToBase64(bytes));
      return { filename, native: true, size: bytes.length };
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { filename, native: false, size: bytes.length };
  }

  return {
    filenameFor,
    generateBytes,
    generateBase64,
    generateBlob,
    downloadPdf,
    pdfSafe,
  };
})();
