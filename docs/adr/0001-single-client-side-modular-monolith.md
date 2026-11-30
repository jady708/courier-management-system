# ADR-0001: One client-side application, layered inside bounded contexts

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The system must let couriers sign in, see restaurant orders oldest-first, claim an order,
move it through Ready → On the Way → Delivered and record how it was paid. It is a college
project that has to be demonstrated on any lab computer. There is no real restaurant to
integrate with, no budget for hosting, and the group cannot rely on installing Node.js, a
database or Docker on the demo machine.

Options considered:

1. **Backend service + database + web client** (e.g. REST API with a SQL database).
   Realistic, supports many devices, but needs hosting or local installs to demo.
2. **Several microservices** (Identity, Delivery, Restaurant adapter).
   Shows service boundaries, but triples the deployment work for a system with one team,
   five users and one data store.
3. **A single browser application** with the code split into bounded contexts and layers,
   storing data in the browser, talking to a simulated restaurant API.

## Decision

Option 3. The app is one deployable unit (static files opened in a browser) structured as a
**modular monolith**:

- top-level modules per bounded context: `identity/`, `delivery/`, `restaurant/`, plus `shared/`,
- inside each context, a **layered** structure: domain → application service → infrastructure,
- a presentation layer (`ui/`) that only renders and forwards clicks,
- one composition root (`src/bootstrap.js`) that wires concrete classes together.

Dependencies only point inwards: `ui → application → domain`, and infrastructure is reached
through small interfaces (key-value store, restaurant client) injected by the composition root.

## Consequences

**Positive**
- Zero-install demo: double-click `index.html`.
- Clear seams: each context could later become its own service, because they already talk
  through interfaces and the anti-corruption translator.
- Domain logic is testable without a browser page (tests inject an in-memory store and fake
  restaurant).

**Negative / accepted trade-offs**
- Data lives in one browser's `localStorage`; couriers on different devices do not share
  state. Several couriers can only be simulated with several tabs of the same browser.
- "Only one courier can claim an order" is enforced per browser, not atomically across
  devices. A real deployment would need a server with optimistic concurrency
  (a version number on each order).
- Security is demo-grade: passwords are seeded in source code.

**Revisit when** the app has to run on couriers' own phones; at that point move the
Delivery context behind an HTTP API first (it already has a facade, `DeliveryService`).
