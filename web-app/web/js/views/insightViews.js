/* © 2026 HackerG · PATPRS v4.1.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Insight Views: Notion-Style Knowledge Base, Achievements Timeline, Analytics, Reports
 * Strictly DOM-safe (zero HTML string injection).
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;
  const D = window.PATPRS.Domain;
  const UI = window.PATPRS.UI;
  const Charts = window.PATPRS.Charts;
  const el = UI.el;

  const NOTE_TEMPLATES = [
    { label: 'Meeting Notes', type: 'NOTE', md: '# Meeting Notes\n\n> [!INFO] Date: ' + S.todayIst() + '\n\n## Agenda\n- [ ] Topic 1\n- [ ] Topic 2\n\n## Decisions\n- \n\n## Action Items\n- [ ] Next step' },
    { label: 'Weekly Review', type: 'JOURNAL', md: '# Weekly Review\n\n## Wins\n- \n\n## Challenges\n- \n\n## Next Week Focus\n- [ ] Priority 1\n- [ ] Priority 2\n\n>>Reflection<<\nWhat energized me most this week?\n<<' },
    { label: 'Project Spec', type: 'PLAYBOOK', md: '# Project Spec\n\n> [!TIP] Goal: Define scope before coding.\n\n## Milestones\n- [ ] Design\n- [ ] Implementation\n- [ ] Testing\n\n| Area | Status | Notes |\n| --- | --- | --- |\n| Core | Planned | |' },
    { label: 'Learning Notes', type: 'REFERENCE', md: '# Learning Summary\n\n## Key Concepts\n- \n\n## Code Snippet\n```js\n// example\n```\n\n## Related Pages\n- [[Index]]' },
    { label: 'Daily Journal', type: 'JOURNAL', md: '# Journal · ' + S.todayIst() + '\n\n## Top 3 Today\n- [ ] \n- [ ] \n- [ ] \n\n## Gratitude / Notes\n> Keep it simple and consistent.' },
  ];

  const SLASH_BLOCKS = [
    { name: 'Heading 1', hint: '# Title', insert: '\n# Heading\n' },
    { name: 'Heading 2', hint: '## Section', insert: '\n## Section\n' },
    { name: 'To-do Item', hint: '- [ ] Task', insert: '\n- [ ] Task item' },
    { name: 'Callout', hint: '> [!TIP]', insert: '\n> [!TIP] Key insight here\n' },
    { name: 'Warning', hint: '> [!WARN]', insert: '\n> [!WARN] Watch out for this\n' },
    { name: 'Toggle', hint: '>>Title<<', insert: '\n>>Toggle Title<<\nHidden details here.\n<<\n' },
    { name: 'Quote', hint: '> Quote', insert: '\n> Notable quote\n' },
    { name: 'Code Block', hint: '```code```', insert: '\n```js\nconsole.log("hello");\n```\n' },
    { name: 'Table', hint: '| Col | Col |', insert: '\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n' },
    { name: 'Divider', hint: '---', insert: '\n---\n' },
    { name: 'Wiki Link', hint: '[[Page]]', insert: '[[Page Title]]' },
  ];

  function renderInline(text, onWikiClick) {
    const frag = document.createDocumentFragment();
    const regex = /(\[\[[^\]]+\]\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
    let last = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const tok = m[0];
      if (tok.startsWith('[[')) {
        const target = tok.slice(2, -2).trim();
        frag.appendChild(el('button', { type: 'button', className: 'wikilink-chip', text: target, onClick: () => { if (onWikiClick) onWikiClick(target); } }));
      } else if (tok.startsWith('`')) {
        frag.appendChild(el('code', { text: tok.slice(1, -1) }));
      } else if (tok.startsWith('**')) {
        frag.appendChild(el('strong', { text: tok.slice(2, -2) }));
      } else if (tok.startsWith('*')) {
        frag.appendChild(el('em', { text: tok.slice(1, -1) }));
      }
      last = regex.lastIndex;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function renderMarkdownPreview(md, opts) {
    const o = opts || {};
    const container = el('div', { className: 'md-preview' });
    const lines = String(md || '').split('\n');
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Code block
      if (line.trim().startsWith('```')) {
        const codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        const codeText = codeLines.join('\n');
        const copyBtn = el('button', {
          type: 'button',
          className: 'btn btn-sm md-copy-btn',
          text: 'Copy',
          onClick: () => {
            if (navigator.clipboard) navigator.clipboard.writeText(codeText).then(() => UI.toast('Copied code!', 'success')).catch(() => {});
          },
        });
        container.appendChild(el('div', { className: 'md-code-block' }, [
          copyBtn,
          el('pre', {}, el('code', { text: codeText })),
        ]));
        i++;
        continue;
      }

      // Toggle block: >>Title<< ... <<
      if (/^>>(.+)<<$/.test(line.trim())) {
        const title = line.trim().slice(2, -2).trim();
        const bodyLines = [];
        i++;
        while (i < lines.length && lines[i].trim() !== '<<') {
          bodyLines.push(lines[i]);
          i++;
        }
        const det = el('details', { className: 'md-toggle', open: false }, [
          el('summary', { text: title }),
          el('div', { style: 'padding-top:6px;' }, renderMarkdownPreview(bodyLines.join('\n'), o)),
        ]);
        container.appendChild(det);
        i++;
        continue;
      }

      // Markdown table
      if (line.trim().startsWith('|') && i + 1 < lines.length && /^\|[\s\-:|]+\|$/.test(lines[i + 1].trim())) {
        const splitRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const headers = splitRow(line);
        i += 2;
        const tbody = el('tbody');
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          const cells = splitRow(lines[i]);
          tbody.appendChild(el('tr', {}, headers.map((_, ci) => el('td', {}, renderInline(cells[ci] || '', o.onWikiClick)))));
          i++;
        }
        container.appendChild(el('div', { className: 'table-wrap', style: 'margin:8px 0;' },
          el('table', { className: 'data-table' }, [
            el('thead', {}, el('tr', {}, headers.map((h) => el('th', { text: h })))),
            tbody,
          ])
        ));
        continue;
      }

      // Divider
      if (/^---+$/.test(line.trim())) {
        container.appendChild(el('hr', { style: 'border:none;border-top:1px solid var(--border-subtle);margin:12px 0;' }));
        i++;
        continue;
      }

      // Headings
      if (line.startsWith('### ')) { container.appendChild(el('h3', {}, renderInline(line.slice(4), o.onWikiClick))); i++; continue; }
      if (line.startsWith('## '))  { container.appendChild(el('h2', {}, renderInline(line.slice(3), o.onWikiClick))); i++; continue; }
      if (line.startsWith('# '))   { container.appendChild(el('h1', {}, renderInline(line.slice(2), o.onWikiClick))); i++; continue; }

      // Interactive checkbox
      const todoMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
      if (todoMatch) {
        const checked = todoMatch[1].toLowerCase() === 'x';
        const lineIdx = i;
        const cb = el('input', { type: 'checkbox', checked });
        cb.addEventListener('change', () => {
          if (o.onToggleTodo) o.onToggleTodo(lineIdx);
        });
        container.appendChild(el('label', { className: 'md-todo' + (checked ? ' checked' : '') }, [
          cb,
          el('span', {}, renderInline(todoMatch[2], o.onWikiClick)),
        ]));
        i++;
        continue;
      }

      // Callout / Quote
      if (line.startsWith('> ')) {
        const qText = line.slice(2);
        const calloutMatch = qText.match(/^\[!(INFO|TIP|WARN)\]\s*(.*)$/i);
        if (calloutMatch) {
          const kind = calloutMatch[1].toLowerCase();
          container.appendChild(el('div', { className: 'md-callout ' + (kind === 'warn' ? 'warn' : kind === 'tip' ? 'tip' : '') }, renderInline(calloutMatch[2], o.onWikiClick)));
        } else {
          container.appendChild(el('div', { className: 'md-quote' }, renderInline(qText, o.onWikiClick)));
        }
        i++;
        continue;
      }

      // Bullet
      if (/^\s*[-*]\s+/.test(line)) {
        container.appendChild(el('div', { style: 'padding-left:14px;' }, ['• ', renderInline(line.replace(/^\s*[-*]\s+/, ''), o.onWikiClick)]));
        i++;
        continue;
      }

      if (line.trim()) {
        container.appendChild(el('p', { style: 'margin:5px 0;' }, renderInline(line, o.onWikiClick)));
      }
      i++;
    }
    return container;
  }

  function openNoteModal(existing, onSaved) {
    const n = existing || {};
    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'Page title', value: n.title || '' });
    const typeSel = UI.selectInput(C.ENUMS.note_type, n.note_type || 'NOTE');
    const tagsIn = el('input', { className: 'input', type: 'text', placeholder: 'comma, separated, tags', value: n.tags || '' });
    const urlIn = el('input', { className: 'input', type: 'url', placeholder: 'https://...', value: n.source_url || '' });
    const area = el('textarea', { className: 'textarea', style: 'min-height:240px;font-family:var(--font-mono);font-size:12.5px;', placeholder: 'Write Markdown or type / for blocks...' });
    area.value = n.content_md || '';

    const wordStat = el('span', { className: 'badge', text: '0 words' });
    const updateWords = () => {
      const wc = area.value.trim() ? area.value.trim().split(/\s+/).length : 0;
      wordStat.textContent = `${wc} word${wc === 1 ? '' : 's'}`;
    };
    updateWords();

    const slashBox = el('div', { className: 'slash-menu', style: 'display:none;' });
    const insertAtCursor = (txt) => {
      const start = area.selectionStart || 0;
      const end = area.selectionEnd || 0;
      area.value = area.value.slice(0, start) + txt + area.value.slice(end);
      area.focus();
      slashBox.style.display = 'none';
      updateWords();
      refreshPreview();
    };
    SLASH_BLOCKS.forEach((b) => {
      slashBox.appendChild(el('button', {
        type: 'button',
        className: 'slash-item',
        onClick: () => insertAtCursor(b.insert),
      }, [el('span', { text: b.name }), el('span', { text: b.hint })]));
    });

    let mode = n.id ? 'preview' : 'edit';
    const previewWrap = el('div');
    const editWrap = el('div');
    const btnEdit = el('button', { type: 'button', className: 'seg-btn', text: 'Write' });
    const btnPrev = el('button', { type: 'button', className: 'seg-btn', text: 'Preview' });

    function refreshPreview() {
      UI.clear(previewWrap);
      previewWrap.appendChild(renderMarkdownPreview(area.value, {
        onToggleTodo: (lineIdx) => {
          const lines = area.value.split('\n');
          if (/\[ \]/.test(lines[lineIdx] || '')) lines[lineIdx] = lines[lineIdx].replace('[ ]', '[x]');
          else if (/\[[xX]\]/.test(lines[lineIdx] || '')) lines[lineIdx] = lines[lineIdx].replace(/\[[xX]\]/, '[ ]');
          area.value = lines.join('\n');
          if (n.id) {
            D.saveNote({ ...n, title: titleIn.value || n.title, content_md: area.value, note_type: typeSel.value, tags: tagsIn.value, source_url: urlIn.value });
            if (onSaved) onSaved();
          }
          refreshPreview();
        },
        onWikiClick: (target) => {
          const hit = D.listNotes().find((x) => (x.title || '').toLowerCase() === target.toLowerCase());
          if (hit) { modal.close(); openNoteModal(hit, onSaved); }
          else UI.toast(`No page titled "${target}" yet.`, 'info');
        },
      }));
      if (n.id) {
        const backlinks = D.findBacklinks(n.title);
        if (backlinks.length) {
          previewWrap.appendChild(el('div', { style: 'margin-top:14px;padding-top:10px;border-top:1px solid var(--border-subtle);' }, [
            el('div', { className: 'stat-label', text: 'Backlinks', style: 'margin-bottom:6px;' }),
            el('div', { className: 'chip-row' }, backlinks.map((b) => el('button', { type: 'button', className: 'wikilink-chip', text: b.title, onClick: () => { modal.close(); openNoteModal(b, onSaved); } }))),
          ]));
        }
      }
    }

    function applyMode() {
      btnEdit.classList.toggle('active', mode === 'edit');
      btnPrev.classList.toggle('active', mode === 'preview');
      editWrap.style.display = mode === 'edit' ? '' : 'none';
      previewWrap.style.display = mode === 'preview' ? '' : 'none';
      if (mode === 'preview') refreshPreview();
    }

    area.addEventListener('input', () => {
      updateWords();
      const before = area.value.slice(0, area.selectionStart || 0);
      slashBox.style.display = /(^|\n)\/$/.test(before) ? 'grid' : 'none';
    });

    const toolbar = el('div', { className: 'md-toolbar' }, [
      el('button', { type: 'button', className: 'md-tool-btn', text: '+ Block /', onClick: () => { slashBox.style.display = slashBox.style.display === 'none' ? 'grid' : 'none'; } }),
      el('button', { type: 'button', className: 'md-tool-btn', text: 'H2', onClick: () => insertAtCursor('\n## ') }),
      el('button', { type: 'button', className: 'md-tool-btn', text: 'Todo', onClick: () => insertAtCursor('\n- [ ] ') }),
      el('button', { type: 'button', className: 'md-tool-btn', text: 'Callout', onClick: () => insertAtCursor('\n> [!TIP] ') }),
      el('button', { type: 'button', className: 'md-tool-btn', text: 'Toggle', onClick: () => insertAtCursor('\n>>Title<<\nDetails\n<<\n') }),
      el('button', { type: 'button', className: 'md-tool-btn', text: '[[Link]]', onClick: () => insertAtCursor('[[]]') }),
      el('button', { type: 'button', className: 'md-tool-btn', text: 'Code', onClick: () => insertAtCursor('\n```js\n\n```\n') }),
    ]);

    const tplRow = el('div', { className: 'chip-row scroll-x', style: 'margin-bottom:8px;' }, NOTE_TEMPLATES.map((t) =>
      el('button', {
        type: 'button',
        className: 'chip cyan',
        text: '+ ' + t.label,
        onClick: () => {
          if (!titleIn.value.trim()) titleIn.value = t.label;
          typeSel.value = t.type;
          area.value = t.md;
          mode = 'edit';
          updateWords();
          applyMode();
        },
      })
    ));

    editWrap.appendChild(tplRow);
    editWrap.appendChild(toolbar);
    editWrap.appendChild(area);
    editWrap.appendChild(slashBox);

    btnEdit.addEventListener('click', () => { mode = 'edit'; applyMode(); });
    btnPrev.addEventListener('click', () => { mode = 'preview'; applyMode(); });

    let modal = null;
    modal = UI.openModal({
      title: n.id ? n.title : 'New Knowledge Page',
      wide: true,
      body: el('div', { className: 'stack', style: 'gap:12px;' }, [
        el('div', { className: 'form-grid' }, [
          UI.field('Page Title', titleIn, null, true),
          UI.field('Type', typeSel),
          UI.field('Tags', tagsIn),
          UI.field('Source URL', urlIn, null, true),
        ]),
        el('div', { className: 'toolbar', style: 'margin-bottom:0;' }, [
          el('div', { className: 'segmented' }, [btnEdit, btnPrev]),
          wordStat,
        ]),
        editWrap,
        previewWrap,
      ]),
      footer: [
        n.id ? el('button', { type: 'button', className: 'btn', text: 'Duplicate', onClick: () => { D.duplicateNote(n.id); modal.close(); UI.toast('Page duplicated.', 'success'); if (onSaved) onSaved(); } }) : null,
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save Page',
          onClick: () => {
            try {
              D.saveNote({
                id: n.id,
                title: titleIn.value,
                note_type: typeSel.value,
                tags: tagsIn.value,
                source_url: urlIn.value,
                content_md: area.value,
                pinned: Boolean(n.pinned),
              });
              modal.close();
              UI.toast('Page saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
    applyMode();
  }

  function renderKnowledge(root) {
    let viewMode = 'cards';
    const wrap = el('div', { className: 'stack' });
    const qIn = el('input', { className: 'input', type: 'search', placeholder: 'Search pages & tags...', style: 'max-width:250px;' });
    const typeSel = UI.selectInput([{ value: '', label: 'All types' }].concat(C.ENUMS.note_type), '', { style: 'width:auto;' });
    const btnCards = el('button', { type: 'button', className: 'seg-btn active', text: 'Cards' });
    const btnTable = el('button', { type: 'button', className: 'seg-btn', text: 'Table' });
    const favStrip = el('div');
    const area = el('div');

    function draw() {
      const notes = D.listNotes({ q: qIn.value, note_type: typeSel.value });
      const pinned = D.listNotes({ pinned_only: true });
      btnCards.classList.toggle('active', viewMode === 'cards');
      btnTable.classList.toggle('active', viewMode === 'table');

      UI.clear(favStrip);
      if (pinned.length) {
        favStrip.appendChild(el('div', { className: 'favorites-strip' }, pinned.map((p) =>
          el('button', { type: 'button', className: 'fav-pill', onClick: () => openNoteModal(p, draw) }, [UI.icon('star', 13), p.title])
        )));
      }

      UI.clear(area);
      if (!notes.length) {
        area.appendChild(UI.emptyState('file', 'Your Knowledge Base is empty', 'Create Notion-style pages with / slash blocks, interactive todos, toggles, and [[wiki links]].', 'New Page', () => openNoteModal(null, draw)));
        return;
      }

      if (viewMode === 'table') {
        area.appendChild(UI.dataTable([
          { label: 'Title', render: (n) => el('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: (n.pinned ? '★ ' : '') + n.title, onClick: () => openNoteModal(n, draw) }) },
          { label: 'Type', render: (n) => el('span', { className: 'badge badge-cyan', text: n.note_type }) },
          { label: 'Tags', key: 'tags' },
          { label: 'Updated', render: (n) => (n.updated_at || '').slice(0, 10) },
        ], notes));
      } else {
        area.appendChild(el('div', { className: 'grid-2' }, notes.map((n) =>
          el('div', { className: 'card stack', style: 'gap:10px;' }, [
            el('div', { className: 'item-card-top' }, [
              el('h3', { className: 'card-title', text: (n.pinned ? '★ ' : '') + n.title }),
              el('span', { className: 'badge badge-cyan', text: n.note_type }),
            ]),
            el('p', { className: 'card-subtitle', text: (n.content_md || '').replace(/\s+/g, ' ').slice(0, 120) || 'Empty page' }),
            el('div', { className: 'item-card-meta' }, (n.tags || '').split(',').filter((x) => x.trim()).map((tg) => el('span', { className: 'badge', text: '#' + tg.trim() }))),
            el('div', { className: 'item-card-actions' }, [
              el('button', { type: 'button', className: 'btn btn-sm btn-primary', text: 'Open', onClick: () => openNoteModal(n, draw) }),
              el('button', { type: 'button', className: 'btn btn-sm', text: n.pinned ? 'Unpin' : 'Pin', onClick: () => { D.toggleNotePin(n.id); draw(); } }),
              el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Page', `Remove "${n.title}"?`, 'Delete', () => { D.deleteNote(n.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
            ]),
          ])
        )));
      }
    }

    qIn.addEventListener('input', draw);
    typeSel.addEventListener('change', draw);
    btnCards.addEventListener('click', () => { viewMode = 'cards'; draw(); });
    btnTable.addEventListener('click', () => { viewMode = 'table'; draw(); });

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'toolbar-group' }, [qIn, typeSel, el('div', { className: 'segmented' }, [btnCards, btnTable])]),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openNoteModal(null, draw) }, [UI.icon('plus', 15), 'New Page']),
    ]));
    wrap.appendChild(favStrip);
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 10. Achievement Timeline ----------
  function openAchievementModal(existing, onSaved) {
    const a = existing || {};
    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., Shipped PATPRS v3', value: a.title || '' });
    const dateIn = el('input', { className: 'input', type: 'date', value: a.date || S.todayIst() });
    const impSel = UI.selectInput(C.ENUMS.impact_level, a.impact_level || 'MAJOR');
    const urlIn = el('input', { className: 'input', type: 'url', placeholder: 'Evidence URL (optional)', value: a.evidence_url || '' });
    const descIn = el('textarea', { className: 'textarea', placeholder: 'What made this meaningful?' });
    descIn.value = a.description || '';

    let modal = null;
    modal = UI.openModal({
      title: a.id ? 'Edit Achievement' : 'Log Achievement',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Title', titleIn, null, true),
        UI.field('Date', dateIn),
        UI.field('Impact', impSel),
        UI.field('Evidence URL', urlIn, null, true),
        UI.field('Story / Notes', descIn, null, true),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save',
          onClick: () => {
            try {
              D.saveAchievement({ id: a.id, title: titleIn.value, date: dateIn.value, impact_level: impSel.value, evidence_url: urlIn.value, description: descIn.value });
              modal.close();
              UI.toast('Achievement saved!', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderAchievements(root) {
    const wrap = el('div', { className: 'stack' });
    const area = el('div');

    function draw() {
      const list = D.listAchievements();
      UI.clear(area);
      if (!list.length) {
        area.appendChild(UI.emptyState('award', 'No achievements yet', 'Record your wins, launches, certifications, and milestones.', 'Log Achievement', () => openAchievementModal(null, draw)));
        return;
      }
      const tl = el('div', { className: 'timeline' });
      let lastMonth = '';
      list.forEach((a) => {
        const m = (a.date || '').slice(0, 7);
        if (m && m !== lastMonth) {
          tl.appendChild(el('div', { className: 'timeline-month', text: m }));
          lastMonth = m;
        }
        tl.appendChild(el('div', { className: 'timeline-item' }, [
          el('div', { className: 'timeline-node' }),
          el('div', { className: 'item-card' }, [
            el('div', { className: 'item-card-top' }, [
              el('h4', { className: 'item-card-title', text: a.title }),
              el('span', { className: 'badge badge-green', text: a.impact_level }),
            ]),
            a.description ? el('p', { className: 'item-card-desc', text: a.description }) : null,
            el('div', { className: 'item-card-meta' }, [
              el('span', { className: 'badge', text: a.date }),
              a.evidence_url ? UI.safeExternalAnchor(a.evidence_url, 'Evidence ↗') : null,
            ]),
            el('div', { className: 'item-card-actions' }, [
              el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openAchievementModal(a, draw) }, [UI.icon('edit', 13), 'Edit']),
              el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Achievement', `Remove "${a.title}"?`, 'Delete', () => { D.deleteAchievement(a.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
            ]),
          ]),
        ]));
      });
      area.appendChild(tl);
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Your personal milestone timeline.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openAchievementModal(null, draw) }, [UI.icon('plus', 15), 'Log Achievement']),
    ]));
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 11. Analytics ----------
  function renderAnalytics(root, app) {
    let rangeDays = 30;
    const wrap = el('div', { className: 'stack' });
    const btns = [7, 30, 90].map((d) => {
      const b = el('button', { type: 'button', className: 'seg-btn' + (d === rangeDays ? ' active' : ''), text: d + 'D' });
      b.addEventListener('click', () => { rangeDays = d; draw(); });
      return { d, b };
    });
    const body = el('div', { className: 'stack' });

    function draw() {
      btns.forEach(({ d, b }) => b.classList.toggle('active', d === rangeDays));
      const a = D.getAnalytics(rangeDays);
      UI.clear(body);

      body.appendChild(el('div', { className: 'kpi-strip' }, [
        el('div', { className: 'kpi-tile green' }, [el('span', { className: 'stat-label', text: 'Total Focus' }), el('span', { className: 'stat-value', text: UI.formatMinutes(a.totalMinutes) }), el('span', { className: 'form-hint', text: `${a.activityCount} activities` })]),
        el('div', { className: 'kpi-tile cyan' }, [el('span', { className: 'stat-label', text: 'Daily Avg' }), el('span', { className: 'stat-value', text: UI.formatMinutes(a.avgDaily) }), el('span', { className: 'form-hint', text: `Last ${a.days} days` })]),
        el('div', { className: 'kpi-tile blue' }, [el('span', { className: 'stat-label', text: 'Coding vs Study' }), el('span', { className: 'stat-value', text: `${Math.round(a.codingMin / 60)}h / ${Math.round(a.studyMin / 60)}h` }), el('span', { className: 'form-hint', text: 'Click charts to filter' })]),
        el('div', { className: 'kpi-tile warn' }, [el('span', { className: 'stat-label', text: 'Avg Focus Score' }), el('span', { className: 'stat-value', text: `${a.avgFocus}/5` }), el('span', { className: 'form-hint', text: `${a.start} → ${a.end}` })]),
      ]));

      const lineWrap = el('div', { className: 'chart-canvas-wrap' });
      const catWrap = el('div', { className: 'chart-canvas-wrap' });
      const typeWrap = el('div', { className: 'chart-canvas-wrap' });

      body.appendChild(el('div', { className: 'card chart-card' }, [
        el('div', { className: 'card-header' }, [el('h3', { className: 'card-title', text: 'Daily Focus Trend' })]),
        lineWrap,
      ]));
      body.appendChild(el('div', { className: 'grid-2' }, [
        el('div', { className: 'card chart-card' }, [el('div', { className: 'card-header' }, [el('h3', { className: 'card-title', text: 'Time by Category' })]), catWrap]),
        el('div', { className: 'card chart-card' }, [el('div', { className: 'card-header' }, [el('h3', { className: 'card-title', text: 'Time by Activity Type' })]), typeWrap]),
      ]));
      body.appendChild(el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [el('h3', { className: 'card-title', text: 'Activity Heatmap' })]),
        UI.renderHeatmap(a.heatmap, (date) => app.navigate('activities', { exact_date: date }), { byDateAll: a.activityByDate, years: a.activityYears }),
      ]));

      Charts.lineChart('an-daily', lineWrap, a.daily.map((x) => x.label), a.daily.map((x) => x.minutes), {
        onSelect: (idx) => { const d = a.daily[idx]; if (d) app.navigate('activities', { exact_date: d.date }); },
      });
      if (a.byCategory.length) {
        Charts.doughnutChart('an-cat', catWrap, a.byCategory.map((c) => c.name), a.byCategory.map((c) => c.minutes), a.byCategory.map((c) => c.color), {
          onSelect: (idx) => { const c = a.byCategory[idx]; if (c) app.navigate('activities', { category_id: c.category_id }); },
        });
      } else {
        catWrap.appendChild(el('div', { className: 'empty-state', text: 'No category data in this window.' }));
      }
      if (a.byType.length) {
        Charts.barChart('an-type', typeWrap, a.byType.map((t) => t.type), a.byType.map((t) => t.minutes), {
          colors: '#06b6d4',
          onSelect: (idx) => { const t = a.byType[idx]; if (t) app.navigate('activities', { activity_type: t.type }); },
        });
      } else {
        typeWrap.appendChild(el('div', { className: 'empty-state', text: 'No activity type data in this window.' }));
      }
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Click any chart element to drill down into the matching activity logs.' }),
      el('div', { className: 'segmented' }, btns.map((x) => x.b)),
    ]));
    wrap.appendChild(body);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 12. Reports (Daily & Weekly + Email Delivery) ----------
  function renderReports(root) {
    let mode = 'today';
    const wrap = el('div', { className: 'stack' });
    const btnToday = el('button', { type: 'button', className: 'seg-btn active', text: 'Today' });
    const btnYest = el('button', { type: 'button', className: 'seg-btn', text: 'Yesterday' });
    const btnRoll = el('button', { type: 'button', className: 'seg-btn', text: 'Last 7 Days' });
    const btnPrev = el('button', { type: 'button', className: 'seg-btn', text: 'Prev Week' });
    const previewCard = el('div', { className: 'card stack' });
    const emailCard = el('div', { className: 'card stack' });
    const historyCard = el('div', { className: 'card stack' });

    const emails = D.getReportEmails();
    const primaryIn = el('input', { className: 'input', type: 'email', placeholder: 'your-email@example.com', value: emails.primary || '' });
    const altIn = el('input', { className: 'input', type: 'email', placeholder: 'Optional second email (CC)', value: emails.alt || '' });

    const saveEmailsBtn = el('button', {
      type: 'button',
      className: 'btn',
      text: 'Save Emails',
      onClick: () => {
        try {
          D.saveReportEmails(primaryIn.value, altIn.value);
          UI.toast('Report email recipients saved!', 'success');
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      },
    });

    const sendMailAppBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Send via Email App',
      onClick: () => {
        try {
          D.saveReportEmails(primaryIn.value, altIn.value);
          const r = D.buildReport(mode);
          const url = D.buildReportMailtoUrl(r, primaryIn.value, altIn.value);
          window.location.href = url;
          UI.toast('Opened your email app with report ready!', 'info');
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      },
    });

    const sendGmailBtn = el('button', {
      type: 'button',
      className: 'btn',
      text: 'Send via Gmail',
      onClick: async () => {
        sendGmailBtn.disabled = true;
        try {
          const r = D.buildReport(mode);
          const res = await D.sendReportViaGmail(r, primaryIn.value, altIn.value);
          UI.toast(`Report sent to ${res.to}${res.cc ? ' (CC: ' + res.cc + ')' : ''}!`, 'success');
        } catch (err) {
          UI.toast(err.message, 'error');
        } finally {
          sendGmailBtn.disabled = false;
        }
      },
    });

    const copyBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm',
      text: 'Copy Report',
      onClick: async () => {
        const msg = D.formatReportEmail(D.buildReport(mode));
        try {
          await navigator.clipboard.writeText(`${msg.subject}\n\n${msg.body}`);
          UI.toast('Report copied to clipboard!', 'success');
        } catch (_) {
          UI.downloadFile(`patprs_report_${D.buildReport(mode).week_start}.txt`, `${msg.subject}\n\n${msg.body}`, 'text/plain');
          UI.toast('Report downloaded as text file.', 'info');
        }
      },
    });

    emailCard.appendChild(el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h3', { className: 'card-title', text: 'Email Daily / Weekly Report' }),
        el('p', { className: 'card-subtitle', text: 'Send the selected Day or Week report to your primary email and an optional alternative email (CC).' }),
      ]),
      el('span', { className: 'badge badge-cyan', text: '2 Recipients' }),
    ]));
    emailCard.appendChild(el('div', { className: 'form-grid' }, [
      UI.field('Your Email (Primary)', primaryIn, 'Auto-filled from your signed-in Google account when available.'),
      UI.field('Alternative Email (Optional CC)', altIn, 'Receives an identical copy of the report.'),
    ]));
    emailCard.appendChild(el('div', { className: 'toolbar-group' }, [
      sendMailAppBtn,
      window.PATPRS.Auth && window.PATPRS.Auth.isGoogleMode() ? sendGmailBtn : null,
      saveEmailsBtn,
      copyBtn,
    ]));
    emailCard.appendChild(el('div', { className: 'form-hint', text: '“Send via Email App” works immediately on Web, Windows & Android with zero extra setup. “Send via Gmail” sends directly inside PATPRS once Gmail API & `gmail.send` are enabled in Google Cloud Console.' }));

    const DAY_OPTS = [
      { value: '1', label: 'Monday' },
      { value: '2', label: 'Tuesday' },
      { value: '3', label: 'Wednesday' },
      { value: '4', label: 'Thursday' },
      { value: '5', label: 'Friday' },
      { value: '6', label: 'Saturday' },
      { value: '0', label: 'Sunday' },
    ];
    const DAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const autoCfg = D.getAutoWeeklyReportConfig();
    const autoToggleSel = UI.selectInput([{ value: 'true', label: 'Enabled' }, { value: 'false', label: 'Disabled' }], autoCfg.enabled ? 'true' : 'false');
    const autoDaySel = UI.selectInput(DAY_OPTS, String(autoCfg.dayOfWeek));
    const autoBadge = el('span', {
      className: 'badge ' + (autoCfg.enabled ? 'badge-green' : ''),
      text: autoCfg.enabled ? `AUTO ON · ${DAY_SHORT[autoCfg.dayOfWeek]}` : 'OFF',
    });
    const autoCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: 'Auto-Send Weekly Report' }),
          el('p', { className: 'card-subtitle', text: 'Automatically saves & emails last week’s summary to your Primary + Alternative (CC) email each week.' }),
        ]),
        autoBadge,
      ]),
      el('div', { className: 'form-grid' }, [
        UI.field('Auto Weekly Report', autoToggleSel),
        UI.field('Send On Day', autoDaySel, 'Reports the previous full week (Mon–Sun).'),
      ]),
      autoCfg.lastSentWeek ? el('div', { className: 'form-hint', text: `Last auto-sent week starting: ${autoCfg.lastSentWeek}` }) : null,
      el('div', { className: 'toolbar-group' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save Auto Schedule',
          onClick: () => {
            try {
              if (primaryIn.value.trim()) D.saveReportEmails(primaryIn.value, altIn.value);
              const saved = D.saveAutoWeeklyReportConfig(autoToggleSel.value === 'true', Number(autoDaySel.value));
              autoBadge.className = 'badge ' + (saved.enabled ? 'badge-green' : '');
              autoBadge.textContent = saved.enabled ? `AUTO ON · ${DAY_SHORT[saved.dayOfWeek]}` : 'OFF';
              UI.toast(saved.enabled ? `Auto weekly report scheduled for ${DAY_OPTS.find((x) => Number(x.value) === saved.dayOfWeek).label}!` : 'Auto weekly report disabled.', 'success');
            } catch (err) {
              UI.toast(err.message, 'error');
            }
          },
        }),
      ]),
      el('div', { className: 'form-hint', text: 'Because PATPRS runs without a central server, it checks on open each week on/after your chosen day and sends automatically via Gmail when connected (or saves a snapshot & prompts Email App otherwise).' }),
    ]);

    function draw() {
      btnToday.classList.toggle('active', mode === 'today');
      btnYest.classList.toggle('active', mode === 'yesterday');
      btnRoll.classList.toggle('active', mode === 'rolling');
      btnPrev.classList.toggle('active', mode === 'prev_week');
      const r = D.buildReport(mode);
      UI.clear(previewCard);
      previewCard.appendChild(el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', text: r.period_label }),
          el('p', { className: 'card-subtitle', text: r.is_daily ? r.week_start : `${r.week_start} → ${r.week_end}` }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Save Report Snapshot',
          onClick: () => { D.saveReportSnapshot(mode); UI.toast('Report saved to history.', 'success'); draw(); },
        }),
      ]));
      previewCard.appendChild(el('p', { text: r.summary_text, style: 'margin:0;' }));
      previewCard.appendChild(el('div', { className: 'kpi-strip' }, [
        el('div', { className: 'kpi-tile green' }, [el('span', { className: 'stat-label', text: 'Focus Time' }), el('span', { className: 'stat-value', text: UI.formatMinutes(r.total_minutes) })]),
        el('div', { className: 'kpi-tile cyan' }, [el('span', { className: 'stat-label', text: 'Activities' }), el('span', { className: 'stat-value', text: String(r.activity_count) })]),
        el('div', { className: 'kpi-tile blue' }, [el('span', { className: 'stat-label', text: 'Tasks Done' }), el('span', { className: 'stat-value', text: String(r.tasks_completed) })]),
        el('div', { className: 'kpi-tile warn' }, [el('span', { className: 'stat-label', text: 'Avg Focus' }), el('span', { className: 'stat-value', text: `${r.focus_avg}/5` })]),
      ]));
      if (Array.isArray(r.top_categories) && r.top_categories.length) {
        previewCard.appendChild(el('div', { className: 'chip-row' }, r.top_categories.map((c) =>
          el('span', { className: 'badge badge-cyan', text: `${c.name}: ${UI.formatMinutes(c.minutes)}` })
        )));
      }
      previewCard.appendChild(el('div', { className: 'stack', style: 'gap:6px;' }, [
        el('div', { className: 'stat-label', text: 'Actionable Suggestions' }),
        ...r.suggestions.map((s) => el('div', { className: 'callout tip', text: s })),
      ]));

      const history = D.listReports();
      UI.clear(historyCard);
      historyCard.appendChild(el('h3', { className: 'card-title', text: 'Saved Report History' }));
      historyCard.appendChild(UI.dataTable([
        { label: 'Period', render: (h) => (h.week_start === h.week_end ? h.week_start : `${h.week_start} → ${h.week_end}`) },
        { label: 'Focus', render: (h) => UI.formatMinutes(h.total_minutes) },
        { label: 'Tasks', key: 'tasks_completed' },
        { label: 'Avg Focus', render: (h) => `${h.focus_avg}/5` },
      ], history, 'No saved snapshots yet. Click "Save Report Snapshot" above.'));
    }

    btnToday.addEventListener('click', () => { mode = 'today'; draw(); });
    btnYest.addEventListener('click', () => { mode = 'yesterday'; draw(); });
    btnRoll.addEventListener('click', () => { mode = 'rolling'; draw(); });
    btnPrev.addEventListener('click', () => { mode = 'prev_week'; draw(); });

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'segmented' }, [btnToday, btnYest, btnRoll, btnPrev]),
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        text: 'Export Report JSON',
        onClick: () => {
          const r = D.buildReport(mode);
          UI.downloadFile(`patprs_report_${r.week_start}.json`, JSON.stringify(r, null, 2), 'application/json');
        },
      }),
    ]));
    wrap.appendChild(previewCard);
    wrap.appendChild(emailCard);
    wrap.appendChild(autoCard);
    wrap.appendChild(historyCard);
    root.appendChild(wrap);
    draw();
  }

  window.PATPRS.Views.knowledge = renderKnowledge;
  window.PATPRS.Views.achievements = renderAchievements;
  window.PATPRS.Views.analytics = renderAnalytics;
  window.PATPRS.Views.reports = renderReports;
})();
