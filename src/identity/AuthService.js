/**
 * IDENTITY context — application service.
 * Signs couriers in and out and remembers who is signed in.
 * Depends on abstractions (a courier repository and a key-value store),
 * not on localStorage directly.
 */
(function (CMS) {
  'use strict';

  const SESSION_KEY = 'cms.session';

  class AuthService {
    constructor(courierRepository, store) {
      this._couriers = courierRepository;
      this._store = store;
    }

    /** Returns the signed-in courier, or null if the credentials are wrong. */
    login(username, password) {
      const account = this._couriers.findCredentials(username);
      if (!account || account.password !== password) return null;
      const courier = CMS.identity.toPublicCourier(account);
      this._store.write(SESSION_KEY, courier);
      return courier;
    }

    logout() {
      this._store.remove(SESSION_KEY);
    }

    currentCourier() {
      return this._store.read(SESSION_KEY, null);
    }
  }

  CMS.identity = CMS.identity || {};
  CMS.identity.AuthService = AuthService;
})(window.CMS = window.CMS || {});
