/**
 * PATPRS 2.0 — Module 18: Global Search Service
 *
 * Scans active records across all 8 core user modules and returns ranked,
 * clickable matches pointing straight to the matching view.
 */

const SearchService = {
  getModules: function () {
    return [
    {
      table: Constants.TABLES.ACTIVITIES,
      route: 'activities',
      label: 'Activities',
      titleField: 'title',
      subField: 'description',
      tagField: 'tags',
      metaFn: function (r) { return String(r.activity_type || '') + ' · ' + (r.duration_minutes || 0) + 'm'; },
    },
    {
      table: Constants.TABLES.TASKS,
      route: 'tasks',
      label: 'Tasks',
      titleField: 'title',
      subField: 'description',
      tagField: 'tags',
      metaFn: function (r) { return String(r.status || '') + ' · ' + String(r.priority || ''); },
    },
    {
      table: Constants.TABLES.PROJECTS,
      route: 'projects',
      label: 'Projects',
      titleField: 'name',
      subField: 'summary',
      tagField: 'tech_stack',
      metaFn: function (r) { return String(r.status || '') + ' · ' + (r.progress_pct || 0) + '%'; },
    },
    {
      table: Constants.TABLES.GOALS,
      route: 'goals',
      label: 'Goals',
      titleField: 'title',
      subField: 'description',
      tagField: 'horizon',
      metaFn: function (r) { return String(r.horizon || '') + ' · ' + (r.current_value || 0) + '/' + (r.target_value || 0); },
    },
    {
      table: Constants.TABLES.LEARNING_ITEMS,
      route: 'learning',
      label: 'Learning',
      titleField: 'title',
      subField: 'notes',
      tagField: 'provider',
      metaFn: function (r) { return String(r.resource_type || '') + ' · ' + (r.progress_pct || 0) + '%'; },
    },
    {
      table: Constants.TABLES.SKILLS,
      route: 'skills',
      label: 'Skills',
      titleField: 'name',
      subField: 'notes',
      tagField: 'proficiency_band',
      metaFn: function (r) { return 'Level ' + (r.current_level || 0) + '/' + (r.target_level || 0); },
    },
    {
      table: Constants.TABLES.KNOWLEDGE_NOTES,
      route: 'knowledge',
      label: 'Knowledge Base',
      titleField: 'title',
      subField: 'content_md',
      tagField: 'tags',
      metaFn: function (r) { return String(r.note_type || 'note'); },
    },
    {
      table: Constants.TABLES.ACHIEVEMENTS,
      route: 'achievements',
      label: 'Achievements',
      titleField: 'title',
      subField: 'description',
      tagField: 'achievement_type',
      metaFn: function (r) { return String(r.achieved_at || ''); },
    },
    ];
  },

  search: function (payload) {
    const query = String((payload || {}).query || '').trim().toLowerCase();
    const limit = Math.min(Math.max(10, Number((payload || {}).limit) || 40), 100);
    if (!query) {
      return { query: '', total: 0, results: [], counts_by_module: {} };
    }

    const modules = this.getModules();
    const results = [];
    const counts = {};

    for (let m = 0; m < modules.length; m++) {
      const def = modules[m];
      const rows = Repository.listAll(def.table);
      let modCount = 0;

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (Validator.toBoolean(r.is_archived)) continue;

        const title = String(r[def.titleField] || '');
        const sub = String(r[def.subField] || '');
        const tags = String(r[def.tagField] || '');
        const tLow = title.toLowerCase();
        const sLow = sub.toLowerCase();
        const gLow = tags.toLowerCase();

        let score = 0;
        if (tLow === query) score = 100;
        else if (tLow.indexOf(query) === 0) score = 80;
        else if (tLow.indexOf(query) !== -1) score = 60;
        else if (gLow.indexOf(query) !== -1) score = 40;
        else if (sLow.indexOf(query) !== -1) score = 20;

        if (score > 0) {
          modCount++;
          results.push({
            id: String(r.id || ''),
            module: def.label,
            route: def.route,
            title: title,
            snippet: sub.replace(/[#`*_]/g, '').trim().slice(0, 120),
            meta: def.metaFn(r),
            score: score,
          });
        }
      }
      if (modCount > 0) counts[def.label] = modCount;
    }

    results.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.title.localeCompare(b.title);
    });

    return {
      query: query,
      total: results.length,
      results: results.slice(0, limit),
      counts_by_module: counts,
    };
  },
};
