/**
 * RESTAURANT context — application service.
 *
 * Pulls open tickets from the restaurant, translates them, and stores the
 * ones we have not seen before. Orders already stored (including closed ones)
 * are never overwritten, so a courier's progress is never lost and a delivered
 * order never comes back.
 *
 * Publishes "restaurant.status" events so the UI can show the connection state.
 */
(function (CMS) {
  'use strict';

  const { retry } = CMS.shared.resilience;

  class OrderSyncService {
    constructor({ client, translator, orders, events }) {
      this._client = client;
      this._translator = translator;
      this._orders = orders;
      this._events = events;
      this._inFlight = null;
    }

    /** Runs one sync. Concurrent calls share the same in-flight sync. */
    sync() {
      if (!this._inFlight) {
        this._inFlight = this._run().finally(() => { this._inFlight = null; });
      }
      return this._inFlight;
    }

    async _run() {
      this._status('syncing');
      try {
        const tickets = await retry(() => this._client.fetchOpenTickets(), {
          attempts: 3,
          baseDelayMs: 300,
          onRetry: (attempt) => this._status('retrying', { attempt }),
        });
        const added = this._storeNew(tickets);
        this._status('online');
        if (added > 0) this._events.publish('orders.synced', { added });
        return { ok: true, added };
      } catch (error) {
        this._status('offline', { reason: error.message });
        return { ok: false, added: 0, error };
      }
    }

    _storeNew(tickets) {
      let added = 0;
      tickets.forEach((ticket) => {
        let order;
        try {
          order = this._translator.toOrder(ticket);
        } catch (err) {
          console.warn('[sync] skipped invalid ticket', ticket && ticket.ref, err.message);
          return;
        }
        if (!this._orders.has(order.id)) {
          this._orders.save(order);
          added++;
        }
      });
      return added;
    }

    _status(state, details = {}) {
      this._events.publish('restaurant.status', { state, ...details });
    }
  }

  CMS.restaurant = CMS.restaurant || {};
  CMS.restaurant.OrderSyncService = OrderSyncService;
})(window.CMS = window.CMS || {});
