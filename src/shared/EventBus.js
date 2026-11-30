/**
 * OBSERVER pattern (behavioral).
 *
 * Application services publish domain events ("order.updated", "restaurant.status", ...)
 * and UI pages subscribe to them. Publishers never know which pages are listening,
 * so the application layer has no dependency on the presentation layer.
 */
(function (CMS) {
  'use strict';

  class EventBus {
    constructor() {
      this._handlers = new Map();
    }

    /** Registers a handler and returns a function that unsubscribes it. */
    subscribe(type, handler) {
      if (!this._handlers.has(type)) this._handlers.set(type, new Set());
      this._handlers.get(type).add(handler);
      return () => this._handlers.get(type).delete(handler);
    }

    publish(type, payload) {
      const handlers = this._handlers.get(type);
      if (!handlers) return;
      handlers.forEach((handler) => {
        try {
          handler(payload);
        } catch (err) {
          // One broken subscriber must not stop the others.
          console.error(`[EventBus] handler for "${type}" failed`, err);
        }
      });
    }
  }

  CMS.shared = CMS.shared || {};
  CMS.shared.EventBus = EventBus;
})(window.CMS = window.CMS || {});
