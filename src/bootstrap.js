/**
 * Composition root.
 *
 * The ONLY place where concrete classes are chosen and wired together
 * (manual dependency injection). Every other module receives its
 * dependencies through its constructor, which is what lets the tests swap in
 * an in-memory store or a fake restaurant.
 */
(function (CMS) {
  'use strict';

  const { storage, EventBus } = CMS.shared;
  const { identity, delivery, restaurant } = CMS;

  const localStore = storage.localStore();
  const tabStore = storage.sessionStore();

  // Demo switch: ?restaurant=down (or ok / flaky / hang / normal) is remembered for this tab.
  const requestedMode = new URLSearchParams(window.location.search).get('restaurant');
  if (requestedMode) tabStore.write('cms.restaurantMode', requestedMode);
  const restaurantMode = tabStore.read('cms.restaurantMode', 'normal');

  const events = new EventBus();
  const couriers = new identity.CourierRepository();
  const auth = new identity.AuthService(couriers, localStore);
  const payments = delivery.payments.createDefaultRegistry();
  const orders = new delivery.OrderRepository(localStore);
  const deliveryService = new delivery.DeliveryService({ orders, payments, events });

  const restaurantApi = new restaurant.SimulatedRestaurantApi({ mode: restaurantMode });
  const sync = new restaurant.OrderSyncService({
    client: restaurantApi,
    translator: restaurant.RestaurantTranslator,
    orders,
    events,
  });

  // Another tab (another courier) changed the orders: tell this tab's subscribers.
  window.addEventListener('storage', (e) => {
    if (e.key === delivery.OrderRepository.STORAGE_KEY) events.publish('orders.changed', { source: 'other-tab' });
  });

  CMS.app = Object.freeze({
    auth,
    couriers,
    delivery: deliveryService,
    sync,
    events,
    restaurantMode: restaurantApi.mode,
  });
})(window.CMS = window.CMS || {});
