/**
 * RESTAURANT context — external system (simulated).
 *
 * There is no real restaurant, so this class plays the restaurant's order API.
 * It deliberately speaks the restaurant's own language (tickets, "ref", "client",
 * "lines", payment_type codes), which differs from our Delivery model, and it
 * behaves like a real network service: random latency and failures.
 *
 * Modes (choose with ?restaurant=<mode> in the URL, remembered for the tab):
 *   normal  20% of calls fail          (default)
 *   ok      never fails
 *   flaky   50% of calls fail
 *   down    every call fails
 *   hang    calls never answer
 */
(function (CMS) {
  'use strict';

  const { ExternalServiceError } = CMS.shared.errors;
  const { sleep } = CMS.shared.resilience;

  const MODES = {
    normal: { failureRate: 0.2, latency: [200, 600] },
    ok: { failureRate: 0, latency: [150, 400] },
    flaky: { failureRate: 0.5, latency: [200, 700] },
    down: { failureRate: 1, latency: [400, 700] },
    hang: { hang: true },
  };

  /** Today's date at hh:mm, so the demo orders always look recent. */
  function todayAt(hours, minutes) {
    const d = new Date();
    d.setHours(hours, minutes, 0, 0);
    return d.toISOString();
  }

  function openTickets() {
    return [
      {
        ref: '10041', placed_at: todayAt(8, 5), payment_type: 'CASH',
        client: { full_name: 'John Doe', tel: '+1 555-0101', addr: '12 Oak Street, Apt 3B' },
        lines: [{ product: 'Margherita Pizza', quantity: 1, unit_price: 12.99 }, { product: 'Garlic Bread', quantity: 2, unit_price: 3.5 }],
      },
      {
        ref: '10042', placed_at: todayAt(8, 20), payment_type: 'PREPAID_ONLINE',
        client: { full_name: 'Jane Smith', tel: '+1 555-0102', addr: '45 Maple Ave' },
        lines: [{ product: 'Cheeseburger', quantity: 2, unit_price: 8.99 }, { product: 'Fries', quantity: 2, unit_price: 3.0 }, { product: 'Cola', quantity: 2, unit_price: 2.5 }],
      },
      {
        ref: '10043', placed_at: todayAt(8, 45), payment_type: 'CARD_ON_DELIVERY',
        client: { full_name: 'Mike Johnson', tel: '+1 555-0103', addr: '78 Pine Road, Floor 2' },
        lines: [{ product: 'Sushi Platter (12 pcs)', quantity: 1, unit_price: 22.0 }, { product: 'Miso Soup', quantity: 2, unit_price: 3.0 }],
      },
      {
        ref: '10044', placed_at: todayAt(9, 10), payment_type: 'CASH',
        client: { full_name: 'Lisa Brown', tel: '+1 555-0104', addr: '9 Elm Court' },
        lines: [{ product: 'Chicken Shawarma', quantity: 3, unit_price: 9.5 }, { product: 'Hummus & Pita', quantity: 1, unit_price: 5.0 }],
      },
      {
        ref: '10045', placed_at: todayAt(9, 30), payment_type: 'PREPAID_ONLINE',
        client: { full_name: 'Carlos Ruiz', tel: '+1 555-0105', addr: '33 Cedar Blvd, Unit 7' },
        lines: [{ product: 'Pepperoni Pizza', quantity: 1, unit_price: 14.99 }, { product: 'Caesar Salad', quantity: 1, unit_price: 7.5 }],
      },
      {
        ref: '10046', placed_at: todayAt(9, 55), payment_type: 'CARD_ON_DELIVERY',
        client: { full_name: 'Amira Hassan', tel: '+1 555-0106', addr: '21 Birch Lane, Suite 4' },
        lines: [{ product: 'Falafel Wrap', quantity: 2, unit_price: 8.0 }, { product: 'Tabbouleh', quantity: 1, unit_price: 4.5 }, { product: 'Lemonade', quantity: 2, unit_price: 3.0 }],
      },
    ];
  }

  class SimulatedRestaurantApi {
    constructor({ mode = 'normal', random = Math.random } = {}) {
      this.mode = MODES[mode] ? mode : 'normal';
      this._config = MODES[this.mode];
      this._random = random;
    }

    /** GET /tickets?status=open : resolves with the restaurant's open tickets. */
    async fetchOpenTickets() {
      if (this._config.hang) return new Promise(() => {});
      const [min, max] = this._config.latency;
      await sleep(min + this._random() * (max - min));
      if (this._random() < this._config.failureRate) {
        throw new ExternalServiceError('Restaurant API responded 503 Service Unavailable');
      }
      return openTickets();
    }
  }

  CMS.restaurant = CMS.restaurant || {};
  CMS.restaurant.SimulatedRestaurantApi = SimulatedRestaurantApi;
  CMS.restaurant.SimulatedRestaurantApi.MODES = Object.keys(MODES);
})(window.CMS = window.CMS || {});
