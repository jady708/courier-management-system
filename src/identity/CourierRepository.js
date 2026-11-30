/**
 * IDENTITY context — infrastructure.
 * Courier accounts. In a real system this would be an identity provider;
 * here the accounts are seeded in memory (college demo, no server).
 */
(function (CMS) {
  'use strict';

  const SEED_COURIERS = [
    { id: 'c1', username: 'mehmet', name: 'Mehmet', password: '1234' },
    { id: 'c2', username: 'ayse', name: 'Ayşe', password: '1234' },
    { id: 'c3', username: 'emre', name: 'Emre', password: '1234' },
    { id: 'c4', username: 'zeynep', name: 'Zeynep', password: '1234' },
    { id: 'c5', username: 'burak', name: 'Burak', password: '1234' },
  ];

  /** Public view of a courier: never exposes the password. */
  const toPublic = ({ id, username, name }) => ({ id, username, name });

  class CourierRepository {
    constructor(accounts = SEED_COURIERS) {
      this._accounts = accounts;
    }
    findCredentials(username) {
      const key = String(username || '').trim().toLowerCase();
      return this._accounts.find((c) => c.username === key) || null;
    }
    all() {
      return this._accounts.map(toPublic);
    }
  }

  CMS.identity = CMS.identity || {};
  CMS.identity.CourierRepository = CourierRepository;
  CMS.identity.toPublicCourier = toPublic;
})(window.CMS = window.CMS || {});
