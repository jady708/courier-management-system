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

Group number: not known (I could not find a group number on the course page)

| Name | Student ID |
|---|---|
| Jad Younes | 240504553 |

### Question 2: Third-party frameworks

> Did you use any open-source frameworks or libraries not covered in the course? Which ones, and
> how did they help?
>
> _Recommended length: 0-200 words._

No. I did not use any framework or library. The app is only HTML, CSS and JavaScript.
I wanted the app to open with a double-click on any computer, without installing anything.

The only outside thing is the **Inter** font from Google Fonts. It is only for the look of the
text. If it does not load, the browser uses Segoe UI or Arial.

Some things that a framework normally gives, I made by hand, because I wanted to practise the
patterns from the course:
- the wiring of objects is in one file, `src/bootstrap.js`,
- the events use my own `EventBus` (Observer pattern),
- the tests use a small test runner (`tests/runner.js`), not Jest or Mocha.

## Structure and design principles (Modules 1-2)

### Question 3: Package structure

> How is your codebase organized into packages/modules? What was the reasoning behind that
> structure?
>
> _Recommended length: 100-200 words._

The code is split first **by part of the business** (bounded context), and then **by layer**.

- `src/identity/`: couriers and sign in.
- `src/delivery/`: the main part. `domain/` has the order rules (`Order`, `OrderStates`,
  `PaymentMethods`, `OrderFactory`). `OrderRepository.js` saves the data and
  `DeliveryService.js` is the service that the pages use.
- `src/restaurant/`: getting orders from the restaurant.
- `src/shared/`: small helpers used by all parts (events, storage, retry, errors).
- `src/bootstrap.js`: the only file that creates the objects and connects them.
- `ui/`: the pages. They only show data and send clicks. They have no business rules.
- `tests/`, `docs/` and `reports/`.

Why? When everything about deliveries is in one folder, it is easy to find and easy to move to
its own service later. The layers keep one direction: page → service → domain. I used normal
`<script>` files with one `CMS` namespace, because the browser does not load ES modules from a
file opened with a double-click.

### Question 4: SOLID in practice

> Describe one place where you deliberately applied a SOLID principle (or refactored toward one).
> Include a short before/after comparison.
>
> _Recommended length: 150-300 words._

I used the **Single Responsibility** and **Dependency Inversion** principles for the
"move the order to the next step" action.

**Before** (first version, `v1`, file `js/order-detail.js`), one page function did everything:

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

This one function had 4 jobs: business rules, reading the session, saving, and drawing the page.
The rule "only the courier who took the order can continue" was only a hidden button. I could
not test it without opening the page.

**After**, every job is in its own place:

```js
// Order (domain): the rules
advance(courier) { this._assertCanAct(courier); const next = this._state.next();
                   if (!this.courier) this.courier = { id: courier.id, name: courier.name }; this._state = next; }
// DeliveryService (application): the steps, it gets its tools from the constructor
advance(orderId, courier) { const o = this.order(orderId); o.advance(courier);
                            this._orders.save(o); this._events.publish('order.updated', o); return o; }
// ui/orderDetailPage.js (page): sends the click, draws again when the event comes
```

`DeliveryService` does not create its own storage. It receives it from `bootstrap.js`
(Dependency Inversion). Because of this, the tests can give it a fake storage in memory. Now the
rule is checked in the domain and it has a test. One more example (Open/Closed, for the payment
methods) is in [docs/solid-refactor.md](../docs/solid-refactor.md).

## Design patterns (Modules 3-4)

### Question 5: Creational or structural patterns

> Which creational or structural patterns did you use, and what problem did each one solve in
> your system? If you considered one and decided against it, say why.
>
> _Recommended length: 150-300 words._

- **Factory** (`OrderFactory`): orders are made in two cases: new orders from the restaurant,
  and old orders loaded from storage. `create()` checks the data and always starts the order as
  *Awaiting*. `fromSnapshot()` gives back the correct state object. Nobody else writes
  `new Order(...)`.
- **Singleton** (`storage.localStore()` and `sessionStore()`): all the app uses one storage
  object, so the data is always the same and there is one place that handles storage problems.
