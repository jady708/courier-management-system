/* Tests for the Restaurant integration context and resilience helpers. */
(function (CMS) {
  'use strict';

  const { RestaurantTranslator, OrderSyncService, SimulatedRestaurantApi } = CMS.restaurant;
  const { OrderRepository } = CMS.delivery;
  const { InMemoryStore } = CMS.shared.storage;
  const { EventBus, resilience } = CMS.shared;

  const ticket = {
    ref: '777', placed_at: '2026-11-30T08:00:00Z', payment_type: 'PREPAID_ONLINE',
    client: { full_name: 'Ada', tel: '5', addr: 'Road 1' },
    lines: [{ product: 'Soup', quantity: 1, unit_price: 4 }],
  };

  /** A fake restaurant that fails a given number of times, then answers. */
  const fakeClient = (failuresBeforeSuccess, tickets = [ticket]) => {
    let calls = 0;
    return {
      get calls() { return calls; },
      async fetchOpenTickets() {
        calls++;
        if (calls <= failuresBeforeSuccess) throw new Error('503');
        return tickets;
      },
    };
  };

  const makeSync = (client) => {
    const orders = new OrderRepository(new InMemoryStore());
    const events = new EventBus();
    const statuses = [];
    events.subscribe('restaurant.status', (s) => statuses.push(s.state));
    return { sync: new OrderSyncService({ client, translator: RestaurantTranslator, orders, events }), orders, statuses };
  };

  test('Anti-corruption layer: restaurant ticket becomes a Delivery order', () => {
    const order = RestaurantTranslator.toOrder(ticket);
    assert.equal(order.id, 'r-777');
    assert.equal(order.customer.name, 'Ada');
    assert.equal(order.expectedPayment, 'online');
    assert.equal(order.status, 'new');
  });

  test('Anti-corruption layer: unknown payment type is rejected', () => {
    assert.throws(() => RestaurantTranslator.toOrder({ ...ticket, payment_type: 'BITCOIN' }), /Unsupported payment type/);
  });

  test('Retry: succeeds after two failures', async () => {
    let calls = 0;
    const result = await resilience.retry(async () => { calls++; if (calls < 3) throw new Error('x'); return 'ok'; }, { baseDelayMs: 1 });
    assert.equal(result, 'ok');
    assert.equal(calls, 3);
  });

  test('Retry: gives up after the last attempt', async () => {
    await assert.rejects(resilience.retry(async () => { throw new Error('always'); }, { attempts: 2, baseDelayMs: 1 }), /always/);
  });

  test('Sync: stores new tickets once (no duplicates on the next sync)', async () => {
    const { sync, orders } = makeSync(fakeClient(0));
    assert.equal((await sync.sync()).added, 1);
    assert.equal((await sync.sync()).added, 0);
    assert.equal(orders.findAll().length, 1);
  });

  test('Sync: never resurrects or overwrites an order the courier already progressed', async () => {
    const { sync, orders } = makeSync(fakeClient(0));
    await sync.sync();
    const order = orders.findById('r-777');
    order.advance({ id: 'c1', name: 'Mehmet' });
    orders.save(order);
    await sync.sync();
    assert.equal(orders.findById('r-777').status, 'ready');
  });

  test('Sync: reports offline (does not throw) when the restaurant keeps failing', async () => {
    const { sync, statuses } = makeSync(fakeClient(99));
    const result = await sync.sync();
    assert.equal(result.ok, false);
    assert.equal(statuses[statuses.length - 1], 'offline');
  });

  test('Simulated restaurant: "down" mode always fails, "ok" mode answers', async () => {
    await assert.rejects(new SimulatedRestaurantApi({ mode: 'down' }).fetchOpenTickets(), /503/);
    const tickets = await new SimulatedRestaurantApi({ mode: 'ok' }).fetchOpenTickets();
    assert.equal(tickets.length, 6);
  });
})(window.CMS);
