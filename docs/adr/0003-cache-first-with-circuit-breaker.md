# ADR-0003: Cache-first order list with timeout, retry and circuit breaker on the restaurant API

- **Status:** Accepted (supersedes the "wait for sync, then render" approach of v2)
- **Date:** 2026-11-30

## Context

Orders come from the restaurant's order API (simulated by `SimulatedRestaurantApi`, which
can be switched to `normal`, `ok`, `flaky`, `down` or `hang`). In v2 the orders page waited
for the restaurant sync (with 3 retries) before showing anything.

We evaluated the quality scenario *"restaurant API down or hanging during service; the
courier must see the orders they already have within 1 s and keep working"*
(see [docs/quality-evaluation.md](../quality-evaluation.md)). Measured on v2:

| Restaurant | Orders visible after |
|---|---|
| ok | 0.16–0.29 s |
| down | ~2.6–3.1 s of blank screen |
| hang | never (still "Loading…" after 30 s) |

Every 20-second poll also sent 3 more requests to a restaurant that was already failing.

## Decision

1. **Cache-first rendering:** the orders page renders the locally stored orders immediately
   and syncs in the background; newly synced orders appear through the `orders.synced` event.
2. **Resilience decorator:** `ResilientRestaurantClient` wraps the restaurant client with the
   same interface and applies `retry( circuitBreaker( timeout( call ) ) )`:
   - timeout 2 s per call,
   - up to 3 attempts with 300 ms / 600 ms backoff, never retrying while the circuit is open,
   - circuit opens after 3 consecutive failures, stays open 30 s, then allows one trial call.
     Its state is kept in `sessionStorage`, so it survives page navigation.
3. The UI shows the connection state (`connected`, `retrying…`, `offline — showing saved
   orders`, `offline — next try in Ns`).

## Consequences

- Measured on v3: orders visible after ~1 ms in all three modes; a hanging restaurant is given
  up on after ~6.9 s in the background; while the circuit is open, page loads make **zero**
  calls to the restaurant.
- **Availability over freshness:** the courier may briefly see a list without the newest
  orders. This is acceptable because claimed orders are the courier's own work and new orders
  arrive within one poll once the restaurant recovers.
- `OrderSyncService` lost its retry code (it only translates and stores tickets), which made
  it simpler and let us test resilience separately from syncing.
- Thresholds (2 s / 3 failures / 30 s) are guesses for a demo; a real deployment should tune
  them from the restaurant's latency data.
