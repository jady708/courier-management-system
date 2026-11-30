/**
 * DELIVERY context — infrastructure.
 *
 * REPOSITORY pattern.
 * The rest of the app asks for Orders ("active orders", "order #o3") and never
 * sees how they are stored. Storage is any key-value store (see shared/storage.js),
 * so tests run against an in-memory store with no browser storage at all.
 */
(function (CMS) {
  'use strict';

  const ORDERS_KEY = 'cms.orders';
  const VERSION_KEY = 'cms.dataVersion';
  const DATA_VERSION = 'v3';
  /** Keys written by the v1 prototype, removed on upgrade. */
  const LEGACY_KEYS = ['cms_orders', 'cms_history', 'cms_session', 'cms_version'];

  class OrderRepository {
    constructor(store) {
      this._store = store;
      this._migrate();
    }

    findAll() {
      return this._readSnapshots().map(CMS.delivery.OrderFactory.fromSnapshot);
    }

    findById(id) {
      const snapshot = this._readSnapshots().find((s) => s.id === id);
      return snapshot ? CMS.delivery.OrderFactory.fromSnapshot(snapshot) : null;
    }

    findActive() {
      return this.findAll().filter((order) => order.isActive);
    }

    findClosed() {
      return this.findAll().filter((order) => !order.isActive);
    }

    /** True if the order was ever stored, including closed ones. */
    has(id) {
      return this._readSnapshots().some((s) => s.id === id);
    }

    save(order) {
      const snapshots = this._readSnapshots();
      const index = snapshots.findIndex((s) => s.id === order.id);
      if (index === -1) snapshots.push(order.toSnapshot());
      else snapshots[index] = order.toSnapshot();
      this._store.write(ORDERS_KEY, snapshots);
    }

    _readSnapshots() {
      return this._store.read(ORDERS_KEY, []);
    }

    _migrate() {
      if (this._store.read(VERSION_KEY, null) === DATA_VERSION) return;
      LEGACY_KEYS.forEach((key) => this._store.remove(key));
      this._store.remove(ORDERS_KEY);
      this._store.write(VERSION_KEY, DATA_VERSION);
    }
  }

  CMS.delivery.OrderRepository = OrderRepository;
  CMS.delivery.OrderRepository.STORAGE_KEY = ORDERS_KEY;
})(window.CMS = window.CMS || {});
