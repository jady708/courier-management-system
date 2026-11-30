(function (CMS) {
  'use strict';

  const ui = CMS.ui;
  const SYNC_INTERVAL_MS = 20000;

  const CONNECTION_TEXT = {
    syncing: 'Restaurant: syncing…',
    retrying: 'Restaurant: retrying…',
    online: 'Restaurant: connected',
    offline: 'Restaurant: offline — showing saved orders',
  };

  document.addEventListener('DOMContentLoaded', () => {
    const courier = ui.requireCourier();
    if (!courier) return;
    ui.mountNav(courier);

    const { delivery, sync, events } = CMS.app;
    const listEl = document.getElementById('ordersList');
    const countEl = document.getElementById('orderCount');
    const searchEl = document.getElementById('searchInput');
    const connEl = document.getElementById('restaurantStatus');
    const pageOpenedAt = performance.now();
    let firstRenderLogged = false;

    function cardHtml(order) {
      const courierTag = order.courier
        ? `<div class="order-courier-tag">Courier: <span>${ui.escape(order.courier.name)}${order.isAssignedTo(courier.id) ? ' (you)' : ''}</span></div>`
        : '';
      return `
        <div class="order-card status-${order.status}" data-id="${ui.escape(order.id)}" tabindex="0" role="button">
          <div>
            <div class="order-number">${ui.escape(order.orderNumber)}</div>
            <div class="order-time">${ui.formatTime(order.createdAt)}</div>
          </div>
          <div class="order-customer">
            <div class="order-customer-name">${ui.escape(order.customer.name)}</div>
            ${courierTag}
          </div>
          <div class="order-badges">
            ${ui.paymentBadge(order.expectedPayment)}
            ${ui.statusBadge(order.state)}
          </div>
          <div class="order-meta">
            <div class="order-total">${ui.money(order.total)}</div>
            <div class="order-time">${ui.formatDate(order.createdAt)}</div>
          </div>
        </div>`;
    }

    function render() {
      const orders = delivery.activeOrders(searchEl.value);
      countEl.textContent = orders.length;
      listEl.innerHTML = orders.length
        ? orders.map(cardHtml).join('')
        : `<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-text">No orders found</div></div>`;
      if (!firstRenderLogged) {
        firstRenderLogged = true;
        console.info(`[perf] orders visible after ${Math.round(performance.now() - pageOpenedAt)} ms`);
      }
    }

    function renderConnection({ state, retryAt }) {
      connEl.className = `conn-chip conn-${state}`;
      if (state === 'paused') {
        const seconds = Math.max(1, Math.ceil((retryAt - Date.now()) / 1000));
        connEl.textContent = `Restaurant: offline — next try in ${seconds}s`;
      } else {
        connEl.textContent = CONNECTION_TEXT[state] || state;
      }
    }

    listEl.addEventListener('click', (e) => {
      const card = e.target.closest('.order-card');
      if (card) window.location.href = `order-detail.html?id=${encodeURIComponent(card.dataset.id)}`;
    });
    listEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('order-card')) e.target.click();
    });
    searchEl.addEventListener('input', render);
    document.getElementById('historyBtn').addEventListener('click', () => { window.location.href = 'history.html'; });

    events.subscribe('restaurant.status', renderConnection);
    ['orders.synced', 'orders.changed', 'order.updated', 'order.closed'].forEach((type) => events.subscribe(type, render));

    // Cache-first: show the orders we already have immediately, then sync with the
    // restaurant in the background; new orders appear through the "orders.synced" event.
    render();
    sync.sync();
    setInterval(() => sync.sync(), SYNC_INTERVAL_MS);
  });
})(window.CMS);
