# Project report: Software Design and Architecture

Copy this file (and this whole `reports/` folder) into your own project repository at
`<your-repo>/reports/README.md`, and fill it out as your project progresses. Replace each
`--- answer here ---` placeholder with your actual answer: don't rename headings or remove
questions, since this file may be scraped/validated automatically.

For any question asking for a screenshot or diagram, save the image under `reports/figures/` and
reference it as:

```markdown
![description](figures/<image>.png)
```

## Overall project checklist

This checklist is *exhaustive*: nobody is expected to check every box. See the module-tagged
checklist on the [Projects page](../pages/projects.md) for the full list; this is a condensed
version for quick reference while filling out the report.

* [x] Repository scaffolded, SOLID refactor documented, patterns applied (M1-M4, Sprint A)
* [x] Architectural style chosen and justified (M5)
* [x] Domain model and service decomposition documented (M6, M7)
* [x] Resilience patterns applied to at least one call (M8)
* [x] Architecture Decision Records written (M9)
* [x] Quality attribute evaluated and a refactor made in response (M10)
* [ ] Report filled out and submitted (Sprint B)

## Group information

### Question 1: Group members

> List the group number and the student/member ID for each team member.

Group number: not known (no group number was published on the course page)

| Name | Student ID |
|---|---|
| Jad Younes | 240504553 |

### Question 2: Third-party frameworks

> Did you use any open-source frameworks or libraries not covered in the course? Which ones, and
> how did they help?
>
> _Recommended length: 0-200 words._

No frameworks or libraries. The application is plain HTML, CSS and JavaScript (ES2020 classes
and `async`/`await`) so that it runs by opening `index.html` in a browser, with nothing to
install on the demo computer. The only external resource is the **Inter** font from Google
Fonts, used for typography; if it cannot load, the page falls back to Segoe UI or Arial.

Things a framework would normally give us were written by hand on purpose, to practise the
course patterns: dependency injection is a hand-written composition root (`src/bootstrap.js`),
events use our own `EventBus` (Observer), and the unit tests use a small hand-written test runner
(`tests/runner.js`) instead of Jest or Mocha.

## Structure and design principles (Modules 1-2)

### Question 3: Package structure

> How is your codebase organized into packages/modules? What was the reasoning behind that
> structure?
>
> _Recommended length: 100-200 words._

The code is organised **by bounded context first, then by layer**:

- `src/identity/`: couriers and sign-in (`CourierRepository`, `AuthService`).
- `src/delivery/`: the core domain. `domain/` holds `Order`, `OrderStates`, `PaymentMethods` and
  `OrderFactory`; `OrderRepository.js` is infrastructure and `DeliveryService.js` the application
  service.
- `src/restaurant/`: integration with the restaurant (simulated API, resilience decorator,
  translator, sync service).
- `src/shared/`: a small shared kernel (event bus, storage adapter, resilience helpers, errors).
- `src/bootstrap.js`: the composition root, the only file that creates concrete objects.
- `ui/`: the presentation layer, one script per page, with no business rules.
- `tests/`, `docs/` (ADRs, domain model) and `reports/`.

Putting contexts at the top means everything about deliveries is in one folder and could be
moved into its own service later. Layers inside a context keep the dependency direction
visible: pages call application services, which use the domain, and infrastructure is injected.
Plain `<script>` files share one `CMS` namespace because ES modules do not load from
`file://`, and we wanted the app to open with a double-click.

### Question 4: SOLID in practice

> Describe one place where you deliberately applied a SOLID principle (or refactored toward one).
> Include a short before/after comparison.
>
> _Recommended length: 150-300 words._

**Single Responsibility and Dependency Inversion when advancing an order.** In the first version
(git commit `v1`, `js/order-detail.js`) one page function did everything:

```js
function advanceStatus(order) {
  const session = getSession();                       // read localStorage
  const next = STATUS_CONFIG[order.status].next;      // business rule
  order.status = next;
  if (!order.courierId) { order.courierId = session.id; order.courierName = session.name; } // claim rule
  updateOrder(order);                                 // write localStorage
  renderDetail(order);                                // draw page
}
```

It mixed business rules, session access, persistence and rendering, so it had four reasons to
change. The rule "only the assigned courier may continue" was only enforced by hiding a button,
and nothing could be tested without a browser page.

After the refactor, each job has its own home:

```js
// Order (domain): the rules
advance(courier) { this._assertCanAct(courier); const next = this._state.next();
                   if (!this.courier) this.courier = { id: courier.id, name: courier.name }; this._state = next; }
// DeliveryService (application): orchestration, dependencies injected in the constructor
advance(orderId, courier) { const o = this.order(orderId); o.advance(courier);
                            this._orders.save(o); this._events.publish('order.updated', o); return o; }
// ui/orderDetailPage.js (presentation): forward the click, re-render on the event
```

`DeliveryService` depends on an abstract repository and event bus passed in by
`bootstrap.js` (DIP). The tests give it an in-memory store and a fixed clock, and the claim rule
is now enforced and tested in the domain. A second example (Open/Closed, payment methods) is in
[docs/solid-refactor.md](../docs/solid-refactor.md).

## Design patterns (Modules 3-4)

### Question 5: Creational or structural patterns

> Which creational or structural patterns did you use, and what problem did each one solve in
> your system? If you considered one and decided against it, say why.
>
> _Recommended length: 150-300 words._

- **Factory** (`OrderFactory`): orders are created in two situations, as new orders from the
  restaurant and rebuilt from storage. `create()` validates the data and always starts the order
  as *Awaiting*. `fromSnapshot()` turns a saved status code back into the right State object.
  No caller uses `new Order(...)` or chooses a State class itself.
- **Singleton** (`storage.localStore()` / `sessionStore()`): every repository must share one
  storage adapter per storage area, so there is one consistent view and one place that detects
  blocked storage.
- **Adapter** (`WebStorageAdapter`): the browser's `localStorage` only stores strings and can
  throw. The adapter exposes a small `read/write/remove` interface with JSON handling and error
  handling. `InMemoryStore` implements the same interface for tests.
- **Decorator** (`ResilientRestaurantClient`): it adds timeout, retry and a circuit breaker
  around the restaurant client while keeping the same `fetchOpenTickets()` interface. The sync
  service does not know it is there.
- **Facade** (`DeliveryService`): pages call five use cases instead of coordinating the
  repository, the aggregate, the states, the strategies and the event bus.

**Rejected:**
- **Builder** for orders: orders have few fields and are built in one translator, so a
  factory function is enough.
- **Abstract Factory** for "real vs. simulated restaurant": there is only one product
  (the client), so injecting a different object in `bootstrap.js` is simpler.
- **Singleton for services**: we did not make `DeliveryService` a singleton. It would hide its
  dependencies and make tests share state; the composition root creates it once instead.

### Question 6: Behavioral patterns

> Which behavioral patterns did you use, and what problem did each one solve?
>
> _Recommended length: 150-300 words._

- **State** (`OrderStates.js`, [ADR-0002](../docs/adr/0002-state-pattern-for-order-lifecycle.md)):
  the delivery lifecycle (Awaiting → Ready → On the Way → Delivered → Closed) is the heart of
  the app. Each state is a class that knows its label, the label of the action that advances it,
  the next state, and whether payment can be confirmed. `Order.advance()` simply asks the current
  state for `next()`, and an illegal step throws a `DomainError`. This replaced a status string
  and a lookup table that were spread across two page scripts. The detail page now renders
  whatever the state reports.
- **Strategy** (`PaymentMethods.js`): the three ways of settling an order (cash, credit card at
  the door, already paid online) share one interface. Each one's `settle(order)` returns what
  was collected at the door (the total, or 0 for online). The payment dialog, payment badges and
  history filter are generated from the strategy registry, so a new method needs no UI changes.