- **Adapter** (`WebStorageAdapter`): the browser's `localStorage` can only save text and it can
  throw errors. The adapter gives a simple `read / write / remove` interface. `InMemoryStore` has
  the same interface and the tests use it.
- **Decorator** (`ResilientRestaurantClient`): it adds timeout, retry and circuit breaker around
  the restaurant connection, but it keeps the same function `fetchOpenTickets()`. The sync
  service does not know it is there.
- **Facade** (`DeliveryService`): the pages use only five simple functions. They do not touch
  the storage, the order, the states or the events directly.

**Patterns I did not use:**
- **Builder** for orders: an order has few fields, so a factory is enough.
- **Abstract Factory** for "real or fake restaurant": there is only one object to change, so it
  is easier to give a different object in `bootstrap.js`.
- **Singleton for services**: I did not make `DeliveryService` a singleton, because it hides
  what the service needs and the tests would share data. `bootstrap.js` creates it one time.

### Question 6: Behavioral patterns

> Which behavioral patterns did you use, and what problem did each one solve?
>
> _Recommended length: 150-300 words._

- **State** (`OrderStates.js`, [ADR-0002](../docs/adr/0002-state-pattern-for-order-lifecycle.md)):
  the steps of a delivery are Awaiting → Ready → On the Way → Delivered → Closed. This is the
  most important part of the app. Every step is a class. Each class knows its name, the text of
  its button, the next step, and if payment is allowed. `Order.advance()` asks the current state
  for the next one. If the step is not allowed, it gives an error. Before, the status was only a
  text and the rules were in two different page files.
- **Strategy** (`PaymentMethods.js`): there are three ways to pay: cash, credit card at the door,
  and already paid online. They all have the same interface. `settle(order)` says how much money
  the courier took at the door (the total, or 0 for online). The payment window, the badges and
  the history filter are all made from this list. So a new payment method does not need any
  change in the pages.
- **Observer** (`EventBus`): the services send events like `order.updated`, `order.closed`,
  `orders.synced` and `restaurant.status`. The pages listen to them. So the order list and the
  connection label update by themselves, and the services do not know about the pages. I also
  connect the browser `storage` event, so when one courier takes an order in one tab, the other
  tab updates too.

## Architectural style (Module 5)

### Question 7: Architectural style

> Which architectural style did you choose (layered, event-driven, microservices, or another)?
> What quality attributes drove that choice, and what did you give up to get them?
>
> _Recommended length: 200-300 words._

I chose a **layered architecture inside one application** (a "modular monolith"). It is one
browser app, split into three parts (Identity, Delivery, Restaurant). Each part has layers:
domain, service and storage. The pages are on top. I also use a small **event** part (the
EventBus) so the services can tell the pages when something changes.

Why I chose this:
- **Easy to run and show.** The app must work on any lab computer without a server or
  installing anything. One simple app can do this. A backend or microservices can not.
- **Easy to change.** The order steps, the payment methods and the restaurant data are the
  things most likely to change. With layers, these rules stay in the domain, so a change does
  not break all the pages.
- **Easy to test.** I can give fake storage and a fake restaurant to the code. There are 27
  tests.
- **Availability.** In v3 I added: show saved orders first, and a circuit breaker for the
  restaurant.

What I gave up ([ADR-0001](../docs/adr/0001-single-client-side-modular-monolith.md)):
- **Many devices.** The data is saved in one browser. Couriers on different phones would not
  see each other's orders. I can only show many couriers with many tabs.
- **Safe claiming.** If two tabs take the same order at the exact same time, the last one wins.
  A real server with a version number would fix this.
- **Separate deploy and scaling** for each part, which microservices give.
- **Real security.** The passwords are written in the code.

I thought about making everything event-driven, but for one person and a flow with four steps,
direct calls are easier to follow. I use events only to update the pages.

## Domain-driven design (Module 6)

### Question 8: Domain model

> Describe your domain model. Did you identify more than one bounded context? If yes, what is the
> boundary between them?
>
> _Recommended length: 150-300 words._

