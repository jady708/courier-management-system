# Courier Management System

Group project for **Software Design and Architecture** (Atlas University, Asst. Prof. Ali Gunes).
Author: Jad Younes (240504553). Report: [reports/README.md](reports/README.md).

## Design brief

### Problem
A restaurant hands delivery orders to its own couriers. Today couriers see orders on paper or
in a crowded POS screen (we studied RestoMenum's package-service screen), and two couriers can
end up driving to the same customer. Couriers need a small, focused tool that shows waiting
orders oldest-first, lets one courier claim an order so others know it is taken, tracks the
delivery step by step, and records how the customer actually paid.

### Main use cases
1. **Sign in** as a courier.
2. **See active orders**, oldest first, with status colour, payment type and assigned courier; search by order number, customer or phone.
3. **Open an order**: customer name, phone, address, items, total and expected payment method.
4. **Progress the delivery**: *Mark as Ready* (claims the order, card turns blue) → *On the Way* (orange) → *Mark Delivered* (green).
5. **Confirm payment** (cash / credit card at the door / already paid online): the order is closed and moves to package history.
6. **Package history**: closed orders filtered by date range, courier and payment method.
7. *(System)* **Receive orders from the restaurant**: synced from the restaurant's order API.

### Most important quality attributes (first guess, revisited in the report)
1. **Availability**: couriers must be able to keep working when the restaurant system is slow or down.
2. **Modifiability**: the lifecycle and payment methods are the parts most likely to change.
3. **Usability**: big, colour-coded buttons usable with one hand while delivering.
4. **Testability**: business rules testable without a browser page or a real restaurant.

### Out of scope
Real restaurant integration, maps/GPS, multi-device sync (see [ADR-0001](docs/adr/0001-single-client-side-modular-monolith.md)).

## Running it

No installation. Open **`index.html`** in Chrome, Edge or Firefox.

| Username | Password |
|---|---|
| mehmet, ayse, emre, zeynep, burak | 1234 |

Orders arrive from a **simulated restaurant API**. To demonstrate failure handling, open the
orders page with a mode parameter (remembered for that tab):

| URL | Restaurant behaviour |
|---|---|
| `orders.html?restaurant=normal` | default, 20% of calls fail |
| `orders.html?restaurant=ok` | never fails |
| `orders.html?restaurant=flaky` | 50% of calls fail |
| `orders.html?restaurant=down` | every call fails |
| `orders.html?restaurant=hang` | calls never answer |

The connection chip next to "Active Orders" shows *connected / retrying / offline / next try in Ns*.

**Tests:** open `tests/index.html` (27 unit tests, no install).

## Code structure

```
src/
  shared/            shared kernel: EventBus, storage adapter, resilience, errors
  identity/          Identity context: CourierRepository, AuthService
  delivery/          Delivery context (core)
    domain/          Order (aggregate), OrderStates, PaymentMethods, OrderFactory
    OrderRepository.js   infrastructure
    DeliveryService.js   application service (facade used by the UI)
  restaurant/        Restaurant integration context
    SimulatedRestaurantApi.js     the external system (simulated)
    ResilientRestaurantClient.js  timeout + retry + circuit breaker (decorator)
    RestaurantTranslator.js       anti-corruption layer: ticket -> Order
    OrderSyncService.js           pulls new orders
  bootstrap.js       composition root: wires everything together
ui/                  presentation layer, one script per page
css/styles.css
tests/               browser unit tests
docs/                ADRs, domain model, SOLID refactor, quality evaluation
reports/             course report + figures
```

### Patterns used

| Pattern | Kind | Where | Why |
|---|---|---|---|
| State | Behavioral | `delivery/domain/OrderStates.js` | Order lifecycle rules in one place |
| Strategy | Behavioral | `delivery/domain/PaymentMethods.js` | Interchangeable payment settlement; UI built from the registry |
| Observer | Behavioral | `shared/EventBus.js` | Pages update when orders change, without services knowing the UI |
| Factory | Creational | `delivery/domain/OrderFactory.js` | Valid orders only; rebuild state from storage |
| Singleton | Creational | `shared/storage.js` (`localStore()`, `sessionStore()`) | One storage adapter per storage area |
| Adapter | Structural | `shared/storage.js` (`WebStorageAdapter`) | Browser storage behind a small key-value interface |
| Decorator | Structural | `restaurant/ResilientRestaurantClient.js` | Add resilience without changing the client or the sync service |
| Facade | Structural | `delivery/DeliveryService.js` | Pages call 5 use cases instead of domain internals |
| Repository | (DDD) | `delivery/OrderRepository.js` | Hide persistence from the domain |
| Anti-corruption layer | (DDD) | `restaurant/RestaurantTranslator.js` | Keep restaurant vocabulary out of Delivery |

## Documentation
- [Domain model and bounded contexts](docs/domain-model.md)
- [SOLID refactor, before/after](docs/solid-refactor.md)
- [Quality attribute evaluation](docs/quality-evaluation.md)
- ADRs: [0001 single client-side modular monolith](docs/adr/0001-single-client-side-modular-monolith.md) ·
  [0002 State pattern for the lifecycle](docs/adr/0002-state-pattern-for-order-lifecycle.md) ·
  [0003 cache-first + circuit breaker](docs/adr/0003-cache-first-with-circuit-breaker.md)
- [C4 diagram](reports/figures/c4-components.svg)

## History
`git log` shows the evolution: **v1** prototype (`js/` folder, logic inside pages) →
**v2** layered architecture and patterns → **v3** resilience refactor driven by the quality evaluation.
