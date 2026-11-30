/**
 * DELIVERY context — domain.
 *
 * STATE pattern (behavioral).
 * Each lifecycle step of a delivery is its own class that knows:
 *   - its label,
 *   - the label of the action that moves it forward,
 *   - which state comes next,
 *   - whether payment can be confirmed.
 *
 *   Awaiting --Mark as Ready--> Ready --On the Way--> OnTheWay --Mark Delivered--> Delivered --payment--> Closed
 *
 * Adding a step (e.g. "Picked up") means adding one class and changing one
 * `next()`; no if/else chains elsewhere have to change.
 * State objects hold no per-order data, so one shared instance per state is enough.
 */
(function (CMS) {
  'use strict';

  const { DomainError } = CMS.shared.errors;

  class OrderState {
    get code() { throw new Error('abstract'); }
    get label() { throw new Error('abstract'); }
    /** Text of the button that advances to the next state (null = none). */
    get actionLabel() { return null; }
    get canTakePayment() { return false; }
    get isActive() { return true; }
    next() {
      throw new DomainError(`An order that is "${this.label}" cannot move forward.`);
    }
  }

  class AwaitingState extends OrderState {
    get code() { return 'new'; }
    get label() { return 'Awaiting'; }
    get actionLabel() { return 'Mark as Ready'; }
    next() { return STATES.ready; }
  }

  class ReadyState extends OrderState {
    get code() { return 'ready'; }
    get label() { return 'Ready'; }
    get actionLabel() { return 'On the Way'; }
    next() { return STATES.otw; }
  }

  class OnTheWayState extends OrderState {
    get code() { return 'otw'; }
    get label() { return 'On the Way'; }
    get actionLabel() { return 'Mark Delivered'; }
    next() { return STATES.delivered; }
  }

  class DeliveredState extends OrderState {
    get code() { return 'delivered'; }
    get label() { return 'Delivered'; }
    get canTakePayment() { return true; }
  }

  class ClosedState extends OrderState {
    get code() { return 'closed'; }
    get label() { return 'Closed'; }
    get isActive() { return false; }
  }

  const STATES = Object.freeze({
    new: new AwaitingState(),
    ready: new ReadyState(),
    otw: new OnTheWayState(),
    delivered: new DeliveredState(),
    closed: new ClosedState(),
  });

  /** The visible progress steps, in order (Closed is not shown as a step). */
  const FLOW = Object.freeze(['new', 'ready', 'otw', 'delivered']);

  CMS.delivery = CMS.delivery || {};
  CMS.delivery.OrderStates = {
    initial: () => STATES.new,
    get(code) {
      const state = STATES[code];
      if (!state) throw new DomainError(`Unknown order status "${code}".`);
      return state;
    },
    FLOW,
    OrderState,
  };
})(window.CMS = window.CMS || {});