- **Observer** (`EventBus`): services publish `order.updated`, `order.closed`, `orders.synced`
  and `restaurant.status`, and pages subscribe. The orders list and the connection chip update
  when a sync finishes, and the application layer never imports UI code. The browser's
  `storage` event is forwarded as `orders.changed`, so when one courier claims an order in one
  tab, another courier's tab updates.

## Architectural style (Module 5)

### Question 7: Architectural style

> Which architectural style did you choose (layered, event-driven, microservices, or another)?
> What quality attributes drove that choice, and what did you give up to get them?
>
> _Recommended length: 200-300 words._

We chose a **layered architecture inside a modular monolith**: one deployable browser application
split into bounded-context modules (Identity, Delivery, Restaurant integration), each with
domain, application and infrastructure layers, under a presentation layer. A light
**event-driven** element (the EventBus) connects application services to pages.

Drivers:
- **Deployability and demonstrability.** The app must run on any lab computer with no server or
  installs. One static bundle meets this; a backend or microservices would not.
- **Modifiability.** The lifecycle, payment methods and restaurant format are the most likely to
  change. Layers keep those rules in the domain, so a change does not ripple through the pages.
- **Testability.** Because infrastructure is injected, all business rules and resilience logic
  are tested with in-memory fakes (27 tests).
- **Availability** toward the external restaurant, added in v3 (cache-first plus circuit breaker).

What we gave up ([ADR-0001](../docs/adr/0001-single-client-side-modular-monolith.md)):
- **Multi-device consistency.** Data lives in one browser's storage, so couriers on different
  phones would not see each other's claims. Several couriers can only be simulated with tabs.
- **Atomic claiming.** Two tabs claiming the same order at the same instant both read-modify-write
  `localStorage`, and the last write wins. A server with versioned updates would fix this.
- **Independent scaling and deployment** of contexts, which microservices would give.
- **Real security.** Credentials are seeded in code.

We considered a pure event-driven design (everything as events), but for one team and a
four-step workflow, direct calls through a facade are easier to follow. Events are used only
where decoupling helps: updating the UI.

## Domain-driven design (Module 6)

### Question 8: Domain model

> Describe your domain model. Did you identify more than one bounded context? If yes, what is the
> boundary between them?
>
> _Recommended length: 150-300 words._

The core concept is the **Order** aggregate (one delivery job). It holds the customer, items,
the expected payment method, the assigned courier, a **State** and, once closed, a
**Settlement**. Its invariants: new orders start Awaiting; an order needs items, a customer
name and an address; the first courier to act claims it and only that courier can continue;
steps cannot be skipped; payment is confirmed only after Delivered, and that closes the order;
a closed order is never re-imported.

We identified **three bounded contexts** (diagram in [docs/domain-model.md](../docs/domain-model.md)):

1. **Delivery (core):** claiming, lifecycle and settlement.
2. **Restaurant (upstream, external):** owns orders before they reach us and speaks its own
   language. An order is a *ticket* with `ref`, `client.full_name`, `lines` and payment codes
   like `PREPAID_ONLINE`.
3. **Identity (generic):** courier accounts and the signed-in session.

**Boundaries.** Restaurant → Delivery goes through an **anti-corruption layer**:
`RestaurantTranslator` maps a ticket to a Delivery `Order` via `OrderFactory`, so no restaurant
field name exists inside `src/delivery/`. If the restaurant changes its format, only the
translator changes. Identity → Delivery passes only a `{ id, name }` courier value. Delivery
never sees usernames or passwords, and Identity knows nothing about orders. The same word means
different things across the boundary: for the restaurant an order is "done" when cooked, while
for Delivery it is done when paid. That difference is why we kept them as separate models.

## Microservices (Module 7)

### Question 9: Service decomposition

> Is your system one service or several? If several, how did you decide the boundaries? If one,
> explain why splitting it further would not have helped.
>
> _Recommended length: 150-300 words._

