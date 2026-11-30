(function (CMS) {
  'use strict';

  const ui = CMS.ui;

  const toLocalInput = (date) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  document.addEventListener('DOMContentLoaded', () => {
    const courier = ui.requireCourier();
    if (!courier) return;
    ui.mountNav(courier);

    const { delivery, couriers } = CMS.app;
    const $ = (id) => document.getElementById(id);

    $('backBtn').addEventListener('click', () => { window.location.href = 'orders.html'; });

    // Filter options come from the courier list and the payment-method registry (no hard-coded lists).
    $('courierFilter').innerHTML = '<option value="">All couriers</option>' +
      couriers.all().map((c) => `<option value="${ui.escape(c.id)}">${ui.escape(c.name)}</option>`).join('');
    $('paymentFilter').innerHTML = '<option value="">All payments</option>' +
      delivery.paymentMethods().map((m) => `<option value="${ui.escape(m.code)}">${ui.escape(m.label)}</option>`).join('');

    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 0, 0);
    $('dateFrom').value = toLocalInput(startOfDay);
    $('dateTo').value = toLocalInput(endOfDay);

    function cardHtml(order) {
      return `
        <div class="history-card">
          <div>
            <div class="order-number">${ui.escape(order.orderNumber)}</div>
            <div class="order-time">${ui.formatDate(order.closedAt)} ${ui.formatTime(order.closedAt)}</div>
          </div>
          <div class="order-customer">
            <div class="order-customer-name">${ui.escape(order.customer.name)}</div>
            <div class="order-courier-tag">${ui.escape(order.customer.address)}</div>
          </div>
          <div class="order-badges">
            <span class="order-courier-tag">👤 ${ui.escape(order.courier.name)}</span>
            ${ui.paymentBadge(order.settlement.method)}
            <span class="completed-badge">✓ Delivered</span>
          </div>
          <div class="order-meta">
            <div class="order-total">${ui.money(order.total)}</div>
          </div>
        </div>`;
    }

    function render() {
      const from = $('dateFrom').value ? new Date($('dateFrom').value) : null;
      const to = $('dateTo').value ? new Date($('dateTo').value) : null;
      if (to) to.setSeconds(59, 999);
      const orders = delivery.history({ from, to, courierId: $('courierFilter').value, paymentCode: $('paymentFilter').value });
      $('historyCount').textContent = `${orders.length} record${orders.length === 1 ? '' : 's'}`;
      $('historyList').innerHTML = orders.length
        ? orders.map(cardHtml).join('')
        : `<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-text">No completed orders found</div></div>`;
    }

    $('searchBtn').addEventListener('click', render);
    render();
  });
})(window.CMS);
