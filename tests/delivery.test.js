/* Unit tests for the Delivery context (domain + application service). */
(function (CMS) {
  'use strict';

  const { OrderFactory, OrderRepository, DeliveryService, payments } = CMS.delivery;
  const { InMemoryStore } = CMS.shared.storage;
  const { EventBus } = CMS.shared;

  const mehmet = { id: 'c1', name: 'Mehmet' };
  const ayse = { id: 'c2', name: 'Ayşe' };

  const newOrder = (overrides = {}) => OrderFactory.create({
    id: 'o1',
    orderNumber: '#1',
    createdAt: '2026-11-30T08:00:00.000Z',
    customer: { name: 'John', phone: '1', address: 'Street 1' },
    items: [{ name: 'Pizza', qty: 2, price: 10 }, { name: 'Cola', qty: 1, price: 2.5 }],
    expectedPayment: 'cash',
    ...overrides,
  });

  function makeService() {
    const events = new EventBus();
    const orders = new OrderRepository(new InMemoryStore());
    const service = new DeliveryService({ orders, payments: payments.createDefaultRegistry(), events, clock: () => new Date('2026-11-30T10:00:00Z') });
    return { service, orders, events };
  }

  test('Factory: new orders start Awaiting and compute their total', () => {
    const order = newOrder();
    assert.equal(order.status, 'new');
    assert.equal(order.total, 22.5);
  });

  test('Factory: rejects an order without items', () => {
    assert.throws(() => newOrder({ items: [] }), /no items/);
  });

  test('State: Awaiting -> Ready -> On the Way -> Delivered', () => {
    const order = newOrder();
    ['ready', 'otw', 'delivered'].forEach((expected) => {
      order.advance(mehmet);
      assert.equal(order.status, expected);
    });
  });

  test('State: a delivered order cannot be advanced, only settled', () => {
    const order = newOrder();
    order.advance(mehmet); order.advance(mehmet); order.advance(mehmet);
    assert.throws(() => order.advance(mehmet), /cannot move forward/);
  });

  test('Claim: first courier to act is assigned; others are blocked', () => {
    const order = newOrder();
    order.advance(mehmet);
    assert.equal(order.courier.name, 'Mehmet');
    assert.throws(() => order.advance(ayse), /assigned to Mehmet/);
  });

  test('Payment: cannot be confirmed before delivery', () => {
    const order = newOrder();
    assert.throws(() => order.settle(mehmet, payments.createDefaultRegistry().get('cash')), /after the order is delivered/);
  });

  test('Strategy: cash collects the total, online collects nothing', () => {
    const registry = payments.createDefaultRegistry();
    const order = newOrder();
    assert.equal(registry.get('cash').settle(order).collectedAtDoor, 22.5);
    assert.equal(registry.get('card').settle(order).collectedAtDoor, 22.5);
    assert.equal(registry.get('online').settle(order).collectedAtDoor, 0);
  });

  test('Repository: an order survives a save/load round-trip with its state', () => {
    const orders = new OrderRepository(new InMemoryStore());
    const order = newOrder();
    order.advance(mehmet);
    orders.save(order);
    const loaded = orders.findById('o1');
    assert.equal(loaded.status, 'ready');
    assert.ok(loaded.isAssignedTo('c1'));
  });

  test('Service: full flow closes the order and moves it to history', () => {
    const { service, orders } = makeService();
    orders.save(newOrder());
    service.advance('o1', mehmet); service.advance('o1', mehmet); service.advance('o1', mehmet);
    service.settle('o1', mehmet, 'online');
    assert.equal(service.activeOrders().length, 0);
    const history = service.history();
    assert.equal(history.length, 1);
    assert.equal(history[0].settlement.method, 'online');
  });

  test('Service: active orders are sorted oldest first and searchable', () => {
    const { service, orders } = makeService();
    orders.save(newOrder({ id: 'late', orderNumber: '#2', createdAt: '2026-11-30T09:00:00Z', customer: { name: 'Zed', address: 'x' } }));
    orders.save(newOrder({ id: 'early', orderNumber: '#3', createdAt: '2026-11-30T07:00:00Z' }));
    assert.equal(service.activeOrders().map((o) => o.id).join(','), 'early,late');
    assert.equal(service.activeOrders('zed').length, 1);
  });

  test('Observer: advancing an order publishes "order.updated"', () => {
    const { service, orders, events } = makeService();
    orders.save(newOrder());
    let received = null;
    events.subscribe('order.updated', (order) => { received = order; });
    service.advance('o1', mehmet);
    assert.equal(received && received.status, 'ready');
  });

  test('Auth: wrong password is rejected, right one signs in', () => {
    const auth = new CMS.identity.AuthService(new CMS.identity.CourierRepository(), new InMemoryStore());
    assert.equal(auth.login('mehmet', 'nope'), null);
    assert.equal(auth.login(' Mehmet ', '1234').name, 'Mehmet');
    assert.equal(auth.currentCourier().id, 'c1');
    assert.equal(auth.currentCourier().password, undefined);
  });
})(window.CMS);