**One service:** a single browser application, plus the restaurant API, which is an external
system we only simulate.

Splitting Identity, Delivery and Restaurant integration into separate services would not have
helped at this size:
- **One team, one release cadence.** Independent deployment pays off when teams block each
  other. We are one person.
- **No different scaling needs.** Five couriers and a few dozen orders a day fit in a browser.
- **Network costs without benefits.** Each split adds calls that can fail. That would need the
  same timeout and circuit-breaker work we did for the restaurant at every boundary, plus
  hosting, which would break the zero-install demo.
- **Shared transaction.** Claiming and advancing an order happen inside the Delivery context
  only. Identity is needed just to know who the courier is, which suits an in-process call.

The code is still prepared for a split. Contexts are separate folders that talk through narrow
interfaces (`DeliveryService` facade, `{ id, name }` courier value, translator for the
restaurant), and everything is wired in one composition root. If couriers needed to share data
across phones, the first step would be to move the **Delivery context behind an HTTP API**, using
`DeliveryService` as the API surface and a database instead of `localStorage`. The restaurant
integration would move server-side with it, so the circuit breaker protects all couriers at once.

### Question 10: API design

> How do your services (or your service and its clients) communicate? Describe the API contract
> for at least one endpoint.
>
> _Recommended length: 100-200 words._

The app talks to the restaurant's order API (simulated in `SimulatedRestaurantApi`).
Inside the app, pages call the `DeliveryService` facade, and services notify pages through events.

**Endpoint: `GET /tickets?status=open`** (restaurant order API)

- **Request:** no body. Called by `OrderSyncService` on page load and every 20 s.
- **200 OK:** a JSON array of tickets:
  ```json
  [{ "ref": "10041", "placed_at": "2026-11-30T05:05:00Z", "payment_type": "CASH",
     "client": { "full_name": "John Doe", "tel": "+1 555-0101", "addr": "12 Oak Street" },
     "lines": [{ "product": "Margherita Pizza", "quantity": 1, "unit_price": 12.99 }] }]
  ```
  `payment_type` ∈ `CASH | CARD_ON_DELIVERY | PREPAID_ONLINE`.
- **Errors:** `503` when the restaurant is unavailable, or no answer. The client treats no answer
  within 2 s as a failure.
- **Semantics:** read-only and idempotent, so it is safe to retry. Tickets are identified by
  `ref`. The consumer stores only tickets it has never seen, and an unknown `payment_type` skips
  that ticket.

The internal contract `DeliveryService.advance(orderId, courier)` returns the updated `Order`
or throws `DomainError` ("This order is assigned to Mehmet.", "cannot move forward").

## Distributed systems and resilience (Module 8)

### Question 11: Resilience patterns

> Where did you apply a retry, timeout, or circuit breaker? What failure was it protecting
> against?
>
> _Recommended length: 100-200 words._

All three are applied to the only remote call, `GET /tickets?status=open` to the restaurant,
through the `ResilientRestaurantClient` decorator: `retry( circuitBreaker( timeout(call) ) )`.

- **Timeout (2 s)** guards against a restaurant that accepts the request but never answers.
  Without it the v2 orders page stayed on "Loading…" forever.
- **Retry (3 attempts, 300 ms and 600 ms backoff)** guards against short failures such as a
  single 503 or a dropped connection. The call is read-only, so retrying is safe.
- **Circuit breaker (opens after 3 consecutive failures, for 30 s, then one trial call)** guards
  against a restaurant that is really down. Without it, every page load and every 20 s poll
  would send three more requests to a failing service. The breaker state is stored in
  `sessionStorage`, so it survives moving between pages.

Retries skip calls rejected by an open circuit. The UI shows the state ("retrying…",
"offline — showing saved orders", "next try in 23s"). Failures can be reproduced with
`orders.html?restaurant=down` or `?restaurant=hang`.

