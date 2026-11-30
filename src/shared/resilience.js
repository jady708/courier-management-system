/**
 * Resilience patterns for calls to external systems:
 *   - withTimeout:    a call that does not answer in time counts as failed,
 *   - retry:          transient failures are retried with exponential backoff,
 *   - CircuitBreaker: after repeated failures, stop calling for a cool-down period.
 */
(function (CMS) {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  class TimeoutError extends Error {
    constructor(ms) {
      super(`No answer within ${ms} ms`);
      this.name = 'TimeoutError';
    }
  }

  class CircuitOpenError extends Error {
    constructor(retryAt) {
      super('Circuit is open: call skipped');
      this.name = 'CircuitOpenError';
      this.retryAt = retryAt;
    }
  }

  /** TIMEOUT: rejects with TimeoutError if fn() has not settled within `ms`. */
  function withTimeout(fn, ms) {
    let timer;
    return Promise.race([
      Promise.resolve().then(fn),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new TimeoutError(ms)), ms); }),
    ]).finally(() => clearTimeout(timer));
  }

  /**
   * RETRY with exponential backoff.
   * Calls fn() up to `attempts` times, waiting baseDelayMs, 2x, 4x ... between tries.
   * `shouldRetry(err)` can stop early (e.g. no point retrying while a circuit is open).
   */
  async function retry(fn, { attempts = 3, baseDelayMs = 300, onRetry = () => {}, shouldRetry = () => true } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        if (attempt === attempts || !shouldRetry(err)) break;
        onRetry(attempt, err);
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  }

  /**
   * CIRCUIT BREAKER.
   *   CLOSED    -> calls go through; `failureThreshold` failures in a row -> OPEN
   *   OPEN      -> calls fail immediately with CircuitOpenError for `cooldownMs`
   *   HALF_OPEN -> after the cool-down, one trial call: success -> CLOSED, failure -> OPEN
   * State is kept in a key-value store so it survives navigating between pages.
   */
  class CircuitBreaker {
    constructor({ failureThreshold = 3, cooldownMs = 30000, store = null, key = 'circuit', now = () => Date.now() } = {}) {
      this._threshold = failureThreshold;
      this._cooldownMs = cooldownMs;
      this._store = store;
      this._key = key;
      this._now = now;
      this._data = (store && store.read(key, null)) || { failures: 0, openedAt: null };
    }

    get state() {
      if (this._data.openedAt === null) return 'CLOSED';
      return this._now() - this._data.openedAt >= this._cooldownMs ? 'HALF_OPEN' : 'OPEN';
    }

    get retryAt() {
      return this._data.openedAt === null ? null : this._data.openedAt + this._cooldownMs;
    }

    async call(fn) {
      if (this.state === 'OPEN') throw new CircuitOpenError(this.retryAt);
      try {
        const result = await fn();
        this._update({ failures: 0, openedAt: null });
        return result;
      } catch (err) {
        const failures = this._data.failures + 1;
        const shouldOpen = this.state === 'HALF_OPEN' || failures >= this._threshold;
        this._update({ failures, openedAt: shouldOpen ? this._now() : this._data.openedAt });
        throw err;
      }
    }

    reset() {
      this._update({ failures: 0, openedAt: null });
    }

    _update(data) {
      this._data = data;
      if (this._store) this._store.write(this._key, data);
    }
  }

  CMS.shared = CMS.shared || {};
  CMS.shared.resilience = { sleep, retry, withTimeout, CircuitBreaker, TimeoutError, CircuitOpenError };
})(window.CMS = window.CMS || {});
