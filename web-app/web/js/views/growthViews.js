/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3 — Growth Views: Projects, Goals (+ Check-Ins), Learning Tracker, Skills Tracker
 */
window.PATPRS = window.PATPRS || {};
window.PATPRS.Views = window.PATPRS.Views || {};

(function () {
  const C = window.PATPRS.CONSTANTS;
  const S = window.PATPRS.Security;
  const D = window.PATPRS.Domain;
  const UI = window.PATPRS.UI;
  const el = UI.el;

  // ---------- 5. Project Manager ----------
  function openProjectModal(existing, onSaved) {
    const p = existing || {};
    const nameIn = el('input', { className: 'input', type: 'text', placeholder: 'Project name', value: p.name || '' });
    const descIn = el('textarea', { className: 'textarea', placeholder: 'Scope & goals...' });
    descIn.value = p.description || '';
    const statusSel = UI.selectInput(C.ENUMS.project_status, p.status || 'ACTIVE');
    const priSel = UI.selectInput(C.ENUMS.priority, p.priority || 'MEDIUM');
    const modeSel = UI.selectInput(C.ENUMS.progress_mode, p.progress_mode || 'AUTO_TASKS');
    const pctIn = el('input', { className: 'input', type: 'number', min: '0', max: '100', value: String(p.progress_pct || 0) });
    const repoIn = el('input', { className: 'input', type: 'text', placeholder: 'owner/repo (optional)', value: p.github_repo || '' });
    const targetIn = el('input', { className: 'input', type: 'date', value: p.target_date || '' });
    const colorIn = el('input', { className: 'color-input', type: 'color', value: p.color || '#3b82f6' });
    const Files = window.PATPRS.Files;
    const uploader = Files ? Files.createUploaderWidget(p.attachments_json) : null;

    let modal = null;
    modal = UI.openModal({
      title: p.id ? 'Edit Project' : 'New Project',
      onClose: () => { if (uploader) uploader.cleanupUnsaved(); },
      body: el('div', { className: 'form-grid' }, [
        UI.field('Project Name', nameIn, null, true),
        UI.field('Status', statusSel),
        UI.field('Priority', priSel),
        UI.field('Progress Mode', modeSel),
        UI.field('Manual % (if MANUAL)', pctIn),
        UI.field('GitHub Repo', repoIn),
        UI.field('Target Date', targetIn),
        UI.field('Accent Color', colorIn),
        UI.field('Description', descIn, null, true),
        uploader ? UI.field('Attachments (PDF / Image / Files · max 5 MB)', uploader.node, null, true) : null,
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: p.id ? 'Save' : 'Create Project',
          onClick: () => {
            try {
              D.saveProject({
                id: p.id, name: nameIn.value, description: descIn.value,
                status: statusSel.value, priority: priSel.value,
                progress_mode: modeSel.value, progress_pct: Number(pctIn.value),
                github_repo: repoIn.value, target_date: targetIn.value, color: colorIn.value,
                attachments_json: uploader ? uploader.getAttachmentsJson() : (p.attachments_json || '[]'),
              });
              if (uploader) uploader.commitPending();
              modal.close();
              UI.toast('Project saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderProjects(root) {
    const wrap = el('div', { className: 'stack' });
    const listArea = el('div', { className: 'grid-2' });

    function draw() {
      const projects = D.listProjects();
      UI.clear(listArea);
      if (!projects.length) {
        listArea.className = '';
        listArea.appendChild(UI.emptyState('folder', 'No projects yet', 'Track initiatives with auto task progress and logged hours.', 'Create Project', () => openProjectModal(null, draw)));
        return;
      }
      listArea.className = 'grid-2';
      projects.forEach((p) => {
        listArea.appendChild(el('div', { className: 'card stack', style: 'gap:10px;border-top:3px solid ' + (p.color || '#3b82f6') }, [
          el('div', { className: 'item-card-top' }, [
            el('div', {}, [
              el('h3', { className: 'card-title', text: p.name }),
              p.description ? el('p', { className: 'card-subtitle', text: p.description }) : null,
            ]),
            el('span', { className: 'badge badge-cyan', text: p.status }),
          ]),
          el('div', {}, [
            el('div', { style: 'display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;font-family:var(--font-mono);' }, [
              el('span', { text: `${p.progress_pct}%` }),
              el('span', { text: `${p.task_done}/${p.task_total} tasks · ${UI.formatMinutes(p.logged_minutes)}` }),
            ]),
            el('div', { className: 'progress-track' }, el('div', { className: 'progress-fill', style: `width:${p.progress_pct}%;` })),
          ]),
          el('div', { className: 'item-card-meta' }, [
            el('span', { className: 'badge', text: p.priority }),
            el('span', { className: 'badge badge-blue', text: p.progress_mode === 'AUTO_TASKS' ? 'Auto Tasks' : 'Manual %' }),
            p.github_repo ? UI.safeExternalAnchor('https://github.com/' + p.github_repo, p.github_repo) : null,
          ]),
          window.PATPRS.Files ? window.PATPRS.Files.renderAttachmentChips(p.attachments_json) : null,
          el('div', { className: 'item-card-actions' }, [
            el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openProjectModal(p, draw) }, [UI.icon('edit', 13), 'Edit']),
            el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Project', `Archive "${p.name}"?`, 'Delete', () => { D.deleteProject(p.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
          ]),
        ]));
      });
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Projects auto-calculate progress from linked tasks when set to AUTO_TASKS.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openProjectModal(null, draw) }, [UI.icon('plus', 15), 'New Project']),
    ]));
    wrap.appendChild(listArea);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 6. Goal Manager (+ Check-Ins) ----------
  function openGoalModal(existing, onSaved) {
    const g = existing || {};
    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., Ship 4 side projects', value: g.title || '' });
    const horizonSel = UI.selectInput(C.ENUMS.goal_horizon, g.horizon || 'MONTHLY');
    const metricSel = UI.selectInput(C.ENUMS.metric_type, g.metric_type || 'COUNT');
    const targetIn = el('input', { className: 'input', type: 'number', min: '1', value: String(g.target_value || 10) });
    const currentIn = el('input', { className: 'input', type: 'number', min: '0', value: String(g.current_value || 0) });
    const unitIn = el('input', { className: 'input', type: 'text', placeholder: 'hours / commits / chapters', value: g.unit || 'units' });
    const dueIn = el('input', { className: 'input', type: 'date', value: g.target_date || '' });
    const descIn = el('textarea', { className: 'textarea', placeholder: 'Why this matters...' });
    descIn.value = g.description || '';

    let modal = null;
    modal = UI.openModal({
      title: g.id ? 'Edit Goal' : 'New Goal',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Goal Title', titleIn, null, true),
        UI.field('Horizon', horizonSel),
        UI.field('Metric Type', metricSel),
        UI.field('Target Value', targetIn),
        UI.field('Current Value', currentIn),
        UI.field('Unit Label', unitIn),
        UI.field('Target Date', dueIn),
        UI.field('Description', descIn, null, true),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: g.id ? 'Save' : 'Create Goal',
          onClick: () => {
            try {
              D.saveGoal({
                id: g.id, title: titleIn.value, description: descIn.value,
                horizon: horizonSel.value, metric_type: metricSel.value,
                target_value: Number(targetIn.value), current_value: Number(currentIn.value),
                unit: unitIn.value, target_date: dueIn.value,
              });
              modal.close();
              UI.toast('Goal saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function openCheckinModal(goal, onSaved) {
    const deltaIn = el('input', { className: 'input', type: 'number', step: 'any', value: '1' });
    const noteIn = el('input', { className: 'input', type: 'text', placeholder: 'Progress note...' });
    let modal = null;
    modal = UI.openModal({
      title: `Check-In · ${goal.title}`,
      body: el('div', { className: 'stack' }, [
        el('div', { className: 'form-grid' }, [
          UI.field(`Add Delta (${goal.unit})`, deltaIn),
          UI.field('Note', noteIn),
        ]),
        goal.checkins.length
          ? el('div', { className: 'stack', style: 'gap:6px;' }, [
            el('div', { className: 'stat-label', text: 'Recent History' }),
            ...goal.checkins.slice(0, 8).map((c) => el('div', { className: 'checkin-row' }, [
              el('span', { text: `${c.date} · ${c.note || 'Progress check-in'}` }),
              el('span', { className: 'badge badge-green', text: `${c.delta >= 0 ? '+' : ''}${c.delta} → ${c.value_after}` }),
            ])),
          ])
          : el('div', { className: 'form-hint', text: 'No check-ins recorded yet.' }),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Close', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Log Check-In',
          onClick: () => {
            try {
              D.logGoalCheckin(goal.id, Number(deltaIn.value), noteIn.value);
              modal.close();
              UI.toast('Check-in recorded!', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderGoals(root) {
    const wrap = el('div', { className: 'stack' });
    const listArea = el('div', { className: 'grid-2' });

    function draw() {
      const goals = D.listGoals();
      UI.clear(listArea);
      if (!goals.length) {
        listArea.className = '';
        listArea.appendChild(UI.emptyState('target', 'No goals yet', 'Set measurable weekly, monthly, or yearly targets with check-in history.', 'New Goal', () => openGoalModal(null, draw)));
        return;
      }
      listArea.className = 'grid-2';
      goals.forEach((g) => {
        listArea.appendChild(el('div', { className: 'card stack', style: 'gap:10px;' }, [
          el('div', { className: 'item-card-top' }, [
            el('div', {}, [
              el('h3', { className: 'card-title', text: g.title }),
              g.description ? el('p', { className: 'card-subtitle', text: g.description }) : null,
            ]),
            el('span', { className: 'badge ' + (g.status === 'ACHIEVED' ? 'badge-green' : 'badge-cyan'), text: g.status }),
          ]),
          el('div', {}, [
            el('div', { style: 'display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;font-family:var(--font-mono);' }, [
              el('span', { text: `${g.current_value} / ${g.target_value} ${g.unit}` }),
              el('span', { text: `${g.pct}%` }),
            ]),
            el('div', { className: 'progress-track' }, el('div', { className: 'progress-fill', style: `width:${g.pct}%;` })),
          ]),
          el('div', { className: 'item-card-meta' }, [
            el('span', { className: 'badge badge-blue', text: g.horizon }),
            g.target_date ? el('span', { className: 'badge', text: `Target ${g.target_date}` }) : null,
            el('span', { className: 'badge', text: `${g.checkins.length} check-in(s)` }),
          ]),
          el('div', { className: 'item-card-actions' }, [
            el('button', { type: 'button', className: 'btn btn-sm btn-primary', text: '+ Check-In', onClick: () => openCheckinModal(g, draw) }),
            el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openGoalModal(g, draw) }, [UI.icon('edit', 13), 'Edit']),
            el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Goal', `Remove "${g.title}"?`, 'Delete', () => { D.deleteGoal(g.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
          ]),
        ]));
      });
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Track measurable outcomes with timestamped delta history.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openGoalModal(null, draw) }, [UI.icon('plus', 15), 'New Goal']),
    ]));
    wrap.appendChild(listArea);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 7. Learning Tracker ----------
  function openLearningModal(existing, onSaved) {
    const l = existing || {};
    const titleIn = el('input', { className: 'input', type: 'text', placeholder: 'Course, book, or article title', value: l.title || '' });
    const typeSel = UI.selectInput(C.ENUMS.resource_type, l.resource_type || 'COURSE');
    const provIn = el('input', { className: 'input', type: 'text', placeholder: 'Coursera, MDN, YouTube...', value: l.provider || '' });
    const urlIn = el('input', { className: 'input', type: 'url', placeholder: 'https://...', value: l.url || '' });
    const totalIn = el('input', { className: 'input', type: 'number', min: '1', value: String(l.total_units || 10) });
    const doneIn = el('input', { className: 'input', type: 'number', min: '0', value: String(l.completed_units || 0) });
    const notesIn = el('textarea', { className: 'textarea', placeholder: 'Key takeaways...' });
    notesIn.value = l.notes || '';

    let modal = null;
    modal = UI.openModal({
      title: l.id ? 'Edit Learning Item' : 'Add Learning Resource',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Title', titleIn, null, true),
        UI.field('Type', typeSel),
        UI.field('Provider', provIn),
        UI.field('Completed Units', doneIn),
        UI.field('Total Units', totalIn),
        UI.field('URL (https://)', urlIn, null, true),
        UI.field('Notes', notesIn, null, true),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save',
          onClick: () => {
            try {
              D.saveLearning({
                id: l.id, title: titleIn.value, resource_type: typeSel.value,
                provider: provIn.value, url: urlIn.value,
                completed_units: Number(doneIn.value), total_units: Number(totalIn.value),
                notes: notesIn.value,
              });
              modal.close();
              UI.toast('Learning item saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderLearning(root) {
    const wrap = el('div', { className: 'stack' });
    const area = el('div', { className: 'grid-2' });

    function draw() {
      const items = D.listLearning();
      UI.clear(area);
      if (!items.length) {
        area.className = '';
        area.appendChild(UI.emptyState('book', 'No learning items yet', 'Track courses, books, videos, and articles unit by unit.', 'Add Resource', () => openLearningModal(null, draw)));
        return;
      }
      area.className = 'grid-2';
      items.forEach((l) => {
        area.appendChild(el('div', { className: 'card stack', style: 'gap:10px;' }, [
          el('div', { className: 'item-card-top' }, [
            el('div', {}, [
              el('h3', { className: 'card-title', text: l.title }),
              el('p', { className: 'card-subtitle', text: l.provider || l.resource_type }),
            ]),
            el('span', { className: 'badge ' + (l.status === 'COMPLETED' ? 'badge-green' : 'badge-cyan'), text: l.status }),
          ]),
          el('div', {}, [
            el('div', { style: 'display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;font-family:var(--font-mono);' }, [
              el('span', { text: `${l.completed_units} / ${l.total_units} units` }),
              el('span', { text: `${l.pct}%` }),
            ]),
            el('div', { className: 'progress-track' }, el('div', { className: 'progress-fill blue', style: `width:${l.pct}%;` })),
          ]),
          el('div', { className: 'item-card-meta' }, [
            el('span', { className: 'badge', text: l.resource_type }),
            l.url ? UI.safeExternalAnchor(l.url, 'Open Link ↗') : null,
          ]),
          el('div', { className: 'item-card-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-primary',
              disabled: l.completed_units >= l.total_units,
              text: '+1 Unit',
              onClick: () => { D.incrementLearningUnit(l.id, 1); draw(); },
            }),
            el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openLearningModal(l, draw) }, [UI.icon('edit', 13), 'Edit']),
            el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Resource', `Remove "${l.title}"?`, 'Delete', () => { D.deleteLearning(l.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
          ]),
        ]));
      });
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Track courses, books, docs, and videos with one-tap +1 Unit progress.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openLearningModal(null, draw) }, [UI.icon('plus', 15), 'Add Resource']),
    ]));
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  // ---------- 8. Skill Development Tracker ----------
  function openSkillModal(existing, onSaved) {
    const s = existing || {};
    const nameIn = el('input', { className: 'input', type: 'text', placeholder: 'e.g., TypeScript', value: s.name || '' });
    const domIn = el('input', { className: 'input', type: 'text', placeholder: 'Engineering, Design, Cloud...', value: s.domain || 'Engineering' });
    const curVal = el('span', { className: 'badge badge-green', text: `${s.current_level != null ? s.current_level : 25}%` });
    const curIn = el('input', { className: 'range-input', type: 'range', min: '0', max: '100', value: String(s.current_level != null ? s.current_level : 25) });
    curIn.addEventListener('input', () => { curVal.textContent = curIn.value + '%'; });
    const tgtIn = el('input', { className: 'input', type: 'number', min: '0', max: '100', value: String(s.target_level != null ? s.target_level : 80) });
    const hrsIn = el('input', { className: 'input', type: 'number', min: '0', step: '0.5', value: String(s.practice_hours || 0) });
    const notesIn = el('textarea', { className: 'textarea', placeholder: 'Focus areas...' });
    notesIn.value = s.notes || '';

    let modal = null;
    modal = UI.openModal({
      title: s.id ? 'Edit Skill' : 'Add Skill',
      body: el('div', { className: 'form-grid' }, [
        UI.field('Skill Name', nameIn),
        UI.field('Domain', domIn),
        UI.field('Current Level', el('div', { style: 'display:flex;align-items:center;gap:10px;' }, [curIn, curVal]), null, true),
        UI.field('Target Level (%)', tgtIn),
        UI.field('Practice Hours', hrsIn),
        UI.field('Notes', notesIn, null, true),
      ]),
      footer: [
        el('button', { type: 'button', className: 'btn', text: 'Cancel', onClick: () => modal.close() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Save',
          onClick: () => {
            try {
              D.saveSkill({
                id: s.id, name: nameIn.value, domain: domIn.value,
                current_level: Number(curIn.value), target_level: Number(tgtIn.value),
                practice_hours: Number(hrsIn.value), notes: notesIn.value,
              });
              modal.close();
              UI.toast('Skill saved.', 'success');
              if (onSaved) onSaved();
            } catch (err) { UI.toast(err.message, 'error'); }
          },
        }),
      ],
    });
  }

  function renderSkills(root) {
    const wrap = el('div', { className: 'stack' });
    const area = el('div', { className: 'grid-2' });

    function draw() {
      const skills = D.listSkills();
      UI.clear(area);
      if (!skills.length) {
        area.className = '';
        area.appendChild(UI.emptyState('zap', 'No skills tracked yet', 'Add skills to measure mastery bands, target markers, and practice hours.', 'Add Skill', () => openSkillModal(null, draw)));
        return;
      }
      area.className = 'grid-2';
      skills.forEach((s) => {
        area.appendChild(el('div', { className: 'card stack', style: 'gap:10px;' }, [
          el('div', { className: 'item-card-top' }, [
            el('div', {}, [
              el('h3', { className: 'card-title', text: s.name }),
              el('p', { className: 'card-subtitle', text: `${s.domain} · ${s.practice_hours}h practiced` }),
            ]),
            el('span', { className: 'badge ' + s.band.cls, text: `${s.band.label} · ${s.current_level}%` }),
          ]),
          el('div', { className: 'progress-track' }, [
            el('div', { className: 'progress-fill', style: `width:${s.current_level}%;` }),
            el('div', { className: 'progress-target-marker', style: `left:${s.target_level}%;`, title: `Target ${s.target_level}%` }),
          ]),
          el('div', { className: 'form-hint', text: `Target marker: ${s.target_level}%` + (s.last_practiced_date ? ` · Last practiced ${s.last_practiced_date}` : '') }),
          el('div', { className: 'item-card-actions' }, [
            el('button', { type: 'button', className: 'btn btn-sm btn-primary', text: '+1h Practice', onClick: () => { D.addSkillPractice(s.id, 1); UI.toast('+1h logged for ' + s.name, 'success'); draw(); } }),
            el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openSkillModal(s, draw) }, [UI.icon('edit', 13), 'Edit']),
            el('button', { type: 'button', className: 'btn btn-sm btn-danger', onClick: () => UI.confirmDialog('Delete Skill', `Remove "${s.name}"?`, 'Delete', () => { D.deleteSkill(s.id); draw(); }) }, [UI.icon('trash', 13), 'Delete']),
          ]),
        ]));
      });
    }

    wrap.appendChild(el('div', { className: 'toolbar' }, [
      el('div', { className: 'card-subtitle', text: 'Track proficiency levels, target markers, and deliberate practice hours.' }),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: () => openSkillModal(null, draw) }, [UI.icon('plus', 15), 'Add Skill']),
    ]));
    wrap.appendChild(area);
    root.appendChild(wrap);
    draw();
  }

  window.PATPRS.Views.projects = renderProjects;
  window.PATPRS.Views.goals = renderGoals;
  window.PATPRS.Views.learning = renderLearning;
  window.PATPRS.Views.skills = renderSkills;
})();
