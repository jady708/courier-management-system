# SOLID refactor: before and after

The "before" code is the first version of the app, kept in git as commit `v1`
(`git show d77ebf9:js/order-detail.js`). The "after" code is the current version.

## 1. Single Responsibility + Dependency Inversion: advancing an order

### Before (v1, `js/order-detail.js`)

```js
const STATUS_CONFIG = {
  new:       { label: 'Awaiting',   btnLabel: 'Mark as Ready',  btnClass: 'btn-secondary', next: 'ready'     },
  ready:     { label: 'Ready',      btnLabel: 'On the Way',     btnClass: 'btn-blue',      next: 'otw'       },
  otw:       { label: 'On the Way', btnLabel: 'Mark Delivered', btnClass: 'btn-orange',    next: 'delivered' },
  delivered: { label: 'Delivered',  btnLabel: null,             btnClass: null,            next: null        },
};

function advanceStatus(order) {
  const session = getSession();                 // reads localStorage
  const next = STATUS_CONFIG[order.status].next;
  if (!next) return;
  order.status = next;
  if (!order.courierId) {                       // business rule: first courier claims it
    order.courierId   = session.id;
    order.courierName = session.name;
  }
  updateOrder(order);                           // writes localStorage
  renderDetail(order);                          // redraws the page
}
```

One page function did four jobs: it held the **business rules** (transition table, claiming),
read the **session**, did **persistence** and **rendering**. The rule "only the assigned
courier may advance" was only enforced by hiding the button in `renderDetail()`, so any other
caller of `updateOrder()` could break it. The function depended directly on `localStorage`
(through global helper functions), so it could not be tested without a browser page.

### After

```js
// Domain (src/delivery/domain/Order.js): business rules only
advance(courier) {
  this._assertCanAct(courier);              // only the assigned courier
  const nextState = this._state.next();     // State object decides; throws if not allowed
  if (!this.courier) this.courier = { id: courier.id, name: courier.name };
  this._state = nextState;
}

// Application (src/delivery/DeliveryService.js): use case orchestration only
advance(orderId, courier) {
  const order = this.order(orderId);
  order.advance(courier);
  this._orders.save(order);                 // repository injected via the constructor
  this._events.publish('order.updated', order);
  return order;
}

// Presentation (ui/orderDetailPage.js): forwards the click, re-renders on the event
mainBtn.addEventListener('click', () => ui.attempt(() => delivery.advance(order.id, courier)));
events.subscribe('order.updated', render);
```

- **SRP:** the rule lives in `Order`, orchestration in `DeliveryService`, storage in
  `OrderRepository`, rendering in the page. Each has one reason to change.
- **DIP:** `DeliveryService` receives `orders`, `payments`, `events` and a `clock` in its
  constructor. The tests pass an `OrderRepository` over an `InMemoryStore` and a fixed clock;
  the browser gets `localStorage` through the `WebStorageAdapter`, chosen only in
  `src/bootstrap.js`.
- The "assigned to someone else" rule is now enforced by the domain and covered by the
  test *"Claim: first courier to act is assigned; others are blocked"*.

## 2. Open/Closed: payment methods

### Before (v1)
Adding a payment method meant editing four places: `paymentLabel()` in `js/data.js`,
the hard-coded `<option>`s in `history.html`, the hard-coded buttons in
`showPaymentModal()` in `js/order-detail.js`, and the CSS badge.

### After
Each method is a Strategy class in `src/delivery/domain/PaymentMethods.js`, registered once in
`createDefaultRegistry()`. The payment modal, the badges and the history filter are all built
from `delivery.paymentMethods()`. A new method (e.g. meal voucher) is one class and one line in
the registry, plus an optional CSS colour; no page code changes.