The main object is the **Order** (one delivery job). It has the customer, the items, the
expected payment method, the courier, its **State**, and at the end the **Settlement** (how the
customer paid).

The rules of the Order are:
- a new order always starts as Awaiting,
- an order must have items, a customer name and an address,
- the first courier who acts takes the order, and only this courier can continue,
- you can not skip a step,
- payment is only possible after Delivered, and then the order is closed,
- a closed order never comes back from the restaurant.

I found **three bounded contexts** (picture in [docs/domain-model.md](../docs/domain-model.md)):

1. **Delivery (core):** taking the order, the steps, and the payment.
2. **Restaurant (outside system):** the restaurant has the orders first and uses its own words.
   For the restaurant an order is a *ticket* with `ref`, `client.full_name`, `lines` and payment
   codes like `PREPAID_ONLINE`.
3. **Identity:** courier accounts and who is signed in.

**The borders.** Between Restaurant and Delivery there is an **anti-corruption layer**:
`RestaurantTranslator` changes a ticket into a Delivery `Order`. So no restaurant word is inside
`src/delivery/`. If the restaurant changes its data, I change only the translator. Between
Identity and Delivery, only a small `{ id, name }` goes over. Delivery never sees usernames or
passwords. The same word can mean different things: for the restaurant an order is "done" when
the food is cooked, but for Delivery it is done when it is paid. This is why I kept them apart.

## Microservices (Module 7)

### Question 9: Service decomposition

> Is your system one service or several? If several, how did you decide the boundaries? If one,
> explain why splitting it further would not have helped.
>
> _Recommended length: 150-300 words._

It is **one service**: one browser app. The restaurant API is an outside system that I only
simulate.

Splitting Identity, Delivery and Restaurant into separate services would not help now:
- **One person, one release.** Separate services help when many teams block each other. I am
  one person.
- **No different load.** Five couriers and some orders every day are very small. A browser is
  enough.
- **More network problems.** Every split adds network calls that can fail. Every border would
  need timeout and circuit breaker like the restaurant call. It also needs hosting, and then the
  app does not open with a double-click anymore.
- **One place for the main work.** Taking and moving an order happens only in Delivery. Identity
  only says who the courier is. A normal function call is enough for this.

But the code is ready to be split later. The parts are in separate folders and talk with small
interfaces (the `DeliveryService` facade, the `{ id, name }` courier, and the restaurant
translator). Everything is connected in one file. If couriers need to share data on many
phones, the first step is to put the **Delivery part behind an HTTP API**, with
`DeliveryService` as the API and a database instead of `localStorage`. The restaurant
connection would move to the server too, so the circuit breaker protects all couriers.

### Question 10: API design

> How do your services (or your service and its clients) communicate? Describe the API contract
> for at least one endpoint.
>
> _Recommended length: 100-200 words._

The app talks to the restaurant order API (it is simulated in `SimulatedRestaurantApi`). Inside
the app, the pages call the `DeliveryService` facade, and the services send events to the pages.

**Endpoint: `GET /tickets?status=open`** (restaurant order API)

- **Request:** no body. `OrderSyncService` calls it when the page opens and every 20 seconds.
- **200 OK:** a JSON list of tickets:
  ```json
  [{ "ref": "10041", "placed_at": "2026-11-30T05:05:00Z", "payment_type": "CASH",
     "client": { "full_name": "John Doe", "tel": "+1 555-0101", "addr": "12 Oak Street" },
     "lines": [{ "product": "Margherita Pizza", "quantity": 1, "unit_price": 12.99 }] }]
  ```
  `payment_type` can be `CASH`, `CARD_ON_DELIVERY` or `PREPAID_ONLINE`.
- **Errors:** `503` when the restaurant is not available, or no answer at all. If there is no
  answer in 2 seconds, the app counts it as an error.
- **Rules:** it only reads data, so it is safe to try again. Every ticket has a `ref`. The app
  saves only tickets it has never seen before. If the `payment_type` is unknown, that ticket is
  skipped.

