/**
 * ADAPTER pattern (structural) + SINGLETON pattern (creational).
 *
 * Every repository depends on the small "key-value store" interface
 * { read(key, fallback), write(key, value), remove(key) } instead of on the
 * browser's localStorage API directly (Dependency Inversion).
 *
 * - WebStorageAdapter adapts window.localStorage / sessionStorage (string-only,
 *   can throw in private mode) to that interface, handling JSON and errors.
 * - InMemoryStore implements the same interface; tests use it, and it is the
 *   fallback when browser storage is blocked.
 * - localStore() / sessionStore() are Singletons: the whole app shares one
 *   instance of each.
 */
(function (CMS) {
  'use strict';

  class InMemoryStore {
    constructor() {
      this._map = new Map();
    }
    read(key, fallback = null) {
      return this._map.has(key) ? JSON.parse(this._map.get(key)) : fallback;
    }
    write(key, value) {
      this._map.set(key, JSON.stringify(value));
    }
    remove(key) {
      this._map.delete(key);
    }
  }

  class WebStorageAdapter {
    constructor(webStorage) {
      this._storage = webStorage;
    }
    read(key, fallback = null) {
      try {
        const raw = this._storage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        console.warn(`[storage] could not read "${key}"`, err);
        return fallback;
      }
    }
    write(key, value) {
      try {
        this._storage.setItem(key, JSON.stringify(value));
      } catch (err) {
        console.warn(`[storage] could not write "${key}"`, err);
      }
    }
    remove(key) {
      try {
        this._storage.removeItem(key);
      } catch (err) {
        /* ignore */
      }
    }
  }

  function createStore(getWebStorage) {
    try {
      const webStorage = getWebStorage();
      webStorage.getItem('__probe__');
      return new WebStorageAdapter(webStorage);
    } catch (err) {
      console.warn('[storage] browser storage unavailable, using memory', err);
      return new InMemoryStore();
    }
  }

  let localInstance = null;
  let sessionInstance = null;

  CMS.shared = CMS.shared || {};
  CMS.shared.storage = {
    InMemoryStore,
    WebStorageAdapter,
    localStore() {
      if (!localInstance) localInstance = createStore(() => window.localStorage);
      return localInstance;
    },
    sessionStore() {
      if (!sessionInstance) sessionInstance = createStore(() => window.sessionStorage);
      return sessionInstance;
    },
  };
})(window.CMS = window.CMS || {});
