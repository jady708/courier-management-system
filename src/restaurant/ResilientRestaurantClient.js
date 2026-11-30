/**
 * RESTAURANT context — infrastructure.
 *
 * DECORATOR pattern (structural).
 * Wraps any restaurant client and exposes the SAME interface
 * (fetchOpenTickets), adding resilience around every call:
 *
 *   retry( circuitBreaker( timeout( restaurant.fetchOpenTickets() ) ) )
 *
 *   - timeout: a hanging restaurant counts as a failure after `timeoutMs`,
 *   - circuit breaker: after `failureThreshold` failures in a row, stop calling
 *     the restaurant for `cooldownMs` (fail fast instead of hammering it),
 *   - retry: transient failures are retried with backoff, but never while the
 *     circuit is open.
 *
 * OrderSyncService does not know any of this exists; the decorator is added
 * in the composition root (bootstrap.js).
 */
(function (CMS) {
  'use strict';

  const { retry, withTimeout, CircuitBreaker, CircuitOpenError } = CMS.shared.resilience;

  class ResilientRestaurantClient {
    constructor(inner, { timeoutMs = 2000, attempts = 3, baseDelayMs = 300, breaker = new CircuitBreaker(), onRetry = () => {} } = {}) {
      this._inner = inner;
      this._timeoutMs = timeoutMs;
      this._attempts = attempts;
      this._baseDelayMs = baseDelayMs;
      this._onRetry = onRetry;
      this.breaker = breaker;
    }

    fetchOpenTickets() {
      return retry(
        () => this.breaker.call(() => withTimeout(() => this._inner.fetchOpenTickets(), this._timeoutMs)),
        {
          attempts: this._attempts,
          baseDelayMs: this._baseDelayMs,
          onRetry: this._onRetry,
          shouldRetry: (err) => !(err instanceof CircuitOpenError),
        },
      );
    }
  }

  CMS.restaurant = CMS.restaurant || {};
  CMS.restaurant.ResilientRestaurantClient = ResilientRestaurantClient;
})(window.CMS = window.CMS || {});
