# ADR-0002: Model the order lifecycle with the State pattern

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

In the first version (`v1`, see git history) the order status was a plain string
(`'new' | 'ready' | 'otw' | 'delivered'`) and the rules were spread over the page script
`js/order-detail.js`: a `STATUS_CONFIG` lookup table decided the next status and button
label, `advanceStatus()` claimed the order, and `renderDetail()` contained the
"assigned to someone else" and "show payment button" checks. The same status strings were
also mapped to labels and CSS classes in `js/orders.js`.

Problems we saw:
- business rules (who may advance, when payment is allowed) lived in UI code,
- adding a step such as "Picked up" required edits in at least three files,
- nothing stopped invalid transitions (e.g. confirming payment on a "Ready" order) if a
  second page called the data functions directly.

Options considered:
1. Keep strings, move the `switch`/lookup table into a domain function.
2. A generic state-machine table (`{ from, to, event }`) interpreted at runtime.
3. **State pattern**: one class per state that knows its label, action label, next state and
   whether payment is allowed; the `Order` aggregate delegates to its current state.

## Decision

Option 3 (`src/delivery/domain/OrderStates.js`). `Order.advance()` and `Order.settle()` are
the only way to change an order's state; each state object answers `next()`,
`actionLabel`, `canTakePayment` and `isActive`. States are stateless, so one shared instance
per state is used. Saved orders store the state **code**, and `OrderFactory.fromSnapshot`
turns it back into the State object.

## Consequences

- Invalid transitions throw a `DomainError` in one place; the UI shows it as a message.
- Adding a lifecycle step = one new class + changing one `next()`; pages render whatever the
  state reports.
- Slightly more code than a lookup table for a four-step flow, and readers must know the
  pattern. We accepted this because the lifecycle is the core of the domain and the most
  likely thing to change (e.g. "Picked up", "Failed delivery").
- Colours per state (grey → blue → orange → green) stay in the presentation layer, mapped
  from the state code, so the domain has no UI knowledge.
