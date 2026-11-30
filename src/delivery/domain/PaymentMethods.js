/**
 * DELIVERY context — domain.
 *
 * STRATEGY pattern (behavioral).
 * How an order is settled at the door depends on the payment method.
 * Each method is an interchangeable strategy with the same interface:
 *   code, label, confirmLabel, icon, collectsAtDoor, settle(order) -> settlement record
 *
 * The UI builds the payment buttons, badges and history filters from the
 * registry, so adding a method (e.g. meal voucher) means adding one class here
 * and registering it: no page has to change (Open/Closed Principle).
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;

  class PaymentMethod {
    constructor({ code, label, confirmLabel, icon, collectsAtDoor }) {
      Object.assign(this, { code, label, confirmLabel, icon, collectsAtDoor });
      Object.freeze(this);
    }
    /** Returns what the courier collected for this order. */
    settle(order) {
      return {
        method: this.code,
        collectedAtDoor: this.collectsAtDoor ? order.total : 0,
      };
    }
  }

  class CashPayment extends PaymentMethod {
    constructor() {
      super({ code: 'cash', label: 'Cash', confirmLabel: 'Cash', icon: '💵', collectsAtDoor: true });
    }
  }

  class CardAtDoorPayment extends PaymentMethod {
    constructor() {
      super({ code: 'card', label: 'Credit Card at Door', confirmLabel: 'Credit Card at Door', icon: '💳', collectsAtDoor: true });
    }
  }

  class OnlinePayment extends PaymentMethod {
    constructor() {
      super({ code: 'online', label: 'Online Payment', confirmLabel: 'Already Paid Online', icon: '✅', collectsAtDoor: false });
    }
  }

  class PaymentMethodRegistry {
    constructor(methods) {
      this._byCode = new Map(methods.map((m) => [m.code, m]));
    }
    get(code) {
      const method = this._byCode.get(code);
      if (!method) throw new DomainError(`Unknown payment method "${code}".`);
      return method;
    }
    find(code) {
      return this._byCode.get(code) || null;
    }
    all() {
      return [...this._byCode.values()];
    }
  }

  CMS.delivery = CMS.delivery || {};
  CMS.delivery.payments = {
    PaymentMethod,
    CashPayment,
    CardAtDoorPayment,
    OnlinePayment,
    PaymentMethodRegistry,
    createDefaultRegistry: () =>
      new PaymentMethodRegistry([new CashPayment(), new CardAtDoorPayment(), new OnlinePayment()]),
  };
})(window.CMS = window.CMS || {});