### Question 12: Consistency trade-offs

> Did any part of your system have to choose between consistency and availability? How did you
> resolve it?
>
> _Recommended length: 0-200 words. Skip if not applicable._

Yes. When the restaurant is unreachable, the order list can either wait for fresh data or show
what the device already has. We chose **availability**: saved orders are shown at once and
synced in the background, so the list may briefly miss the newest orders. Couriers mostly work
on orders they have already claimed, which are stored locally, and new orders appear within one
poll once the restaurant recovers.

Sync never overwrites local orders. A ticket whose id is already stored, including closed ones,
is ignored, so a courier's progress always wins over the restaurant's older view. The cost: if
the restaurant cancelled an order, we would not notice. A real version would add an explicit
cancellation event.

Between couriers (tabs), claims use **last-write-wins** on `localStorage`, and the other tab is
refreshed through the browser `storage` event. A real multi-device system would need a server
that rejects stale updates with a version number.

## Architecture documentation (Module 9)

### Question 13: Architecture Decision Records

> Include at least one Architecture Decision Record (context, decision, consequences) for a real
> trade-off your group made.

Three ADRs are in [`docs/adr/`](../docs/adr/):
[0001 one client-side modular monolith](../docs/adr/0001-single-client-side-modular-monolith.md),
[0002 State pattern for the order lifecycle](../docs/adr/0002-state-pattern-for-order-lifecycle.md),
[0003 cache-first + circuit breaker](../docs/adr/0003-cache-first-with-circuit-breaker.md).
ADR-0003, summarised:

**ADR-0003: Cache-first order list with timeout, retry and circuit breaker**

- **Status:** Accepted. Supersedes v2's "wait for sync, then render".
- **Context:** Orders come from the restaurant API. In v2 the orders page waited for the sync
  (3 retries, no timeout) before rendering. In our evaluation the courier saw a blank page for
  2.6–3.1 s when the restaurant was down, and forever when it hung. Each 20 s poll sent 3 more
  requests to a failing service.
- **Decision:** (1) render the stored orders immediately and sync in the background, with new
  orders arriving via the `orders.synced` event; (2) wrap the restaurant client in a decorator
  applying a 2 s timeout, 3 retries with backoff, and a circuit breaker (3 failures → open 30 s,
  then one trial), with breaker state persisted per tab; (3) show the connection state in the UI.
- **Consequences:** orders are visible in about 1 ms in every mode, a hanging restaurant is
  abandoned after about 6.9 s in the background, and no calls are made while the circuit is open.
  We accept a briefly stale list (availability over freshness). The sync service became simpler
  because it no longer contains retry code. The thresholds are demo guesses and should be tuned
  from real latency data.

### Question 14: Architecture diagram

> Include a C4-style (or equivalent) diagram of your overall system architecture and explain the
> steps in it.
>
> _Recommended length: 200-400 words + diagram._

**Level 1: system context**

```mermaid
flowchart LR
    courier["👤 Courier<br/>[Person]"] -- "claims and delivers orders" --> cms["Courier Management System<br/>[Browser application]"]
    cms -- "GET /tickets?status=open<br/>JSON over HTTPS (simulated)" --> rest["Restaurant Order API<br/>[External system]"]
```

**Levels 2–3: containers and components**

![C4 container and component view of the Courier Management System](figures/c4-components.svg)

**Steps, following a typical delivery:**

1. **Sign in.** The courier uses the login page (presentation layer), which calls `AuthService`
   in the Identity context. It checks the account in `CourierRepository` and stores the session
   `{ id, name }` in `localStorage`.
2. **Show orders.** `ordersPage` immediately asks the `DeliveryService` facade for active orders.
   The facade reads them through `OrderRepository`, which rebuilds each `Order` from storage with
   `OrderFactory.fromSnapshot`, and sorts them oldest-first.