Inside the app, `DeliveryService.advance(orderId, courier)` gives back the updated `Order`, or a
`DomainError` like "This order is assigned to Mehmet."

## Distributed systems and resilience (Module 8)

### Question 11: Resilience patterns

> Where did you apply a retry, timeout, or circuit breaker? What failure was it protecting
> against?
>
> _Recommended length: 100-200 words._

I used all three on the only network call: `GET /tickets?status=open` to the restaurant. They
are in the `ResilientRestaurantClient` decorator: `retry( circuitBreaker( timeout(call) ) )`.

- **Timeout (2 seconds):** protects when the restaurant gets the request but never answers.
  Without it, in v2 the orders page showed "Loading…" forever.
- **Retry (3 tries, wait 300 ms then 600 ms):** protects from short problems, like one 503 error
  or a lost connection. The call only reads data, so trying again is safe.
- **Circuit breaker (opens after 3 errors in a row, stays open 30 seconds, then tries one
  time):** protects when the restaurant is really down. Without it, every page and every
  20-second check would send 3 more requests to a broken service. The breaker state is saved in
  `sessionStorage`, so it stays when you change pages.

When the circuit is open, the app does not retry. The page shows the state: "retrying…",
"offline — showing saved orders", or "next try in 23s". You can test it with
`orders.html?restaurant=down` or `?restaurant=hang`.

### Question 12: Consistency trade-offs

> Did any part of your system have to choose between consistency and availability? How did you
> resolve it?
>
> _Recommended length: 0-200 words. Skip if not applicable._

Yes. When the restaurant does not answer, the order list can wait for new data, or show the
data that is already saved. I chose **availability**: the saved orders show at once, and the sync
works in the background. So the list can miss the newest orders for a short time. This is OK,
because couriers mostly work on orders they already took, and these are saved. New orders come in
the next check after the restaurant works again.

The sync never changes saved orders. If an order id is already saved (also closed ones), the app
ignores it. So the courier's work always wins over the restaurant's old data. The problem: if the
restaurant cancels an order, the app does not know. A real version needs a cancel event.

Between couriers (tabs), the **last save wins** in `localStorage`, and the other tab updates with
the browser `storage` event. A real system with many devices needs a server that refuses old
updates with a version number.

## Architecture documentation (Module 9)

### Question 13: Architecture Decision Records

> Include at least one Architecture Decision Record (context, decision, consequences) for a real
> trade-off your group made.

There are three ADRs in [`docs/adr/`](../docs/adr/):
[0001 one client-side modular monolith](../docs/adr/0001-single-client-side-modular-monolith.md),
[0002 State pattern for the order steps](../docs/adr/0002-state-pattern-for-order-lifecycle.md),
[0003 show saved orders first + circuit breaker](../docs/adr/0003-cache-first-with-circuit-breaker.md).
Here is ADR-0003 in short:

**ADR-0003: Show saved orders first, with timeout, retry and circuit breaker**

- **Status:** Accepted. It replaces the v2 way ("wait for the restaurant, then show the list").
- **Context:** The orders come from the restaurant API. In v2 the orders page waited for the
  restaurant (3 tries, no timeout) before it showed anything. In my test, when the restaurant was
  down the page was empty for 2.6–3.1 seconds, and when the restaurant did not answer the page
  was empty forever. Also, every 20 seconds the app sent 3 more requests to a broken service.
- **Decision:**
  1. Show the saved orders at once, and get new orders in the background (they come with the
     `orders.synced` event).
  2. Put a decorator around the restaurant connection with a 2-second timeout, 3 tries, and a
     circuit breaker (3 errors → stop for 30 seconds → try one time). The breaker state is saved
     for each tab.
  3. Show the connection state on the page.
- **Consequences:** now the orders show in about 1 ms in every case. If the restaurant does not
  answer, the app stops trying after about 6.9 seconds in the background. When the circuit is
  open, the app sends no requests. The cost: the list can be a little old for a short time
  (availability is more important than fresh data here). The sync service is simpler now,
  because the retry code moved out of it. The numbers (2 s, 3 errors, 30 s) are guesses for a
  demo. A real system should choose them from real data.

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

