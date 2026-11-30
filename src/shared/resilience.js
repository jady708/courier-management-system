/**
 * Resilience helpers for calls to external systems.
 */
(function (CMS) {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * RETRY with exponential backoff.
   * Calls fn() up to `attempts` times, waiting baseDelayMs, 2x, 4x ... between tries.
   */
  async function retry(fn, { attempts = 3, baseDelayMs = 300, onRetry = () => {} } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        if (attempt < attempts) {
          onRetry(attempt, err);
          await sleep(baseDelayMs * 2 ** (attempt - 1));
        }
      }
    }
    throw lastError;
  }

  CMS.shared = CMS.shared || {};
  CMS.shared.resilience = { sleep, retry };
})(window.CMS = window.CMS || {});
