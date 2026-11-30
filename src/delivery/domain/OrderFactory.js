/**
 * DELIVERY context — domain.
 *
 * FACTORY pattern (creational).
 * The only two ways an Order is ever created:
 *   - create():       a brand-new order (validated, always starts as "Awaiting"),
 *   - fromSnapshot(): rebuilding a saved order (status code -> State object).
 * Callers never call `new Order(...)` or pick a State class themselves.
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;
  const { Order, OrderStates } = CMS.delivery;

  function requireText(value, field) {
    if (typeof value !== 'string' || !value.trim()) {
      throw new DomainError(`Order is missing "${field}".`);
    }
  }

  const OrderFactory = {
    create({ id, orderNumber, createdAt, customer, items, expectedPayment }) {
      requireText(id, 'id');
      requireText(orderNumber, 'orderNumber');
      requireText(customer && customer.name, 'customer.name');
      requireText(customer && customer.address, 'customer.address');
      requireText(expectedPayment, 'expectedPayment');
      if (Number.isNaN(Date.parse(createdAt))) throw new DomainError('Order has an invalid date.');
      if (!Array.isArray(items) || items.length === 0) throw new DomainError('Order has no items.');
      items.forEach((item) => {
        requireText(item.name, 'item.name');
        if (!(item.qty > 0) || !(item.price >= 0)) throw new DomainError(`Invalid quantity or price for "${item.name}".`);
      });

      return new Order({
        id,
        orderNumber,
        createdAt,
        customer,
        items,
        expectedPayment,
        state: OrderStates.initial(),
      });
    },

    fromSnapshot(snapshot) {
      return new Order({ ...snapshot, state: OrderStates.get(snapshot.status) });
    },
  };

  CMS.delivery.OrderFactory = OrderFactory;
})(window.CMS = window.CMS || {});