3. **Sync with the restaurant.** In the background, `OrderSyncService` calls the restaurant
   through `ResilientRestaurantClient` (timeout → circuit breaker → retry) wrapping the
   (simulated) Restaurant Order API. Each ticket is translated by `RestaurantTranslator`, the
   anti-corruption layer, into an `Order` via `OrderFactory.create`. Unknown orders are saved,
   and `orders.synced` is published on the `EventBus`. The page is subscribed and re-renders.
   `restaurant.status` events update the connection chip. Breaker state lives in `sessionStorage`.
4. **Advance.** On the detail page the courier presses *Mark as Ready* / *On the Way* /
   *Mark Delivered*. The page calls `DeliveryService.advance()`. `Order.advance()` checks the
   courier may act, claims the order if needed, and asks the current **State** for the next one.
   The repository saves it and `order.updated` refreshes the page. Other tabs refresh through
   the browser `storage` event.
5. **Settle.** After *Delivered*, the courier picks a payment method. `DeliveryService.settle()`
   gets the **Strategy** from the payment registry, the order records the settlement and moves to
   *Closed*, and `order.closed` fires.
6. **History.** `historyPage` asks the facade for closed orders filtered by date, courier and payment.

`src/bootstrap.js` (composition root) creates every concrete object once and injects it, so the
diagram's arrows are also the constructor dependencies.

## Quality evaluation and refactoring (Module 10)

### Question 15: Quality attribute scenario

