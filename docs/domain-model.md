# Domain model

## Ubiquitous language

| Term | Meaning |
|---|---|
| **Courier** | A delivery person with an account. Identified by id, shown by name. |
| **Order** | One delivery job for one customer, with items, a total and an expected payment method. |
| **Claim** | The first courier who acts on an order becomes its assigned courier. Others can only view it. |
| **Order state** | Awaiting → Ready → On the Way → Delivered → Closed. |
| **Settlement** | How the courier actually got paid at the door (cash, card at door, or already paid online). Closes the order. |
| **Package history** | Closed orders, filterable by date, courier and payment method. |
| **Ticket** | The *restaurant's* word for an order, in the restaurant's own format. |

## Bounded contexts

```mermaid
flowchart LR
    subgraph R["Restaurant context (upstream, external)"]
        T["Ticket<br/>ref, client, lines, payment_type"]
    end
    subgraph D["Delivery context (core)"]
        O["Order (aggregate root)"]
        S["OrderState: Awaiting/Ready/OnTheWay/Delivered/Closed"]
        P["PaymentMethod: Cash/CardAtDoor/Online"]
        O --> S
        O --> P
    end
    subgraph I["Identity context (generic)"]
        C["Courier account / session"]
    end
    T -- "Anti-corruption layer<br/>RestaurantTranslator" --> O
    C -- "courier {id, name}" --> O
```

- **Delivery (core domain).** Everything the app exists for: claiming, the lifecycle and
  settlement. Code: `src/delivery/`.
- **Restaurant (upstream, supporting).** The restaurant owns orders before they reach us and
  speaks its own language (`ref`, `client.full_name`, `lines`, `PREPAID_ONLINE`). We do not
  control it. Code: `src/restaurant/`.
- **Identity (generic subdomain).** Accounts, sign-in and the current session. Code:
  `src/identity/`.

### Boundaries

- **Restaurant → Delivery:** an **anti-corruption layer** (`RestaurantTranslator`) converts a
  ticket into a Delivery `Order` through `OrderFactory.create`. No restaurant field names exist
  inside `src/delivery/`. If the restaurant renames `addr` to `address`, one file changes.
- **Identity → Delivery:** Delivery only receives a small `{ id, name }` courier value. It
  never sees usernames or passwords, and Identity knows nothing about orders.

## Order aggregate: invariants

`Order` is the only object that changes an order. It guarantees:

1. A new order always starts as **Awaiting** (enforced by `OrderFactory.create`).
2. An order has at least one item, a customer name and an address, and valid quantities and prices.
3. Only the assigned courier can advance or settle it; the first courier to act claims it.
4. Steps cannot be skipped or repeated (the current State decides the next one).
5. Payment can only be confirmed after **Delivered**; that closes the order for good.
6. A closed order is never re-created by a later restaurant sync (the repository remembers its id).
