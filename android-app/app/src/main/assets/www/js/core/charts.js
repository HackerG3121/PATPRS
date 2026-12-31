/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Theme-Aware Chart.js v4 Wrappers with Click-Through & SVG Fallback
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Charts = (function () {
  const instances = new Map();

  function cssVar(name, fallback) {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  }

  function destroy(key) {
    const prev = instances.get(key);
    if (prev && typeof prev.destroy === 'function') prev.destroy();
    instances.delete(key);
  }

  function destroyAll() {
    instances.forEach((c) => {
      if (c && typeof c.destroy === 'function') c.destroy();
    });
    instances.clear();
  }

  function palette() {
    return {
      text: cssVar('--text-secondary', '#94a3b8'),
      grid: cssVar('--border-subtle', 'rgba(148,163,184,0.16)'),
      green: cssVar('--accent-green', '#10b981'),
      cyan: cssVar('--accent-cyan', '#06b6d4'),
      blue: cssVar('--accent-blue', '#3b82f6'),
      surface: cssVar('--bg-surface', '#0f1623'),
    };
  }

  function svgFallback(container, labels, values, colors, onSelect) {
    const el = window.PATPRS.UI.el;
    container.textContent = '';
    const maxVal = Math.max(1, ...values.map((v) => Number(v) || 0));
    const wrap = el('div', { style: 'display:flex;align-items:flex-end;gap:6px;height:190px;padding:12px 4px 24px;' });
    labels.forEach((lbl, idx) => {
      const v = Number(values[idx]) || 0;
      const pct = Math.max(3, Math.round((v / maxVal) * 100));
      const col = el('button', {
        type: 'button',
        title: `${lbl}: ${v}`,
        style: `flex:1;min-width:10px;height:${pct}%;background:${Array.isArray(colors) ? (colors[idx % colors.length]) : colors};border:none;border-radius:4px 4px 0 0;cursor:pointer;position:relative;`,
        onClick: () => { if (onSelect) onSelect(idx, lbl); },
      });
      wrap.appendChild(col);
    });
    container.appendChild(wrap);
  }

  function renderChart(key, container, cfg) {
    destroy(key);
    if (!container) return;
    container.textContent = '';
    if (typeof window.Chart !== 'function') {
      const ds = (cfg.data && cfg.data.datasets && cfg.data.datasets[0]) || { data: [] };
      svgFallback(container, (cfg.data && cfg.data.labels) || [], ds.data || [], ds.backgroundColor || palette().green, cfg._onSelect);
      return;
    }
    const canvas = document.createElement('canvas');
    container.appendChild(canvas);
    const chart = new window.Chart(canvas, cfg);
    instances.set(key, chart);
  }

  function barChart(key, container, labels, values, opts) {
    const p = palette();
    const o = opts || {};
    renderChart(key, container, {
      type: 'bar',
      _onSelect: o.onSelect,
      data: {
        labels,
        datasets: [{
          label: o.label || 'Minutes',
          data: values,
          backgroundColor: o.colors || p.green,
          borderRadius: 6,
          maxBarThickness: 36,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_evt, elems) => {
          if (o.onSelect && elems && elems.length) {
            const idx = elems[0].index;
            o.onSelect(idx, labels[idx]);
          }
        },
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: p.text, font: { size: 11 } }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: p.text, font: { size: 11 } }, grid: { color: p.grid } },
        },
      },
    });
  }

  function lineChart(key, container, labels, values, opts) {
    const p = palette();
    const o = opts || {};
    renderChart(key, container, {
      type: 'line',
      _onSelect: o.onSelect,
      data: {
        labels,
        datasets: [{
          label: o.label || 'Value',
          data: values,
          borderColor: o.color || p.cyan,
          backgroundColor: 'rgba(6, 182, 212, 0.14)',
          tension: 0.35,
          fill: true,
          pointRadius: 3,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_evt, elems) => {
          if (o.onSelect && elems && elems.length) {
            const idx = elems[0].index;
            o.onSelect(idx, labels[idx]);
          }
        },
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: p.text, font: { size: 10 }, maxRotation: 0, autoSkip: true }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: p.text, font: { size: 11 } }, grid: { color: p.grid } },
        },
      },
    });
  }

  function doughnutChart(key, container, labels, values, colors, opts) {
    const p = palette();
    const o = opts || {};
    renderChart(key, container, {
      type: 'doughnut',
      _onSelect: o.onSelect,
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: colors && colors.length ? colors : [p.green, p.cyan, p.blue, '#8b5cf6', '#f59e0b'],
          borderColor: p.surface,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        onClick: (_evt, elems) => {
          if (o.onSelect && elems && elems.length) {
            const idx = elems[0].index;
            o.onSelect(idx, labels[idx]);
          }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: p.text, boxWidth: 12, font: { size: 11 } },
          },
        },
      },
    });
  }

  return { barChart, lineChart, doughnutChart, destroy, destroyAll };
})();
