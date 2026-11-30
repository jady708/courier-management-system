/**
 * Shared kernel: error types used across bounded contexts.
 */
(function (CMS) {
  'use strict';

  /** A business rule was violated (e.g. advancing a closed order). */
  class DomainError extends Error {
    constructor(message) {
      super(message);
      this.name = 'DomainError';
    }
  }

  /** A call to an external system (the restaurant) failed. */
  class ExternalServiceError extends Error {
    constructor(message) {
      super(message);
      this.name = 'ExternalServiceError';
    }
  }

  CMS.shared = CMS.shared || {};
  CMS.shared.errors = { DomainError, ExternalServiceError };
})(window.CMS = window.CMS || {});