> State one quality attribute scenario you evaluated your design against (for example: "the
> system should handle a 10x traffic spike without manual intervention"). What did the evaluation
> find?
>
> _Recommended length: 150-300 words._

**Availability scenario:** *"When the restaurant's order API fails every request or stops
answering during service, a courier who opens the orders page sees the orders already on the
device within 1 second, can keep advancing them, and the app makes no more than 3 restaurant
calls per 30 seconds while it is down."*

**Method.** The simulated restaurant has failure modes (`?restaurant=ok|down|hang`). The orders
page logs the time to first render. We took DOM snapshots every 0.5 s in the browser's developer
tools on 2026-11-30, with 5 orders saved on the device, against commit v2 (full details in
[docs/quality-evaluation.md](../docs/quality-evaluation.md)).

**Findings for v2:**

| Restaurant | Saved orders visible after |
|---|---|
| ok | 0.16–0.29 s ✅ |
| down | 2.6–3.1 s blank screen ❌ |
| hang | never, still "Loading…" after 30 s ❌ |

When the restaurant hung, the courier could not open or advance any order, although all the
data was on the device. While it was down, every 20 s poll sent 3 more requests.

**Root causes:**
1. The page waited for the sync before rendering, so local data was blocked by a remote call.
2. The call had no timeout.
3. Retries had no memory between polls, so the app kept retrying a service it already knew was
   down.

The design met the scenario only when the restaurant was healthy, which is exactly when the
scenario does not matter.

### Question 16: Refactor driven by the evaluation

> Describe a refactor you made as a direct result of that evaluation.
>
> _Recommended length: 100-200 words._

Commit **v3** fixed each root cause
([ADR-0003](../docs/adr/0003-cache-first-with-circuit-breaker.md)):

1. **Cache-first rendering.** `ordersPage` now calls `render()` first and `sync.sync()`
   afterwards without awaiting it. New orders arrive through the `orders.synced` event.
2. **New `ResilientRestaurantClient` decorator** with a 2 s timeout, and a `CircuitBreaker`
   (3 failures → open 30 s → half-open trial) whose state is persisted in `sessionStorage`.
   `withTimeout` and `CircuitBreaker` were added to `shared/resilience.js`.
3. **Retry moved out of `OrderSyncService`** into the decorator. The sync service now only
   translates and stores tickets and reports a `paused` status when the circuit is open (SRP).

**Re-evaluation:** saved orders are visible in about 1 ms in all modes. A hanging restaurant is
abandoned after about 6.9 s in the background. The next page load made 0 calls ("next try in
23s"). The courier could advance #10043 to Ready while the restaurant hung. Seven new unit tests
cover the timeout, breaker states, persistence and the decorator.

## Overall discussion

### Question 17: Struggles

> What were the biggest struggles in the project, and how did you address them?
>
> _Recommended length: 200-400 words._

**Turning an idea into requirements.** I started from a delivery workflow I had in my head and a
real product, RestoMenum, whose package-service screen does far more than a courier needs. I
listed exactly what a courier does (claim, ready, on the way, delivered, payment), used
screenshots of RestoMenum to agree on the look, and explicitly cut everything else (tables, menus,
stock, printing). Deciding the colour per state (grey → blue → orange → green) early made the
lifecycle concrete. That lifecycle later became the State pattern.

**No real restaurant.** The project only makes architectural sense if orders come from somewhere
else, but there was nothing to connect to. I solved it by simulating the restaurant as an
external system with its own data format and its own failures. This gave me a real reason for an
anti-corruption layer and for resilience patterns, and a way to reproduce failures on demand
(`?restaurant=down/hang`).

**Zero-install constraint versus clean modules.** I wanted the app to open by double-clicking
`index.html` on any lab PC. Browsers do not load ES modules from `file://`, and there is no
bundler. I used classic scripts in a fixed load order with one `CMS` namespace, and made the
composition root the only place where objects are created, so dependencies stay explicit.

**The first refactor was not good enough.** v2 looked well structured, but the quality
evaluation showed the order list could stay blank forever when the restaurant hung. Measuring
instead of assuming was the main lesson: the fix (v3) was small once the root causes were clear.

**Understanding generated code.** Claude wrote the code (see Q18). To make sure I understood the
architecture and was not only accepting output, I reviewed each version in the browser, asked
for the reasoning behind each pattern, and checked the before/after history (`git log` v1 → v2
→ v3). I can explain every box in the C4 diagram.

### Question 18: Contributions and AI tool usage

> State each team member's individual contributions. Additionally, state if/how you used
> generative AI tools (ChatGPT, Copilot, etc.) in the project.
>
> _Recommended length: 50-300 words._

**Jad Younes (240504553)**
- Chose the domain and defined the requirements: courier accounts, orders oldest-first, claiming
  with the courier's name shown, the Ready → On the Way → Delivered → payment flow, and the three
  payment options.
- Directed the design: chose RestoMenum as the visual reference and what to leave out, the status
  colours, the dark, animated look, and the Turkish courier names.
- Made the decisions recorded in the ADRs, reviewed and tested every version in the browser, and
  decided what to keep or change.

**Generative AI use.** I used **Claude (Anthropic), through Claude Code**, as the developer. I
told it what to build and what to change, and **Claude wrote all of the code** (HTML, CSS,
JavaScript and tests). It also helped check the project against the course requirements and
drafted the documentation and this report, which I reviewed. No other AI tools were used.

### Question 19: Extras

> Did you implement anything not covered by the questions above? What, and why?
>
> _Recommended length: 0-200 words._

- **27 automated unit tests** (`tests/index.html`, runs in any browser) for the State flow, claim
  rule, payment strategies, factory validation, repository round-trip, anti-corruption layer,
  retry, timeout, circuit breaker and sync.
- **Failure-injection modes** for the simulated restaurant (`normal/ok/flaky/down/hang`), so the
  resilience behaviour can be shown live in a presentation.
- **Live updates between tabs.** When one courier claims an order, other open tabs update
  through the browser `storage` event bridged into the `EventBus`.
- **Security hygiene.** All restaurant data is HTML-escaped before rendering, because it is
  external input. Passwords are never stored in the session.
- **Git history as documentation.** v1 (prototype) → v2 (architecture) → v3 (evaluation-driven
  refactor) shows the before/after for Q4 and Q16.
- **Data migration.** `OrderRepository` versions its storage and cleans up the v1 keys.