**The steps of one delivery:**

1. **Sign in.** The courier uses the login page. The page calls `AuthService` (Identity part). It
   checks the account in `CourierRepository` and saves `{ id, name }` in `localStorage`.
2. **Show orders.** The orders page asks the `DeliveryService` facade for the active orders at
   once. The facade gets them from `OrderRepository`. The repository builds every `Order` again
   with `OrderFactory.fromSnapshot`. The orders are sorted, oldest first.
3. **Get new orders from the restaurant.** In the background, `OrderSyncService` calls the
   restaurant through `ResilientRestaurantClient` (timeout, circuit breaker, retry). Each ticket
   goes to `RestaurantTranslator` (the anti-corruption layer), which makes an `Order` with
   `OrderFactory.create`. New orders are saved and the `EventBus` sends `orders.synced`. The page
   listens and draws the list again. `restaurant.status` events change the connection label. The
   breaker state is in `sessionStorage`.
4. **Move the order.** On the detail page the courier presses *Mark as Ready*, *On the Way*, or
   *Mark Delivered*. The page calls `DeliveryService.advance()`. `Order.advance()` checks that
   this courier is allowed, takes the order if it is free, and asks the current **State** for
   the next step. The repository saves it and `order.updated` updates the page. Other tabs update
   with the browser `storage` event.
5. **Payment.** After *Delivered*, the courier chooses how the customer paid.
   `DeliveryService.settle()` gets the **Strategy** for this payment method. The order saves the
   payment and becomes *Closed*, and `order.closed` is sent.
6. **History.** The history page asks the facade for closed orders, filtered by date, courier and
   payment method.

`src/bootstrap.js` creates every object one time and gives it to the others. So the arrows in
the diagram are also the things each class receives in its constructor.

## Quality evaluation and refactoring (Module 10)

### Question 15: Quality attribute scenario

