# Quality attribute evaluation: availability of the order list

## Scenario

| Part | Value |
|---|---|
| **Source** | The restaurant's order API |
| **Stimulus** | The API fails every request (HTTP 503) or stops answering (hangs) |
| **Environment** | During service; the courier already has orders saved on the device |
| **Artifact** | Orders page and the restaurant sync |
| **Response** | Saved orders are shown, the courier can keep advancing them, the app tells the courier the restaurant is offline and keeps trying without flooding the restaurant |
| **Response measure** | Saved orders visible **≤ 1 s** after opening the page; courier actions still work; while the restaurant is down, no more than 3 calls per 30 s |

## How it was measured

The simulated restaurant has failure modes, selected with a URL parameter:
`orders.html?restaurant=ok | down | hang`. The orders page logs
`[perf] orders visible after N ms` to the browser console on its first render.
DOM snapshots every 0.5 s were taken with the browser's developer tools on 2026-11-30, with
5 saved orders on the device.

## Results

| Restaurant mode | v2 (commit `ecbbcb8`) | v3 (commit `4286e46`) |
|---|---|---|
| `ok` | 0.16–0.29 s ✅ | ~0.001 s ✅ |
| `down` | 2.6–3.1 s blank screen ❌ | ~0.001 s ✅, offline shown after ~4 s |
| `hang` | **never**, still "Loading…" after 30 s ❌ | ~0.001 s ✅, gives up after ~6.9 s in background |
| Calls while down (per 30 s) | 3 per 20 s poll (+3 per page load) ❌ | 3, then 0 while circuit is open ✅ |
| Can the courier advance an order while the restaurant hangs? | No (no list to click) ❌ | Yes, verified: #10043 → Ready ✅ |

**Finding:** v2 failed the scenario. The orders page waited for the restaurant before rendering,
the call had no timeout, and each poll retried a service that was already down.

## Refactor (v3)

See [ADR-0003](adr/0003-cache-first-with-circuit-breaker.md):
cache-first rendering in `ui/ordersPage.js`, and the `ResilientRestaurantClient` decorator
(timeout 2 s, 3 attempts with backoff, circuit breaker opening after 3 failures for 30 s,
persisted across pages). Unit tests cover the timeout, the breaker states, and the decorator
on a hanging restaurant.
