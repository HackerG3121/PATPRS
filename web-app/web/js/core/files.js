/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
/**
 * PATPRS v3.15 — Local Attachment Storage (IndexedDB, per-user isolated, max 5 MB per file)
 *
 * Stores ONLY lightweight metadata JSON inside `activities.attachments_json` and
 * `projects.attachments_json` so localStorage stays tiny and Google Drive JSON sync
 * stays fast. Binary file blobs live strictly in IndexedDB keyed by `<ownerSub>:<fileId>`.
 */
window.PATPRS = window.PATPRS || {};

window.PATPRS.Files = (function () {
  const S = window.PATPRS.Security;
  const UI_REF = () => window.PATPRS.UI;

  const DB_NAME = 'patprs_files_v1';
  const DB_VERSION = 1;
  const STORE_NAME = 'blobs';
  const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file
  const MAX_TEXT_PREVIEW_BYTES = 512 * 1024; // 512 KB inline text preview cap

  const ALLOWED_EXTS = [
    'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif',
    'txt', 'md', 'csv',
    'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    'zip',
  ];

  const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
  const TEXT_EXTS = ['txt', 'md', 'csv'];

  const BLOCKED_EXTS = [
    'html', 'htm', 'xhtml', 'svg', 'js', 'mjs', 'cjs',
    'php', 'py', 'rb', 'pl', 'exe', 'dll', 'bat', 'cmd',
    'sh', 'ps1', 'vbs', 'msi', 'apk', 'jar', 'scr', 'com',
  ];

  const ACCEPT_ATTR = ALLOWED_EXTS.map((e) => '.' + e).join(',');

  const EXT_MIME = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    txt: 'text/plain',
    md: 'text/markdown',
    csv: 'text/csv',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip',
  };

  let dbPromise = null;

  function activeOwnerKey() {
    const sub = window.PATPRS.DB && window.PATPRS.DB.getActiveSub ? window.PATPRS.DB.getActiveSub() : '';
    return S.safeStorageKeyPart(sub || 'anon');
  }

  function blobKey(ownerSub, fileId) {
    return S.safeStorageKeyPart(ownerSub || 'anon') + ':' + String(fileId || '');
  }

  function sanitizeFilename(raw) {
    let name = String(raw || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim();
    name = name.replace(/^\.+/, '');
    if (!name) name = 'file';
    if (name.length > 120) {
      const dot = name.lastIndexOf('.');
      if (dot > 0 && dot > name.length - 10) {
        const ext = name.slice(dot);
        name = name.slice(0, 120 - ext.length) + ext;
      } else {
        name = name.slice(0, 120);
      }
    }
    return name;
  }

  function fileExt(name) {
    const clean = String(name || '').trim().toLowerCase();
    const dot = clean.lastIndexOf('.');
    return dot > 0 && dot < clean.length - 1 ? clean.slice(dot + 1) : '';
  }

  function formatSize(bytes) {
    const n = Math.max(0, Number(bytes) || 0);
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10 * 1024 ? 1 : 0) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function kindLabel(meta) {
    const ext = fileExt(meta && meta.name);
    if (ext === 'pdf') return 'PDF';
    if (IMAGE_EXTS.includes(ext)) return 'IMG';
    if (ext === 'zip') return 'ZIP';
    if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'XLS';
    if (ext === 'ppt' || ext === 'pptx') return 'PPT';
    if (TEXT_EXTS.includes(ext)) return 'TXT';
    return 'DOC';
  }

  function kindBadgeClass(meta) {
    const k = kindLabel(meta);
    if (k === 'PDF') return 'badge-danger';
    if (k === 'IMG') return 'badge-green';
    if (k === 'XLS') return 'badge-cyan';
    if (k === 'PPT') return 'badge-warn';
    if (k === 'ZIP') return 'badge-blue';
    return '';
  }

  function isImage(meta) {
    const ext = fileExt(meta && meta.name);
    const mime = String((meta && meta.mime) || '').toLowerCase();
    return IMAGE_EXTS.includes(ext) || /^image\/(png|jpeg|webp|gif)$/.test(mime);
  }

  function isTextPreviewable(meta) {
    const ext = fileExt(meta && meta.name);
    return TEXT_EXTS.includes(ext) && Number((meta && meta.size) || 0) <= MAX_TEXT_PREVIEW_BYTES;
  }

  function validateFile(file) {
    if (!file || typeof file !== 'object') {
      return { ok: false, error: 'Invalid file selected.' };
    }
    const name = sanitizeFilename(file.name);
    const ext = fileExt(name);
    const size = Number(file.size) || 0;

    if (!ext || BLOCKED_EXTS.includes(ext)) {
      return { ok: false, error: `"${name}" is blocked for security reasons.` };
    }
    if (!ALLOWED_EXTS.includes(ext)) {
      return {
        ok: false,
        error: `"${name}" is not a supported type. Use PDF, image (PNG/JPG/WebP/GIF), doc, spreadsheet, slides, TXT/MD/CSV, or ZIP.`,
      };
    }
    if (size <= 0) {
      return { ok: false, error: `"${name}" is empty.` };
    }
    if (size > MAX_FILE_BYTES) {
      return { ok: false, error: `"${name}" is ${formatSize(size)} — max allowed is 5 MB per file.` };
    }
    const mime = EXT_MIME[ext] || (typeof file.type === 'string' && file.type ? file.type : 'application/octet-stream');
    return { ok: true, name, ext, size, mime };
  }

  function parseMeta(jsonOrArr) {
    let arr = [];
    if (Array.isArray(jsonOrArr)) {
      arr = jsonOrArr;
    } else if (typeof jsonOrArr === 'string' && jsonOrArr.trim()) {
      try {
        const parsed = JSON.parse(jsonOrArr);
        if (Array.isArray(parsed)) arr = parsed;
      } catch (_) {
        arr = [];
      }
    }
    return arr
      .filter((x) => x && typeof x === 'object' && x.id && x.name)
      .map((x) => ({
        id: String(x.id).slice(0, 80),
        name: sanitizeFilename(x.name),
        mime: String(x.mime || EXT_MIME[fileExt(x.name)] || 'application/octet-stream').slice(0, 120),
        size: Math.max(0, Math.min(MAX_FILE_BYTES, Math.round(Number(x.size) || 0))),
        created_at: String(x.created_at || ''),
      }));
  }

  function normalizeMetaJson(jsonOrArr) {
    return JSON.stringify(parseMeta(jsonOrArr));
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('Local file storage (IndexedDB) is not available in this browser.'));
    }
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('Could not open local file storage.'));
      };
    });
    return dbPromise;
  }

  async function saveBlob(file) {
    const check = validateFile(file);
    if (!check.ok) throw new Error(check.error);
    const db = await openDb();
    const id = S.makeId('fil');
    const owner = activeOwnerKey();
    const record = {
      blob: file,
      name: check.name,
      mime: check.mime,
      size: check.size,
      created_at: S.nowIstIso(),
      owner_sub: owner,
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, blobKey(owner, id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save attachment locally.'));
    });
    return {
      id,
      name: check.name,
      mime: check.mime,
      size: check.size,
      created_at: record.created_at,
    };
  }

  async function getBlob(fileId) {
    if (!fileId) return null;
    const db = await openDb();
    const owner = activeOwnerKey();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(blobKey(owner, fileId));
      req.onsuccess = () => {
        const rec = req.result;
        resolve(rec && rec.blob ? rec.blob : null);
      };
      req.onerror = () => reject(req.error || new Error('Failed to read attachment.'));
    });
  }

  async function deleteBlob(fileId) {
    if (!fileId) return;
    try {
      const db = await openDb();
      const owner = activeOwnerKey();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(blobKey(owner, fileId));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
  }

  async function deleteAllForUser(sub) {
    if (!sub || typeof indexedDB === 'undefined') return;
    try {
      const db = await openDb();
      const prefix = S.safeStorageKeyPart(sub) + ':';
      const range = IDBKeyRange.bound(prefix, prefix + '\uffff');
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openKeyCursor(range);
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            store.delete(cursor.key);
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = String(reader.result || '');
        const idx = str.indexOf(',');
        resolve(idx >= 0 ? str.slice(idx + 1) : str);
      };
      reader.onerror = () => reject(reader.error || new Error('Failed to read file bytes.'));
      reader.readAsDataURL(blob);
    });
  }

  async function downloadOrOpenBlob(meta, blob) {
    const UI = UI_REF();
    if (window.PATPRS_NATIVE && typeof window.PATPRS_NATIVE.openBinaryFile === 'function') {
      const b64 = await blobToBase64(blob);
      window.PATPRS_NATIVE.openBinaryFile(meta.name, meta.mime || 'application/octet-stream', b64);
      if (UI) UI.toast('Opening ' + meta.name + '...', 'info');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = meta.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function previewOrDownload(meta) {
    const UI = UI_REF();
    const el = UI.el;
    let blob = null;
    try {
      blob = await getBlob(meta.id);
    } catch (err) {
      UI.toast(err.message || 'Could not load file.', 'error');
      return;
    }
    if (!blob) {
      UI.toast('This file is stored on the device where it was uploaded.', 'warn');
      return;
    }

    if (isImage(meta)) {
      const url = URL.createObjectURL(blob);
      let modal = null;
      const img = el('img', {
        src: url,
        alt: meta.name,
        className: 'attachment-preview-img',
      });
      modal = UI.openModal({
        title: meta.name,
        wide: true,
        onClose: () => URL.revokeObjectURL(url),
        body: el('div', { className: 'stack', style: 'align-items:center;' }, [
          img,
          el('div', { className: 'form-hint', text: `${kindLabel(meta)} · ${formatSize(meta.size)} · Stored locally on this device` }),
        ]),
        footer: [
          el('button', { type: 'button', className: 'btn', text: 'Close', onClick: () => modal.close() }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            onClick: () => { downloadOrOpenBlob(meta, blob).catch((e) => UI.toast(e.message, 'error')); },
          }, [UI.icon('download', 14), window.PATPRS_NATIVE && window.PATPRS_NATIVE.openBinaryFile ? 'Open / Save' : 'Download']),
        ],
      });
      return;
    }

    if (isTextPreviewable(meta)) {
      let text = '';
      try { text = await blob.text(); } catch (_) { text = ''; }
      let modal = null;
      modal = UI.openModal({
        title: meta.name,
        wide: true,
        body: el('div', { className: 'stack', style: 'gap:8px;' }, [
          el('div', { className: 'form-hint', text: `${kindLabel(meta)} · ${formatSize(meta.size)} · Stored locally on this device` }),
          el('pre', { className: 'attachment-preview-text', text }),
        ]),
        footer: [
          el('button', { type: 'button', className: 'btn', text: 'Close', onClick: () => modal.close() }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            onClick: () => { downloadOrOpenBlob(meta, blob).catch((e) => UI.toast(e.message, 'error')); },
          }, [UI.icon('download', 14), window.PATPRS_NATIVE && window.PATPRS_NATIVE.openBinaryFile ? 'Open / Save' : 'Download']),
        ],
      });
      return;
    }

    try {
      await downloadOrOpenBlob(meta, blob);
    } catch (err) {
      UI.toast(err.message || 'Could not open file.', 'error');
    }
  }

  function renderAttachmentChips(jsonOrArr) {
    const UI = UI_REF();
    const el = UI.el;
    const list = parseMeta(jsonOrArr);
    if (!list.length) return null;
    return el('div', { className: 'attachment-chips' }, list.map((meta) =>
      el('button', {
        type: 'button',
        className: 'attachment-chip',
        title: `${meta.name} (${formatSize(meta.size)}) — click to view/download`,
        onClick: (e) => {
          e.stopPropagation();
          previewOrDownload(meta);
        },
      }, [
        el('span', { className: 'badge ' + kindBadgeClass(meta), text: kindLabel(meta) }),
        el('span', { className: 'attachment-chip-name', text: meta.name }),
        el('span', { className: 'attachment-chip-size', text: formatSize(meta.size) }),
      ])
    ));
  }

  function createUploaderWidget(initialJsonOrArr) {
    const UI = UI_REF();
    const el = UI.el;
    const items = parseMeta(initialJsonOrArr);
    const pendingIds = new Set();
    const removedIds = new Set();
    let committed = false;

    const input = el('input', {
      type: 'file',
      multiple: true,
      accept: ACCEPT_ATTR,
      className: 'attachment-file-input',
    });

    const pickBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm',
      onClick: () => input.click(),
    }, [UI.icon('upload', 14), 'Add PDF / Image / File']);

    const statusHint = el('span', {
      className: 'form-hint',
      text: 'PDF, image, or doc · max 5 MB per file (saved locally on this device).',
    });

    const listEl = el('div', { className: 'attachment-list' });

    function draw() {
      UI.clear(listEl);
      if (!items.length) return;
      items.forEach((meta, idx) => {
        listEl.appendChild(el('div', { className: 'attachment-row' }, [
          el('button', {
            type: 'button',
            className: 'attachment-row-main',
            title: 'Preview or download',
            onClick: () => previewOrDownload(meta),
          }, [
            el('span', { className: 'badge ' + kindBadgeClass(meta), text: kindLabel(meta) }),
            el('span', { className: 'attachment-row-name', text: meta.name }),
            el('span', { className: 'attachment-row-size', text: formatSize(meta.size) }),
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            'aria-label': 'Remove ' + meta.name,
            title: 'Remove file',
            onClick: () => {
              const removed = items.splice(idx, 1)[0];
              if (removed && removed.id) {
                if (pendingIds.has(removed.id)) {
                  pendingIds.delete(removed.id);
                  deleteBlob(removed.id);
                } else {
                  removedIds.add(removed.id);
                }
              }
              draw();
            },
          }, UI.icon('x', 14)),
        ]));
      });
    }

    input.addEventListener('change', async () => {
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      pickBtn.disabled = true;
      let added = 0;
      for (const file of files) {
        try {
          const meta = await saveBlob(file);
          items.push(meta);
          pendingIds.add(meta.id);
          added++;
        } catch (err) {
          UI.toast(err.message || 'Could not attach file.', 'error');
        }
      }
      pickBtn.disabled = false;
      if (added > 0) {
        UI.toast(added === 1 ? 'File attached (max 5 MB).' : `${added} files attached.`, 'success');
        draw();
      }
    });

    const node = el('div', { className: 'attachment-uploader' }, [
      el('div', { className: 'attachment-uploader-bar' }, [pickBtn, statusHint, input]),
      listEl,
    ]);

    draw();

    return {
      node,
      getAttachmentsJson: () => JSON.stringify(items),
      commitPending: () => {
        committed = true;
        pendingIds.clear();
        removedIds.forEach((id) => { deleteBlob(id); });
        removedIds.clear();
      },
      cleanupUnsaved: () => {
        if (committed) return;
        pendingIds.forEach((id) => { deleteBlob(id); });
        pendingIds.clear();
        removedIds.clear();
      },
    };
  }

  return {
    MAX_FILE_BYTES,
    ALLOWED_EXTS,
    BLOCKED_EXTS,
    ACCEPT_ATTR,
    formatSize,
    kindLabel,
    isImage,
    validateFile,
    parseMeta,
    normalizeMetaJson,
    saveBlob,
    getBlob,
    deleteBlob,
    deleteAllForUser,
    previewOrDownload,
    renderAttachmentChips,
    createUploaderWidget,
  };
})();
