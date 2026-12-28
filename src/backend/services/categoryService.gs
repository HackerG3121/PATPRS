/**
 * PATPRS 2.0 — Module 17: Custom Categories Service
 *
 * Manages user-defined taxonomy across activities, tasks, projects, goals,
 * learning items, skills, and knowledge notes.
 * Protects default structural categories from accidental deactivation.
 */

const CategoryService = {
  normalizeBool: function (val) {
    return Validator.toBoolean(val);
  },

  formatRecord: function (row) {
    return {
      id: String(row.id || ''),
      name: String(row.name || ''),
      slug: String(row.slug || ''),
      scope: String(row.scope || 'global'),
      color_hex: String(row.color_hex || '#10b981'),
      icon: String(row.icon || 'tag'),
      description: String(row.description || ''),
      is_default: this.normalizeBool(row.is_default),
      is_active: this.normalizeBool(row.is_active),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
    };
  },

  list: function (payload) {
    const filter = payload || {};
    const scopeFilter = filter.scope ? String(filter.scope).trim() : '';
    const includeInactive = filter.include_inactive !== false;

    const rows = Repository.listAll(Constants.TABLES.CATEGORIES);
    const formatted = [];
    for (let i = 0; i < rows.length; i++) {
      const item = this.formatRecord(rows[i]);
      if (!includeInactive && !item.is_active) {
        continue;
      }
      if (scopeFilter && scopeFilter !== 'all' && item.scope !== scopeFilter) {
        continue;
      }
      formatted.push(item);
    }

    // Sort active first, defaults first, then alphabetical by name
    formatted.sort(function (a, b) {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return {
      items: formatted,
      total: formatted.length,
      scopes: Constants.ENUMS.CATEGORY_SCOPES,
      icons: Constants.CATEGORY_ICONS,
    };
  },

  create: function (payload) {
    const name = Validator.requireString(payload.name, 'Category name', 60);
    const scope = Validator.requireEnum(
      payload.scope || 'global',
      Constants.ENUMS.CATEGORY_SCOPES,
      'scope'
    );
    const colorHex = Validator.validateHexColor(payload.color_hex || '#10b981', 'Category color');
    const icon = Validator.requireEnum(
      payload.icon || 'tag',
      Constants.CATEGORY_ICONS,
      'icon'
    );
    const description = Validator.optionalString(payload.description, 'Description', 300);

    const slug = Validator.slugify(name);
    if (!slug) {
      throw AppErrors.validation('Category name must contain letters or numbers.');
    }

    const existing = Repository.listAll(Constants.TABLES.CATEGORIES);
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i].scope) === scope && String(existing[i].slug) === slug) {
        throw AppErrors.conflict(
          'A category named "' + name + '" already exists in scope "' + scope + '".'
        );
      }
    }

    const now = Validator.nowIsoIst();
    const record = Repository.insert(Constants.TABLES.CATEGORIES, {
      name: name,
      slug: slug,
      scope: scope,
      color_hex: colorHex,
      icon: icon,
      description: description,
      is_default: false,
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    LoggerService.info('categoryService', 'create', 'Created category "' + name + '" (' + scope + ').');
    return this.formatRecord(record);
  },

  update: function (payload) {
    const id = Validator.requireString(payload.id, 'Category ID', 80);
    const existing = Repository.findById(Constants.TABLES.CATEGORIES, id);
    if (!existing) {
      throw AppErrors.notFound('Category not found.');
    }

    const name = Validator.requireString(
      payload.name !== undefined ? payload.name : existing.name,
      'Category name',
      60
    );
    const scope = Validator.requireEnum(
      payload.scope !== undefined ? payload.scope : existing.scope,
      Constants.ENUMS.CATEGORY_SCOPES,
      'scope'
    );
    const colorHex = Validator.validateHexColor(
      payload.color_hex !== undefined ? payload.color_hex : existing.color_hex,
      'Category color'
    );
    const icon = Validator.requireEnum(
      payload.icon !== undefined ? payload.icon : existing.icon,
      Constants.CATEGORY_ICONS,
      'icon'
    );
    const description = Validator.optionalString(
      payload.description !== undefined ? payload.description : existing.description,
      'Description',
      300
    );

    const slug = Validator.slugify(name);
    if (!slug) {
      throw AppErrors.validation('Category name must contain letters or numbers.');
    }

    // Check uniqueness excluding current record
    const all = Repository.listAll(Constants.TABLES.CATEGORIES);
    for (let i = 0; i < all.length; i++) {
      if (
        String(all[i].id) !== String(id) &&
        String(all[i].scope) === scope &&
        String(all[i].slug) === slug
      ) {
        throw AppErrors.conflict(
          'Another category named "' + name + '" already exists in scope "' + scope + '".'
        );
      }
    }

    const updated = Repository.updateById(Constants.TABLES.CATEGORIES, id, {
      name: name,
      slug: slug,
      scope: scope,
      color_hex: colorHex,
      icon: icon,
      description: description,
      updated_at: Validator.nowIsoIst(),
    });

    LoggerService.info('categoryService', 'update', 'Updated category "' + name + '".', { id: id });
    return this.formatRecord(updated);
  },

  /**
   * Soft-archives or restores a category.
   * Default core categories cannot be deactivated so dropdowns always stay valid.
   */
  toggleActive: function (payload) {
    const id = Validator.requireString(payload.id, 'Category ID', 80);
    const existing = Repository.findById(Constants.TABLES.CATEGORIES, id);
    if (!existing) {
      throw AppErrors.notFound('Category not found.');
    }

    const isDefault = this.normalizeBool(existing.is_default);
    const desiredActive = payload.is_active !== undefined
      ? Validator.toBoolean(payload.is_active)
      : !this.normalizeBool(existing.is_active);

    if (isDefault && !desiredActive) {
      throw AppErrors.forbidden(
        'Default core categories cannot be archived. You can edit their color or description instead.'
      );
    }

    const updated = Repository.updateById(Constants.TABLES.CATEGORIES, id, {
      is_active: desiredActive,
      updated_at: Validator.nowIsoIst(),
    });

    LoggerService.info(
      'categoryService',
      'toggleActive',
      (desiredActive ? 'Restored' : 'Archived') + ' category "' + existing.name + '".',
      { id: id }
    );
    return this.formatRecord(updated);
  },
};
