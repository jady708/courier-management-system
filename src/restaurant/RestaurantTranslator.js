/**
 * RESTAURANT -> DELIVERY boundary.
 *
 * Anti-corruption layer (DDD): translates the restaurant's ticket format into
 * our Delivery model, so the restaurant's vocabulary (ref, client, lines,
 * PREPAID_ONLINE ...) never leaks into the Delivery domain. If the restaurant
 * changes its API, only this file changes.
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;

  const PAYMENT_CODES = {
    CASH: 'cash',
    CARD_ON_DELIVERY: 'card',
    PREPAID_ONLINE: 'online',
  };

  const RestaurantTranslator = {
    toOrder(ticket) {
      const expectedPayment = PAYMENT_CODES[ticket.payment_type];
      if (!expectedPayment) throw new DomainError(`Unsupported payment type "${ticket.payment_type}".`);

      return CMS.delivery.OrderFactory.create({
        id: `r-${ticket.ref}`,
        orderNumber: `#${ticket.ref}`,
        createdAt: ticket.placed_at,
        customer: {
          name: ticket.client && ticket.client.full_name,
          phone: ticket.client && ticket.client.tel,
          address: ticket.client && ticket.client.addr,
        },
        items: (ticket.lines || []).map((line) => ({
          name: line.product,
          qty: line.quantity,
          price: line.unit_price,
        })),
        expectedPayment,
      });
    },
  };

  CMS.restaurant = CMS.restaurant || {};
  CMS.restaurant.RestaurantTranslator = RestaurantTranslator;
})(window.CMS = window.CMS || {});
