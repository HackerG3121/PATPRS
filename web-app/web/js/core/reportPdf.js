/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3.15 — Zero-Dependency Dark Dashboard Vector PDF Report Generator
 *
 * Matches the modern PATPRS dark analytics dashboard layout:
 *  - Rounded dark cards (#161b22 on #0d1117 canvas)
 *  - Target Progress inner card & 4 colored-accent KPI tiles
 *  - Side-by-side Daily Focus Bar Chart + True Vector Doughnut Chart (Time by Category)
 *  - Side-by-side Activity Type Breakdown + Project Breakdown & Highlights
 *  - Actionable Insights & auto-paginated Activities / Completed Tasks tables
 *
 * Works 100% offline across Web, Windows, Linux, and Android WebView.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.ReportPdf = (function () {
  const PAGE_W = 595.28; // A4 width (pt)
  const PAGE_H = 841.89; // A4 height (pt)
  const MARGIN = 26;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BOTTOM_SAFE = 40;
  const COL_GAP = 12;
  const HALF_W = (CONTENT_W - COL_GAP) / 2;

  // Modern dark dashboard palette (matching PATPRS dark analytics preview)
  const C = {
    bg: '#0d1117',
    card: '#161b22',
    inner: '#0d1117',
    border: '#30363d',
    borderSoft: '#21262d',
    text: '#f0f6fc',
    muted: '#8b949e',
    sub: '#c9d1d9',
    blue: '#58a6ff',
    yellow: '#eab308',
    green: '#34d399',
    purple: '#a78bfa',
    red: '#f87171',
    cyan: '#22d3ee',
    orange: '#fb923c',
    track: '#21262d',
  };

  const SERIES_COLORS = ['#58a6ff', '#eab308', '#a78bfa', '#f87171', '#34d399', '#22d3ee', '#fb923c', '#94a3b8'];
  const TYPE_COLORS = {
    CODING: '#58a6ff',
    DEEP_WORK: '#eab308',
    STUDY: '#34d399',
    MEETING: '#a78bfa',
    PLANNING: '#22d3ee',
    REVIEW: '#fb923c',
    EXERCISE: '#4ade80',
    ADMIN: '#94a3b8',
    OTHER: '#64748b',
  };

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
    const s = String(str == null ? '' : str)
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2192/g, '->')
      .replace(/[^\x20-\x7e]/g, '')
      .trim();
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
      if (!cur) cur = w;
      else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function hexRgb(hex, fallback) {
    const h = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    const raw = h ? h[1] : (fallback || '58a6ff');
    const n = parseInt(raw, 16);
    return `${(((n >> 16) & 255) / 255).toFixed(3)} ${(((n >> 8) & 255) / 255).toFixed(3)} ${((n & 255) / 255).toFixed(3)}`;
  }

  function yP(yFromTop) {
    return (PAGE_H - yFromTop).toFixed(2);
  }

  function estWidth(str, size, bold) {
    return String(str == null ? '' : str).length * (size || 9) * (bold ? 0.54 : 0.49);
  }

  function buildPdfPages(report) {
    const r = report || {};
    const pages = [];
    let cmds = [];
    let y = MARGIN;

    const paintCanvas = () => {
      cmds.push(`${hexRgb(C.bg)} rg 0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)} re f`);
    };

    const rect = (x, topY, w, h, fillHex, strokeHex, lw) => {
      const py = PAGE_H - topY - h;
      if (fillHex) cmds.push(`${hexRgb(fillHex)} rg`);
      if (strokeHex) cmds.push(`${(lw || 0.7).toFixed(2)} w ${hexRgb(strokeHex)} RG`);
      cmds.push(`${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fillHex && strokeHex ? 'B' : fillHex ? 'f' : 'S'}`);
    };

    // Rounded rectangle using exact cubic Bézier quarter-circles (k = 0.5522847)
    const roundRect = (x, topY, w, h, rad, fillHex, strokeHex, lw) => {
      const rr = Math.min(rad || 6, w / 2, h / 2);
      const k = 0.5522847 * rr;
      const x0 = x;
      const x1 = x + w;
      const y1 = PAGE_H - topY;     // top in PDF coords
      const y0 = PAGE_H - topY - h; // bottom in PDF coords

      if (fillHex) cmds.push(`${hexRgb(fillHex)} rg`);
      if (strokeHex) cmds.push(`${(lw || 0.7).toFixed(2)} w ${hexRgb(strokeHex)} RG`);

      cmds.push(`${(x0 + rr).toFixed(2)} ${y1.toFixed(2)} m`);
      cmds.push(`${(x1 - rr).toFixed(2)} ${y1.toFixed(2)} l`);
      cmds.push(`${(x1 - rr + k).toFixed(2)} ${y1.toFixed(2)} ${x1.toFixed(2)} ${(y1 - rr + k).toFixed(2)} ${x1.toFixed(2)} ${(y1 - rr).toFixed(2)} c`);
      cmds.push(`${x1.toFixed(2)} ${(y0 + rr).toFixed(2)} l`);
      cmds.push(`${x1.toFixed(2)} ${(y0 + rr - k).toFixed(2)} ${(x1 - rr + k).toFixed(2)} ${y0.toFixed(2)} ${(x1 - rr).toFixed(2)} ${y0.toFixed(2)} c`);
      cmds.push(`${(x0 + rr).toFixed(2)} ${y0.toFixed(2)} l`);
      cmds.push(`${(x0 + rr - k).toFixed(2)} ${y0.toFixed(2)} ${x0.toFixed(2)} ${(y0 + rr - k).toFixed(2)} ${x0.toFixed(2)} ${(y0 + rr).toFixed(2)} c`);
      cmds.push(`${x0.toFixed(2)} ${(y1 - rr).toFixed(2)} l`);
      cmds.push(`${x0.toFixed(2)} ${(y1 - rr + k).toFixed(2)} ${(x0 + rr - k).toFixed(2)} ${y1.toFixed(2)} ${(x0 + rr).toFixed(2)} ${y1.toFixed(2)} c`);
      cmds.push(fillHex && strokeHex ? 'B' : fillHex ? 'f' : 'S');
    };

    const circleFill = (cx, topCy, rad, fillHex) => {
      const cy = PAGE_H - topCy;
      const k = 0.5522847 * rad;
      cmds.push(`${hexRgb(fillHex)} rg`);
      cmds.push(`${(cx + rad).toFixed(2)} ${cy.toFixed(2)} m`);
      cmds.push(`${(cx + rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + rad).toFixed(2)} ${cx.toFixed(2)} ${(cy + rad).toFixed(2)} c`);
      cmds.push(`${(cx - k).toFixed(2)} ${(cy + rad).toFixed(2)} ${(cx - rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - rad).toFixed(2)} ${cy.toFixed(2)} c`);
      cmds.push(`${(cx - rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - rad).toFixed(2)} ${cx.toFixed(2)} ${(cy - rad).toFixed(2)} c`);
      cmds.push(`${(cx + k).toFixed(2)} ${(cy - rad).toFixed(2)} ${(cx + rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + rad).toFixed(2)} ${cy.toFixed(2)} c`);
      cmds.push('f');
    };

    // Smooth vector ring arc (doughnut segment) drawn as thick polyline stroke in PDF coords
    const donutArc = (cx, topCy, rad, strokeW, startAngleDeg, endAngleDeg, colorHex) => {
      const cy = PAGE_H - topCy;
      const span = endAngleDeg - startAngleDeg;
      if (span <= 0.1) return;
      const steps = Math.max(8, Math.ceil(span / 4));
      cmds.push(`${strokeW.toFixed(2)} w 0 J ${hexRgb(colorHex)} RG`);
      for (let i = 0; i <= steps; i++) {
        // Angle clockwise starting from 12 o'clock (-90 in math coords -> +90 in PDF coords)
        const deg = 90 - (startAngleDeg + (span * i) / steps);
        const radA = (deg * Math.PI) / 180;
        const px = cx + rad * Math.cos(radA);
        const py = cy + rad * Math.sin(radA);
        cmds.push(`${px.toFixed(2)} ${py.toFixed(2)} ${i === 0 ? 'm' : 'l'}`);
      }
      cmds.push('S');
    };

    const line = (x1, topY1, x2, topY2, strokeHex, lw, dashed) => {
      cmds.push(`${(lw || 0.6).toFixed(2)} w ${hexRgb(strokeHex || C.borderSoft)} RG`);
      if (dashed) cmds.push('[2 3] 0 d');
      cmds.push(`${x1.toFixed(2)} ${yP(topY1)} m ${x2.toFixed(2)} ${yP(topY2)} l S`);
      if (dashed) cmds.push('[] 0 d');
    };

    const text = (x, topBaseY, str, size, bold, colorHex) => {
      cmds.push(`BT /${bold ? 'F2' : 'F1'} ${(size || 9).toFixed(1)} Tf ${hexRgb(colorHex || C.text)} rg ${x.toFixed(2)} ${yP(topBaseY)} Td (${pdfSafe(str)}) Tj ET`);
    };

    const textRight = (rightX, topBaseY, str, size, bold, colorHex) => {
      text(Math.max(MARGIN, rightX - estWidth(str, size, bold)), topBaseY, str, size, bold, colorHex);
    };

    const textCenter = (cx, topBaseY, str, size, bold, colorHex) => {
      text(cx - estWidth(str, size, bold) / 2, topBaseY, str, size, bold, colorHex);
    };

    const pill = (x, topY, label, bgHex, borderHex, textHex, size, bold) => {
      const sz = size || 7.2;
      const w = estWidth(label, sz, bold) + 16;
      const h = sz + 9;
      roundRect(x, topY, w, h, h / 2, bgHex, borderHex, 0.7);
      textCenter(x + w / 2, topY + h / 2 + sz * 0.33, label, sz, bold, textHex);
      return w;
    };

    const newPage = (continuationTitle) => {
      if (cmds.length) pages.push(cmds);
      cmds = [];
      paintCanvas();
      y = MARGIN;
      if (continuationTitle) {
        roundRect(MARGIN, y, CONTENT_W, 28, 8, C.card, C.border, 0.7);
        circleFill(MARGIN + 14, y + 14, 3.5, C.green);
        text(MARGIN + 24, y + 17.5, continuationTitle, 9.5, true, C.text);
        y += 40;
      }
    };

    const ensureSpace = (needed, contTitle) => {
      if (y + needed > PAGE_H - BOTTOM_SAFE) {
        newPage(contTitle || `${r.period_label || 'PATPRS Report'} (cont.)`);
      }
    };

    // Start Page 1
    paintCanvas();

    const dateSpan = r.is_daily ? r.week_start : `${r.week_start} -> ${r.week_end}`;
    const d = r.prev_delta || {};
    const vsSpan = d.prev_start && d.prev_end ? `  |  Compared vs ${d.prev_start} -> ${d.prev_end}` : '';

    // ===== 1. Hero Summary Card (matches dark dashboard top card) =====
    const heroH = 178;
    roundRect(MARGIN, y, CONTENT_W, heroH, 10, C.card, C.border, 0.8);

    // Title + Type pill + Target pill
    const titleStr = clipText(r.period_label || 'Detailed Report', 42);
    text(MARGIN + 18, y + 27, titleStr, 14.5, true, C.text);
    const titleW = estWidth(titleStr, 14.5, true);
    pill(MARGIN + 26 + titleW, y + 13, String(r.report_type || 'REPORT'), '#112233', '#2d4a63', C.blue, 6.8, true);

    const tgtLabel = `Target ${r.target_pct || 0}%`;
    const tgtW = estWidth(tgtLabel, 8.2, true) + 20;
    roundRect(PAGE_W - MARGIN - 16 - tgtW, y + 12, tgtW, 22, 6, C.inner, C.border, 0.7);
    textCenter(PAGE_W - MARGIN - 16 - tgtW / 2, y + 26, tgtLabel, 8.2, true, Number(r.target_pct || 0) >= 100 ? C.green : C.text);

    // Subtitle
    text(MARGIN + 18, y + 43, `${dateSpan}  |  ${r.days_count || 1} day${(r.days_count || 1) === 1 ? '' : 's'}${vsSpan}`, 7.6, false, C.muted);

    // Target Progress inner card
    const progX = MARGIN + 16;
    const progY = y + 54;
    const progW = CONTENT_W - 32;
    roundRect(progX, progY, progW, 38, 7, C.inner, C.borderSoft, 0.7);
    text(progX + 12, progY + 15, `Target Progress: ${r.target_pct || 0}%`, 8, true, C.sub);
    textRight(progX + progW - 12, progY + 15, `${fmtMin(r.total_minutes)} / ${fmtMin(r.target_minutes || 0)}`, 8, false, C.muted);
    roundRect(progX + 12, progY + 23, progW - 24, 7, 3.5, C.track);
    const fillW = Math.min(progW - 24, Math.max(0, (Number(r.target_pct || 0) / 100) * (progW - 24)));
    if (fillW > 2) {
      roundRect(progX + 12, progY + 23, fillW, 7, 3.5, Number(r.target_pct || 0) >= 100 ? C.green : C.blue);
    }

    // 4 KPI Cards inside hero card
    const kpiGap = 10;
    const kpiW = (progW - kpiGap * 3) / 4;
    const kpiY = y + 104;
    const kpiH = 60;
    const fmtDelta = (val, fmt) => {
      if (!d.has_prev_data) return { t: 'No prev period data', c: C.muted };
      if (!val) return { t: 'Same vs prev', c: C.muted };
      return {
        t: `${val > 0 ? '+' : '-'}${fmt ? fmt(Math.abs(val)) : Math.abs(val)} vs prev`,
        c: val > 0 ? C.green : C.red,
      };
    };
    const kpiDefs = [
      { label: 'FOCUS TIME', val: fmtMin(r.total_minutes), dlt: fmtDelta(d.minutes_delta, fmtMin), accent: C.blue },
      { label: 'ACTIVITIES', val: String(r.activity_count || 0), dlt: fmtDelta(d.activities_delta), accent: C.yellow },
      { label: 'TASKS DONE', val: String(r.tasks_completed || 0), dlt: fmtDelta(d.tasks_delta), accent: C.green },
      { label: 'AVG FOCUS', val: `${r.focus_avg || 0}/5`, dlt: d.has_prev_data ? fmtDelta(d.focus_delta) : { t: `Mood ${r.mood_avg || 0}/5`, c: C.muted }, accent: C.purple },
    ];
    kpiDefs.forEach((k, i) => {
      const kx = progX + i * (kpiW + kpiGap);
      roundRect(kx, kpiY, kpiW, kpiH, 7, C.inner, C.borderSoft, 0.7);
      // Colored left accent strip
      roundRect(kx, kpiY + 6, 3.2, kpiH - 12, 1.6, k.accent);
      text(kx + 12, kpiY + 18, k.label, 6.8, true, C.muted);
      text(kx + 12, kpiY + 38, k.val, 15.5, true, C.text);
      text(kx + 12, kpiY + 51, clipText(k.dlt.t, 20), 7.2, true, k.dlt.c);
    });

    y += heroH + 12;

    // ===== 2. Two-Column Charts Row (Bar Chart + True Vector Doughnut Chart) =====
    const chartsH = 198;
    // Left Card: Daily Focus Breakdown / Focus Score Distribution
    const leftX = MARGIN;
    roundRect(leftX, y, HALF_W, chartsH, 10, C.card, C.border, 0.8);
    const barTitle = r.is_daily ? 'Focus Score Distribution' : 'Daily Focus Breakdown';
    const barBadge = r.is_daily ? `${r.activity_count || 0} sessions` : `${r.active_days || 0}/${r.days_count || 1} active days`;
    text(leftX + 16, y + 23, barTitle, 10.5, true, C.text);
    const bbW = estWidth(barBadge, 7, false) + 16;
    pill(leftX + HALF_W - 14 - bbW, y + 11, barBadge, C.inner, C.borderSoft, C.muted, 7, false);

    const series = r.is_daily
      ? [1, 2, 3, 4, 5].map((k) => ({ label: `${k}/5`, val: (r.focus_distribution && r.focus_distribution[k]) || 0 }))
      : (Array.isArray(r.daily_breakdown) && r.daily_breakdown.length
          ? r.daily_breakdown.slice(0, 31).map((x) => ({ label: x.label || String(x.date || '').slice(5), val: Number(x.minutes) || 0 }))
          : [{ label: '-', val: 0 }]);

    const maxV = Math.max(1, ...series.map((s) => s.val));
    const plotX = leftX + 16;
    const plotW = HALF_W - 32;
    const plotTop = y + 48;
    const plotBottom = y + chartsH - 28;
    const plotH = plotBottom - plotTop;

    [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
      const gy = plotBottom - f * plotH;
      line(plotX, gy, plotX + plotW, gy, C.borderSoft, 0.5, f > 0);
    });

    const step = plotW / series.length;
    const bw = Math.min(26, Math.max(4, step * 0.68));
    series.forEach((pt, idx) => {
      const bx = plotX + idx * step + (step - bw) / 2;
      const bh = pt.val > 0 ? Math.max(6, (pt.val / maxV) * plotH) : 2;
      roundRect(bx, plotBottom - bh, bw, bh, Math.min(3.5, bw / 2), pt.val > 0 ? C.blue : C.track);
      if (series.length <= 10 || idx % 3 === 0) {
        textCenter(bx + bw / 2, plotBottom + 13, pt.label, 6.4, false, C.muted);
      }
    });

    // Right Card: Time by Category (TRUE VECTOR DOUGHNUT CHART + Full Legend)
    const rightX = MARGIN + HALF_W + COL_GAP;
    roundRect(rightX, y, HALF_W, chartsH, 10, C.card, C.border, 0.8);
    const cats = Array.isArray(r.top_categories) ? r.top_categories : [];
    const catBadge = `${cats.length} categor${cats.length === 1 ? 'y' : 'ies'}`;
    text(rightX + 16, y + 23, 'Time by Category', 10.5, true, C.text);
    const cbW = estWidth(catBadge, 7, false) + 16;
    pill(rightX + HALF_W - 14 - cbW, y + 11, catBadge, C.inner, C.borderSoft, C.muted, 7, false);

    const dCx = rightX + 62;
    const dCy = y + 116;
    const dRad = 42;
    const dStroke = 17;
    if (!cats.length || !r.total_minutes) {
      donutArc(dCx, dCy, dRad, dStroke, 0, 359.8, C.track);
      textCenter(dCx, dCy + 3, 'No data', 8, false, C.muted);
    } else {
      let angle = 0;
      const catRows = cats.slice(0, 6);
      const sumCat = catRows.reduce((s, c) => s + (Number(c.minutes) || 0), 0) || r.total_minutes;
      catRows.forEach((cat, i) => {
        const span = Math.max(2, ((Number(cat.minutes) || 0) / sumCat) * 360);
        const col = SERIES_COLORS[i % SERIES_COLORS.length];
        donutArc(dCx, dCy, dRad, dStroke, angle, Math.min(360, angle + span), col);
        angle += span;
      });
      textCenter(dCx, dCy + 1, fmtMin(r.total_minutes), 11.5, true, C.text);
      textCenter(dCx, dCy + 12, 'total focus', 6.8, false, C.muted);

      // Legend beside doughnut
      const legX = rightX + 118;
      let legY = y + 66 + Math.max(0, (6 - catRows.length) * 9);
      catRows.forEach((cat, i) => {
        const col = SERIES_COLORS[i % SERIES_COLORS.length];
        circleFill(legX + 3, legY - 2.5, 3, col);
        text(legX + 10, legY, clipText(cat.name, 17), 7, false, C.sub);
        textRight(rightX + HALF_W - 12, legY, `${fmtMin(cat.minutes)}  ${cat.pct || 0}%`, 6.7, false, C.muted);
        legY += 20;
      });
    }

    y += chartsH + 12;

    // ===== 3. Two-Column Breakdowns Row (Activity Types + Projects & Highlights) =====
    const typeRows = (Array.isArray(r.type_breakdown) ? r.type_breakdown : []).slice(0, 5);
    const prjRows = (Array.isArray(r.project_breakdown) ? r.project_breakdown : []).slice(0, 4);
    const leftCardNeed = 48 + Math.max(1, typeRows.length) * 24;
    const rightCardNeed = 76 + Math.max(1, prjRows.length) * 24;
    const row3H = Math.max(leftCardNeed, rightCardNeed);
    ensureSpace(row3H + 12);

    // Left: Activity Type Breakdown
    roundRect(leftX, y, HALF_W, row3H, 10, C.card, C.border, 0.8);
    text(leftX + 16, y + 23, 'Activity Type Breakdown', 10.5, true, C.text);
    const tcBadge = 'Time | Count | %';
    pill(leftX + HALF_W - 14 - (estWidth(tcBadge, 6.4, false) + 14), y + 11, tcBadge, C.inner, C.borderSoft, C.muted, 6.4, false);
    let ty = y + 46;
    if (!typeRows.length) {
      text(leftX + 16, ty, 'No activity types logged.', 8, false, C.muted);
    } else {
      typeRows.forEach((it, i) => {
        const col = TYPE_COLORS[it.type] || SERIES_COLORS[i % SERIES_COLORS.length];
        circleFill(leftX + 19, ty - 2.5, 3, col);
        text(leftX + 27, ty, clipText(String(it.type || 'OTHER').replace(/_/g, ' '), 18), 7.6, true, C.text);
        textRight(leftX + HALF_W - 14, ty, `${fmtMin(it.minutes)} | ${it.count} | ${it.pct || 0}%`, 6.9, false, C.muted);
        roundRect(leftX + 16, ty + 5, HALF_W - 30, 5.5, 2.75, C.track);
        const fw = Math.max(3, (Math.min(100, Number(it.pct || 0)) / 100) * (HALF_W - 30));
        roundRect(leftX + 16, ty + 5, fw, 5.5, 2.75, col);
        ty += 24;
      });
    }

    // Right: Project Breakdown & Highlights
    roundRect(rightX, y, HALF_W, row3H, 10, C.card, C.border, 0.8);
    text(rightX + 16, y + 23, 'Projects & Highlights', 10.5, true, C.text);
    if (r.best_day) {
      const pkLbl = `Peak ${r.best_day.date}`;
      pill(rightX + HALF_W - 14 - (estWidth(pkLbl, 6.5, true) + 14), y + 11, pkLbl, '#0e2920', '#1e4d3b', C.green, 6.5, true);
    }
    // Highlight chips
    let cx = rightX + 16;
    const chipY = y + 36;
    [
      `Active: ${r.active_days || 0}/${r.days_count || 1}d`,
      `Avg/Day: ${fmtMin(r.avg_daily_minutes || 0)}`,
      `Mood: ${r.mood_avg || 0}/5`,
    ].forEach((lbl) => {
      const w = pill(cx, chipY, lbl, C.inner, C.borderSoft, C.sub, 6.5, false);
      cx += w + 5;
    });
    let py = y + 70;
    if (!prjRows.length) {
      text(rightX + 16, py, 'No projects logged.', 8, false, C.muted);
    } else {
      prjRows.forEach((it, i) => {
        const col = SERIES_COLORS[i % SERIES_COLORS.length];
        circleFill(rightX + 19, py - 2.5, 3, col);
        text(rightX + 27, py, clipText(it.name || 'Unassigned', 18), 7.6, true, C.text);
        textRight(rightX + HALF_W - 14, py, `${fmtMin(it.minutes)} | ${it.count} | ${it.pct || 0}%`, 6.9, false, C.muted);
        roundRect(rightX + 16, py + 5, HALF_W - 30, 5.5, 2.75, C.track);
        const fw = Math.max(3, (Math.min(100, Number(it.pct || 0)) / 100) * (HALF_W - 30));
        roundRect(rightX + 16, py + 5, fw, 5.5, 2.75, col);
        py += 24;
      });
    }

    y += row3H + 12;

    // ===== 4. Actionable Insights Card =====
    const insights = Array.isArray(r.suggestions) ? r.suggestions : [];
    if (insights.length) {
      const rowHeights = insights.map((s) => 12 + wrapLines(s, 96).length * 10.5);
      const totalInsH = 40 + rowHeights.reduce((a, b) => a + b + 5, 0);
      ensureSpace(totalInsH + 10);
      roundRect(MARGIN, y, CONTENT_W, totalInsH, 10, C.card, C.border, 0.8);
      text(MARGIN + 16, y + 23, 'Actionable Insights & Suggestions', 10.5, true, C.text);
      const insLbl = `${insights.length} insight${insights.length === 1 ? '' : 's'}`;
      pill(PAGE_W - MARGIN - 16 - (estWidth(insLbl, 6.8, true) + 16), y + 11, insLbl, '#0d2633', '#1e4b60', C.cyan, 6.8, true);
      let iy = y + 36;
      insights.forEach((s, idx) => {
        const lines = wrapLines(s, 96);
        const bh = rowHeights[idx];
        roundRect(MARGIN + 14, iy, CONTENT_W - 28, bh, 6, C.inner, C.borderSoft, 0.6);
        roundRect(MARGIN + 14, iy + 4, 2.8, bh - 8, 1.4, C.cyan);
        lines.forEach((ln, li) => text(MARGIN + 25, iy + 13 + li * 10.5, ln, 7.8, false, C.sub));
        iy += bh + 5;
      });
      y += totalInsH + 12;
    }

    // ===== 5. Detailed Logged Activities Table =====
    const acts = Array.isArray(r.activities_list) ? r.activities_list : [];
    ensureSpace(Math.min(180, 64 + Math.max(1, acts.length) * 19));
    text(MARGIN + 4, y + 12, `Logged Activities (${acts.length})`, 10.5, true, C.text);
    y += 20;

    const drawActHeader = () => {
      roundRect(MARGIN, y, CONTENT_W, 21, 5, '#1f2937', C.border, 0.6);
      text(MARGIN + 10, y + 13.5, 'DATE', 7, true, C.muted);
      text(MARGIN + 68, y + 13.5, 'ACTIVITY', 7, true, C.muted);
      text(MARGIN + 290, y + 13.5, 'CATEGORY', 7, true, C.muted);
      text(MARGIN + 382, y + 13.5, 'TYPE', 7, true, C.muted);
      text(MARGIN + 450, y + 13.5, 'TIME', 7, true, C.muted);
      text(MARGIN + 498, y + 13.5, 'FOCUS', 7, true, C.muted);
      y += 24;
    };
    drawActHeader();
    if (!acts.length) {
      roundRect(MARGIN, y, CONTENT_W, 22, 4, C.card, C.borderSoft, 0.5);
      text(MARGIN + 10, y + 14, 'No activities logged in this period.', 7.8, false, C.muted);
      y += 28;
    } else {
      acts.slice(0, 60).forEach((a, idx) => {
        if (y + 20 > PAGE_H - BOTTOM_SAFE) {
          newPage(`Logged Activities (cont.) - ${dateSpan}`);
          drawActHeader();
        }
        rect(MARGIN, y, CONTENT_W, 19, idx % 2 === 0 ? C.card : C.inner, C.borderSoft, 0.4);
        text(MARGIN + 10, y + 12.5, a.date || '', 7.3, false, C.muted);
        const label = a.title + (a.attachment_count ? ` [${a.attachment_count} file${a.attachment_count > 1 ? 's' : ''}]` : '');
        text(MARGIN + 68, y + 12.5, clipText(label, 48), 7.5, true, C.text);
        text(MARGIN + 290, y + 12.5, clipText(a.category_name || 'General', 17), 7.3, false, C.sub);
        text(MARGIN + 382, y + 12.5, clipText(String(a.activity_type || '').replace(/_/g, ' '), 13), 7, false, C.muted);
        text(MARGIN + 450, y + 12.5, fmtMin(a.duration_minutes), 7.4, true, C.green);
        text(MARGIN + 498, y + 12.5, `${a.focus_score || 0}/5`, 7.3, false, C.sub);
        y += 19;
      });
      y += 12;
    }

    // ===== 6. Completed Tasks Table =====
    const tasks = Array.isArray(r.completed_tasks_list) ? r.completed_tasks_list : [];
    if (tasks.length) {
      ensureSpace(64);
      text(MARGIN + 4, y + 12, `Completed Tasks (${tasks.length})`, 10.5, true, C.text);
      y += 20;
      const drawTaskHeader = () => {
        roundRect(MARGIN, y, CONTENT_W, 21, 5, '#1f2937', C.border, 0.6);
        text(MARGIN + 10, y + 13.5, 'DONE ON', 7, true, C.muted);
        text(MARGIN + 74, y + 13.5, 'TASK', 7, true, C.muted);
        text(MARGIN + 332, y + 13.5, 'PRIORITY', 7, true, C.muted);
        text(MARGIN + 402, y + 13.5, 'PROJECT', 7, true, C.muted);
        text(MARGIN + 488, y + 13.5, 'ACTUAL', 7, true, C.muted);
        y += 24;
      };
      drawTaskHeader();
      tasks.slice(0, 50).forEach((t, idx) => {
        if (y + 20 > PAGE_H - BOTTOM_SAFE) {
          newPage(`Completed Tasks (cont.) - ${dateSpan}`);
          drawTaskHeader();
        }
        rect(MARGIN, y, CONTENT_W, 19, idx % 2 === 0 ? C.card : C.inner, C.borderSoft, 0.4);
        text(MARGIN + 10, y + 12.5, t.completed_date || '', 7.3, false, C.muted);
        text(MARGIN + 74, y + 12.5, clipText(t.title, 50), 7.5, true, C.text);
        const pCol = t.priority === 'CRITICAL' ? C.red : t.priority === 'HIGH' ? C.yellow : C.blue;
        text(MARGIN + 332, y + 12.5, t.priority || 'MEDIUM', 7, true, pCol);
        text(MARGIN + 402, y + 12.5, clipText(t.project_name || '-', 16), 7.3, false, C.sub);
        text(MARGIN + 488, y + 12.5, t.actual_minutes > 0 ? fmtMin(t.actual_minutes) : '-', 7.3, true, C.green);
        y += 19;
      });
    }

    pages.push(cmds);

    // Stamp footer on every page
    const totalPages = pages.length;
    pages.forEach((pCmds, idx) => {
      const fY = PAGE_H - 18;
      pCmds.push(`0.50 w ${hexRgb(C.borderSoft)} RG ${MARGIN.toFixed(2)} ${(PAGE_H - (fY - 10)).toFixed(2)} m ${(PAGE_W - MARGIN).toFixed(2)} ${(PAGE_H - (fY - 10)).toFixed(2)} l S`);
      pCmds.push(`BT /F1 6.8 Tf ${hexRgb(C.muted)} rg ${MARGIN.toFixed(2)} ${yP(fY)} Td (${pdfSafe('Generated by PATPRS v3.15.0  |  (c) 2026 HackerG  |  https://github.com/HackerG3121/PATPRS')}) Tj ET`);
      const pgLbl = `Page ${idx + 1} of ${totalPages}`;
      pCmds.push(`BT /F2 6.8 Tf ${hexRgb(C.muted)} rg ${(PAGE_W - MARGIN - estWidth(pgLbl, 6.8, true)).toFixed(2)} ${yP(fY)} Td (${pgLbl}) Tj ET`);
    });

    return pages;
  }

  function assemblePdfBytes(pageCmdArrays) {
    const objects = [];
    const addObj = (body) => { objects.push(body); return objects.length; };

    const catalogId = addObj('');
    const pagesId = addObj('');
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
    for (let i = 1; i <= objects.length; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(xref, trailer);

    const fullStr = chunks.join('');
    const bytes = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i++) bytes[i] = fullStr.charCodeAt(i) & 0xff;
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
