(function (CMS) {
  'use strict';

  const ui = CMS.ui;
  const { OrderStates } = CMS.delivery;

  const STEP_LABELS = { new: 'Order Received', ready: 'Ready for Pickup', otw: 'On the Way', delivered: 'Delivered' };
  /** Button colour per state: grey -> blue -> orange (presentation concern, not domain). */
  const ACTION_BUTTON_CLASS = { new: 'btn-secondary', ready: 'btn-blue', otw: 'btn-orange' };

  document.addEventListener('DOMContentLoaded', () => {
    const courier = ui.requireCourier();
    if (!courier) return;
    ui.mountNav(courier);

    const { delivery, events } = CMS.app;
    const orderId = new URLSearchParams(window.location.search).get('id');
    const $ = (id) => document.getElementById(id);

    $('backBtn').addEventListener('click', () => { window.location.href = 'orders.html'; });

    function stepsHtml(order) {
      const current = OrderStates.FLOW.indexOf(order.status);
      return OrderStates.FLOW.map((code, i) => {
        const cls = i < current ? 'done' : i === current ? 'active' : '';
        return `<div class="status-step ${cls}"><div class="step-dot"></div>${STEP_LABELS[code]}</div>`;
      }).join('');
    }

    function actionHtml(order) {
      if (!order.canBeActedOnBy(courier.id)) {
        return `<div class="locked-note">This order is assigned to <strong>${ui.escape(order.courier.name)}</strong></div>`;
      }
      if (order.state.canTakePayment) {
        return `<button class="btn btn-green btn-full btn-lg" id="paymentBtn">Confirm Payment</button>`;
      }
      return `<button class="btn ${ACTION_BUTTON_CLASS[order.status]} btn-full btn-lg" id="mainActionBtn">${ui.escape(order.state.actionLabel)}</button>`;
    }

    function render() {
      let order;
      try {
        order = delivery.order(orderId);
      } catch (err) {
        window.location.replace('orders.html');
        return;
      }
      if (!order.isActive) {
        window.location.replace('orders.html');
        return;
      }

      $('orderNumber').textContent = order.orderNumber;
      $('statusBadge').outerHTML = ui.statusBadge(order.state).replace('<span ', '<span id="statusBadge" ');
      $('custName').textContent = order.customer.name;
      $('custPhone').textContent = order.customer.phone || '—';
      $('custAddress').textContent = order.customer.address;
      $('custPayment').innerHTML = ui.paymentBadge(order.expectedPayment);
      $('orderTime').textContent = `${ui.formatDate(order.createdAt)} ${ui.formatTime(order.createdAt)}`;

      $('itemsBody').innerHTML = order.items.map((item) => `
        <tr>
          <td>${ui.escape(item.name)}</td>
          <td class="text-right">${item.qty}</td>
          <td class="text-right">${ui.money(item.price)}</td>
          <td class="text-right">${ui.money(item.qty * item.price)}</td>
        </tr>`).join('');
      $('orderTotal').textContent = ui.money(order.total);

      const assignedEl = $('assignedCourier');
      if (order.courier) {
        assignedEl.querySelector('span').textContent = order.courier.name + (order.isAssignedTo(courier.id) ? ' (you)' : '');
        assignedEl.style.display = 'block';
      } else {
        assignedEl.style.display = 'none';
      }

      $('statusSteps').innerHTML = stepsHtml(order);
      $('actionBtnGroup').innerHTML = actionHtml(order);

      const mainBtn = $('mainActionBtn');
      if (mainBtn) mainBtn.addEventListener('click', () => ui.attempt(() => delivery.advance(order.id, courier)));
      const payBtn = $('paymentBtn');
      if (payBtn) payBtn.addEventListener('click', () => showPaymentModal(order));
    }

    function showPaymentModal(order) {
      const overlay = document.createElement('div');
      overlay.className = 'payment-overlay';
      const buttons = delivery.paymentMethods().map((method) => `
        <button class="btn ${method.collectsAtDoor ? 'btn-secondary' : 'btn-green'} btn-full btn-lg" data-method="${ui.escape(method.code)}">
          ${method.icon} ${ui.escape(method.confirmLabel)}
        </button>`).join('');
      overlay.innerHTML = `
        <div class="payment-modal" role="dialog" aria-modal="true" aria-labelledby="payTitle">
          <h2 id="payTitle">Payment Confirmation</h2>
          <p>How was this order paid? Expected: ${ui.escape(delivery.paymentMethod(order.expectedPayment)?.label || order.expectedPayment)}</p>
          <div class="payment-options">${buttons}</div>
        </div>`;
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) { overlay.remove(); return; }
        const btn = e.target.closest('[data-method]');
        if (!btn) return;
        const closed = ui.attempt(() => delivery.settle(order.id, courier, btn.dataset.method));
        if (closed) window.location.href = 'orders.html';
        else overlay.remove();
      });
      document.body.appendChild(overlay);
    }

    events.subscribe('order.updated', render);
    events.subscribe('orders.changed', render);
    render();
  });
})(window.CMS);
