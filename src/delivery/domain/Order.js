/**
 * DELIVERY context — domain.
 *
 * Order is the aggregate root of the Delivery context. All business rules
 * about a delivery live here, not in the pages:
 *   - the first courier who acts on an order claims it,
 *   - only the assigned courier can move it forward or confirm payment,
 *   - payment can only be confirmed after delivery,
 *   - the allowed next step is decided by the current State object.
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;
  const OrderStates = CMS.delivery.OrderStates;

  class Order {
    constructor({ id, orderNumber, createdAt, customer, items, expectedPayment, state, courier = null, settlement = null, closedAt = null }) {
      this.id = id;
      this.orderNumber = orderNumber;
      this.createdAt = createdAt;
      this.customer = Object.freeze({ ...customer });
      this.items = Object.freeze(items.map((item) => Object.freeze({ ...item })));
      this.expectedPayment = expectedPayment;
      this.courier = courier;
      this.settlement = settlement;
      this.closedAt = closedAt;
      this._state = state;
    }

    get state() { return this._state; }
    get status() { return this._state.code; }
    get isActive() { return this._state.isActive; }

    get total() {
      const sum = this.items.reduce((acc, item) => acc + item.qty * item.price, 0);
      return Math.round(sum * 100) / 100;
    }

    isAssignedTo(courierId) {
      return !!this.courier && this.courier.id === courierId;
    }

    canBeActedOnBy(courierId) {
      return !this.courier || this.isAssignedTo(courierId);
    }

    /** Moves the order to its next state; the first courier to act claims it. */
    advance(courier) {
      this._assertCanAct(courier);
      const nextState = this._state.next();
      if (!this.courier) this.courier = { id: courier.id, name: courier.name };
      this._state = nextState;
    }

    /** Confirms how the customer paid and closes the order. */
    settle(courier, paymentMethod, now = new Date()) {
      this._assertCanAct(courier);
      if (!this._state.canTakePayment) {
        throw new DomainError('Payment can only be confirmed after the order is delivered.');
      }
      this.settlement = paymentMethod.settle(this);
      this.closedAt = now.toISOString();
      this._state = OrderStates.get('closed');
    }

    toSnapshot() {
      return {
        id: this.id,
        orderNumber: this.orderNumber,
        createdAt: this.createdAt,
        customer: { ...this.customer },
        items: this.items.map((item) => ({ ...item })),
        expectedPayment: this.expectedPayment,
        status: this.status,
        courier: this.courier,
        settlement: this.settlement,
        closedAt: this.closedAt,
      };
    }

    _assertCanAct(courier) {
      if (!courier) throw new DomainError('You must be signed in.');
      if (!this.canBeActedOnBy(courier.id)) {
        throw new DomainError(`This order is assigned to ${this.courier.name}.`);
      }
    }
  }

  CMS.delivery = CMS.delivery || {};
  CMS.delivery.Order = Order;
})(window.CMS = window.CMS || {});
