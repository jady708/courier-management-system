/**
 * DELIVERY context — application service.
 *
 * FACADE pattern (structural).
 * The pages call a handful of use cases (list orders, advance an order, confirm
 * payment, read history). Behind the facade: the repository, the Order
 * aggregate, the State objects, the payment strategies and the event bus.
 * Pages contain no business rules.
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;

  class DeliveryService {
    constructor({ orders, payments, events, clock = () => new Date() }) {
      this._orders = orders;
      this._payments = payments;
      this._events = events;
      this._clock = clock;
    }

    /** Active orders, oldest first, optionally filtered by order no / customer / phone. */
    activeOrders(query = '') {
      const q = query.trim().toLowerCase();
      return this._orders
        .findActive()
        .filter((o) =>
          !q ||
          o.orderNumber.toLowerCase().includes(q) ||
          o.customer.name.toLowerCase().includes(q) ||
          (o.customer.phone || '').includes(q))
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    order(id) {
      const order = this._orders.findById(id);
      if (!order) throw new DomainError('Order not found.');
      return order;
    }

    advance(orderId, courier) {
      const order = this.order(orderId);
      order.advance(courier);
      this._orders.save(order);
      this._events.publish('order.updated', order);
      return order;
    }

    settle(orderId, courier, paymentCode) {
      const order = this.order(orderId);
      order.settle(courier, this._payments.get(paymentCode), this._clock());
      this._orders.save(order);
      this._events.publish('order.closed', order);
      return order;
    }

    /** Closed orders, newest first. All filters are optional. */
    history({ from = null, to = null, courierId = '', paymentCode = '' } = {}) {
      return this._orders
        .findClosed()
        .filter((o) => {
          const closedAt = new Date(o.closedAt);
          if (from && closedAt < from) return false;
          if (to && closedAt > to) return false;
          if (courierId && !o.isAssignedTo(courierId)) return false;
          if (paymentCode && o.settlement.method !== paymentCode) return false;
          return true;
        })
        .sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt));
    }

    paymentMethods() {
      return this._payments.all();
    }

    paymentMethod(code) {
      return this._payments.find(code);
    }
  }

  CMS.delivery.DeliveryService = DeliveryService;
})(window.CMS = window.CMS || {});
