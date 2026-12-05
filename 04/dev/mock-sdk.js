/**
 * DEV-ONLY stand-in for the real Sandbox SDK (sdk/v1/sdk.js in the
 * platform repo, served at /_sandbox/v1/sdk.js once this POC is
 * deployed). Served exclusively by vite.config.js's dev middleware
 * during `npm run dev` — never built into dist/, never uploaded.
 *
 * Milestone 4.1 is deliberately "connect and discover" only: a fresh
 * Starter has no projectId and cannot reach the real data API yet (that
 * requires Milestone 4.2's deployment flow). This mock exists purely so
 * a business user can vibe-code and see their app work locally, with the
 * SAME `sandbox.data.getDoc`/`saveDoc` calls, before ever deploying —
 * matching tech-spec §13's getDoc/saveDoc contract exactly, backed by
 * this browser's own localStorage instead of the real project-scoped S3
 * documents.
 *
 * This is a local development convenience only, not a security boundary:
 * unlike the real SDK, it has no origin/postMessage validation to do,
 * because there is no cross-origin HUD/POC split in `vite dev` at all.
 */
(function () {
  'use strict';

  const STORAGE_PREFIX = 'sandbox-mock-data:';

  function storageKey(collection, documentId) {
    return `${STORAGE_PREFIX}${collection}/${documentId}`;
  }

  function generateDocumentId() {
    return crypto.randomUUID();
  }

  function nowIso() {
    return new Date().toISOString();
  }

  async function getDoc(collection, documentId) {
    const raw = localStorage.getItem(storageKey(collection, documentId));
    return raw ? JSON.parse(raw) : null;
  }

  async function saveDoc(collection, document) {
    const documentId = (document && document.documentId) || generateDocumentId();
    const key = storageKey(collection, documentId);
    const existingRaw = localStorage.getItem(key);
    const existing = existingRaw ? JSON.parse(existingRaw) : null;

    if (existing) {
      if (document.version == null) {
        const error = new Error('version_required');
        error.code = 'version_required';
        error.currentVersion = existing.version;
        throw error;
      }
      if (document.version !== existing.version) {
        const error = new Error('version_conflict');
        error.code = 'version_conflict';
        error.currentVersion = existing.version;
        throw error;
      }
    }

    const envelope = {
      documentId,
      data: document.data,
      version: existing ? existing.version + 1 : 1,
      createdBy: existing ? existing.createdBy : 'local-dev-user',
      createdDate: existing ? existing.createdDate : nowIso(),
      updatedDate: nowIso()
    };
    localStorage.setItem(key, JSON.stringify(envelope));
    return envelope;
  }

  window.sandbox = {
    data: { getDoc, saveDoc }
  };

  console.info(
    '[sandbox] dev mode: using a localStorage-backed mock of sandbox.data. ' +
      'Deploy this POC (see CLAUDE.md) to use the real Sandbox data service.'
  );
})();
