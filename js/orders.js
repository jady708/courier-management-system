function statusClass(status) {
  return { new: 'status-new', ready: 'status-ready', otw: 'status-otw', delivered: 'status-delivered' }[status] || 'status-new';
}

function statusBadgeClass(status) {
  return { new: 'badge-new', ready: 'badge-ready', otw: 'badge-otw', delivered: 'badge-delivered' }[status] || 'badge-new';
}

function statusLabel(status) {
  return { new: 'Awaiting', ready: 'Ready', otw: 'On the Way', delivered: 'Delivered' }[status] || status;
}

function payBadgeClass(payment) {
  return { cash: 'pay-cash', online: 'pay-online', card: 'pay-card' }[payment] || 'pay-cash';
}

function renderOrders(filter) {
  const session = getSession();
  let orders = getOrders().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  if (filter && filter.trim()) {
    const q = filter.toLowerCase();
    orders = orders.filter(o =>
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone.includes(q)
    );
  }

  const list = document.getElementById('ordersList');
  const countEl = document.getElementById('orderCount');
  countEl.textContent = orders.length;

  if (orders.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-text">No orders found</div>
      </div>`;
    return;
  }

  list.innerHTML = orders.map(order => {
    const isMine = order.courierId === session.id;
    const courierTag = order.courierName
      ? `<div class="order-courier-tag">Courier: <span>${order.courierName}</span></div>`
      : '';

    return `
      <div class="order-card ${statusClass(order.status)}" onclick="openOrder('${order.id}')">
        <div>
          <div class="order-number">${order.orderNumber}</div>
          <div style="font-size:11px; color:#9CA3AF; margin-top:2px;">${formatTime(order.createdAt)}</div>
        </div>
        <div class="order-customer">
          <div class="order-customer-name">${order.customer.name}</div>
          ${courierTag}
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="payment-badge ${payBadgeClass(order.payment)}">${paymentLabel(order.payment)}</span>
          <span class="status-badge ${statusBadgeClass(order.status)}">${statusLabel(order.status)}</span>
        </div>
        <div class="order-meta">
          <div class="order-total">$${getOrderTotal(order)}</div>
          <div class="order-time">${formatDate(order.createdAt)}</div>
        </div>
      </div>`;
  }).join('');
}

function openOrder(id) {
  window.location.href = `order-detail.html?id=${id}`;
}

document.addEventListener('DOMContentLoaded', function() {
  initData();
  requireAuth();

  const session = getSession();
  document.getElementById('courierName').textContent = session.name;

  renderOrders('');

  document.getElementById('searchInput').addEventListener('input', function() {
    renderOrders(this.value);
  });

  document.getElementById('logoutBtn').addEventListener('click', logout);
  document.getElementById('historyBtn').addEventListener('click', function() {
    window.location.href = 'history.html';
  });
});
