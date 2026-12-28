/**
 * PATPRS 2.0 — Chunked CacheService Wrapper
 *
 * Google Apps Script CacheService caps each key at 100 KB.
 * This wrapper automatically splits larger JSON payloads across chunks
 * so table reads stay fast without silently throwing quota errors.
 */

const CacheStore = {
  getCache: function () {
    return CacheService.getUserCache();
  },

  key: function (name) {
    return Constants.CACHE_PREFIX + String(name || '');
  },

  getJson: function (name) {
    try {
      const cache = this.getCache();
      const baseKey = this.key(name);
      const metaRaw = cache.get(baseKey);
      if (!metaRaw) {
        return null;
      }
      // Single-entry payload
      if (metaRaw.indexOf('__CHUNKS__:') !== 0) {
        return JSON.parse(metaRaw);
      }
      const chunkCount = parseInt(metaRaw.replace('__CHUNKS__:', ''), 10);
      if (!chunkCount || chunkCount < 1) {
        return null;
      }
      const chunkKeys = [];
      for (let i = 0; i < chunkCount; i++) {
        chunkKeys.push(baseKey + '_c' + i);
      }
      const parts = cache.getAll(chunkKeys);
      let joined = '';
      for (let j = 0; j < chunkCount; j++) {
        const part = parts[baseKey + '_c' + j];
        if (typeof part !== 'string') {
          return null; // Partial eviction — treat as cache miss
        }
        joined += part;
      }
      return JSON.parse(joined);
    } catch (_err) {
      return null;
    }
  },

  putJson: function (name, value, ttlSeconds) {
    try {
      const cache = this.getCache();
      const baseKey = this.key(name);
      const ttl = ttlSeconds || Constants.CACHE_TTL_DEFAULT;
      const serialized = JSON.stringify(value);

      if (serialized.length <= Constants.CACHE_CHUNK_SIZE) {
        cache.put(baseKey, serialized, ttl);
        return true;
      }

      const chunkSize = Constants.CACHE_CHUNK_SIZE;
      const count = Math.ceil(serialized.length / chunkSize);
      if (count > 20) {
        return false; // Skip caching huge datasets (> ~1.8 MB)
      }
      const batch = {};
      for (let i = 0; i < count; i++) {
        batch[baseKey + '_c' + i] = serialized.slice(i * chunkSize, (i + 1) * chunkSize);
      }
      batch[baseKey] = '__CHUNKS__:' + count;
      cache.putAll(batch, ttl);
      return true;
    } catch (_err) {
      return false;
    }
  },

  remove: function (name) {
    try {
      const cache = this.getCache();
      const baseKey = this.key(name);
      const metaRaw = cache.get(baseKey);
      const keys = [baseKey];
      if (metaRaw && metaRaw.indexOf('__CHUNKS__:') === 0) {
        const count = parseInt(metaRaw.replace('__CHUNKS__:', ''), 10);
        for (let i = 0; i < count; i++) {
          keys.push(baseKey + '_c' + i);
        }
      }
      cache.removeAll(keys);
    } catch (_err) {
      // Cache removal is best-effort
    }
  },
};