> State one quality attribute scenario you evaluated your design against (for example: "the
> system should handle a 10x traffic spike without manual intervention"). What did the evaluation
> find?
>
> _Recommended length: 150-300 words._

**Availability scenario:** *"When the restaurant API gives an error for every request, or does
not answer at all, a courier who opens the orders page must see the saved orders in less than
1 second. The courier must still be able to move orders. While the restaurant is down, the app
must not send more than 3 requests in 30 seconds."*

**How I tested.** The fake restaurant has modes (`?restaurant=ok|down|hang`). The orders page
writes the time of the first drawing in the browser console. On 2026-11-30, with 5 saved orders,
I checked the page every 0.5 seconds with the browser developer tools, on version v2. All the
details are in [docs/quality-evaluation.md](../docs/quality-evaluation.md).

**Results for v2:**

| Restaurant | Saved orders visible after |
|---|---|
| ok | 0.16–0.29 s ✅ |
| down | 2.6–3.1 s empty page ❌ |
| hang | never, still "Loading…" after 30 s ❌ |

When the restaurant did not answer, the courier could not open or move any order, even though
all the data was already saved. When it was down, every 20 seconds the app sent 3 more requests.

**Why it happened:**
1. The page waited for the restaurant before it showed the saved data.
2. The call had no timeout.
3. The retries did not remember anything between checks, so the app kept trying a service that
   it already knew was broken.

So the design only passed when the restaurant was working, and that is exactly the time when this
scenario does not matter.

### Question 16: Refactor driven by the evaluation

> Describe a refactor you made as a direct result of that evaluation.
>
> _Recommended length: 100-200 words._

In version **v3** I fixed each problem
([ADR-0003](../docs/adr/0003-cache-first-with-circuit-breaker.md)):

1. **Show saved orders first.** Now the orders page first calls `render()`, and then
   `sync.sync()` without waiting for it. New orders come with the `orders.synced` event.
2. **New decorator `ResilientRestaurantClient`** with a 2-second timeout and a `CircuitBreaker`
   (3 errors → stop for 30 seconds → try one time). The breaker state is saved in
   `sessionStorage`. I added `withTimeout` and `CircuitBreaker` to `shared/resilience.js`.
3. **Retry moved out of `OrderSyncService`** and into the decorator. Now the sync service only
   changes and saves tickets, and it shows "paused" when the circuit is open (Single
   Responsibility).

**Test again:** now the saved orders show in about 1 ms in every mode. If the restaurant does not
answer, the app stops after about 6.9 seconds in the background. The next page opened with 0
requests ("next try in 23s"). I could move order #10043 to Ready while the restaurant was not
answering. I also added 7 new tests for the timeout, the breaker, and the decorator.

## Overall discussion

### Question 17: Struggles

> What were the biggest struggles in the project, and how did you address them?
>
> _Recommended length: 200-400 words._

**Changing an idea into requirements.** I had a delivery idea in my head, and I looked at a real
app, RestoMenum. Its package screen has many more things than a courier needs. I wrote down
exactly what a courier does: take the order, ready, on the way, delivered, payment. I used
screenshots of RestoMenum for the look, and I removed everything else (tables, menus, stock,
printing). I chose one color for every step (grey → blue → orange → green) early. This made the
steps clear, and later these steps became the State pattern.

**No real restaurant.** The architecture only makes sense if the orders come from another system,
but I had no restaurant to connect to. So I made a fake restaurant, with its own data format and
its own errors. This gave me a real reason for the anti-corruption layer and for the resilience
patterns. I can also show the errors when I want (`?restaurant=down` or `hang`).

**No install, but clean code.** I wanted the app to open with a double-click on any lab
computer. But the browser does not load ES modules from a local file, and I had no build tool.
So I used normal script files in a fixed order with one `CMS` namespace. I kept one file
(`bootstrap.js`) as the only place that creates objects, so it is clear what each class needs.

**My first refactor was not good enough.** v2 looked well organized, but my test showed that the
order list could stay empty forever when the restaurant did not answer. The main lesson for me
was: measure, do not guess. After I understood the reasons, the fix (v3) was small.

**Understanding code that I did not write.** Claude wrote the code (see Q18). To make sure I
understand the design and do not only accept it, I tested every version in the browser, I asked
why each pattern was used, and I looked at the history in git (v1 → v2 → v3).

### Question 18: Contributions and AI tool usage

> State each team member's individual contributions. Additionally, state if/how you used
> generative AI tools (ChatGPT, Copilot, etc.) in the project.
>
> _Recommended length: 50-300 words._

**Jad Younes (240504553)**
- I chose the project idea and wrote the requirements: courier accounts, orders from oldest to
  newest, the courier's name on a taken order, the steps Ready → On the Way → Delivered →
  payment, and the three payment options.
- I decided the design: RestoMenum as the example and what to remove from it, the color of each
  step, the dark style with animations, and the Turkish courier names.
- I made the decisions in the ADRs, I tested every version in the browser, and I decided what to
  keep or change.

**AI use.** I used **Claude (from Anthropic), with Claude Code**, as the developer. I told it what
to build and what to change, and **Claude wrote all the code** (HTML, CSS, JavaScript and tests).
It also helped me check the project against the course requirements and wrote the first version
of the documents and this report. I read them and changed them. I did not use other AI tools.

### Question 19: Extras

> Did you implement anything not covered by the questions above? What, and why?
>
> _Recommended length: 0-200 words._

- **27 automatic tests** (`tests/index.html`, they run in any browser). They test the steps, the
  claim rule, the payment methods, the factory, saving and loading, the translator, retry,
  timeout, circuit breaker and sync.
- **Error modes for the fake restaurant** (`normal / ok / flaky / down / hang`), so I can show
  the resilience live in the presentation.
- **Live update between tabs.** When one courier takes an order, the other open tabs update too.
- **Safety.** All data from the restaurant is escaped before it is shown on the page, because it
  comes from outside. Passwords are never saved in the session.
- **Git history.** v1 (first version) → v2 (architecture) → v3 (fix after the test). It shows the
  before and after for Q4 and Q16.
- **Data update.** `OrderRepository` has a data version, and it removes the old data from v1.
