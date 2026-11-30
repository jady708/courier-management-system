document.addEventListener('DOMContentLoaded', function() {
  initData();
  requireAuth();

  const session = getSession();
  document.getElementById('courierName').textContent = session.name;
  document.getElementById('logoutBtn').addEventListener('click', logout);
  document.getElementById('backBtn').addEventListener('click', () => {
    window.location.href = 'orders.html';
  });

  // Set default date range to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('dateFrom').value = today + 'T00:00';
  document.getElementById('dateTo').value   = today + 'T23:59';

  document.getElementById('searchBtn').addEventListener('click', renderHistory);
  renderHistory();
});

function renderHistory() {
  const from    = new Date(document.getElementById('dateFrom').value);
  const to      = new Date(document.getElementById('dateTo').value);
  const courier = document.getElementById('courierFilter').value;
  const payment = document.getElementById('paymentFilter').value;

  let history = getHistory();

  history = history.filter(o => {
    const d = new Date(o.completedAt);
    if (d < from || d > to) return false;
    if (courier && o.courierId !== courier) return false;
    if (payment && o.paymentMethod !== payment) return false;
    return true;
  });

  history.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

  const list = document.getElementById('historyList');
  const countEl = document.getElementById('historyCount');
  countEl.textContent = history.length + ' record' + (history.length !== 1 ? 's' : '');

  if (history.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-text">No completed orders found</div>
      </div>`;
    return;
  }

  list.innerHTML = history.map(order => `
    <div class="history-card">
      <div>
        <div class="order-number">${order.orderNumber}</div>
        <div style="font-size:11px; color:#9CA3AF;">${formatDate(order.completedAt)} ${formatTime(order.completedAt)}</div>
      </div>
      <div class="order-customer" style="flex:1;">
        <div class="order-customer-name">${order.customer.name}</div>
        <div style="font-size:12px; color:#6B7280;">${order.customer.address}</div>
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        ${order.courierName ? `<span style="font-size:12px; color:#6B7280;">👤 ${order.courierName}</span>` : ''}
        <span class="payment-badge pay-${order.paymentMethod || order.payment}">${paymentLabel(order.paymentMethod || order.payment)}</span>
        <span class="completed-badge">✓ Delivered</span>
      </div>
      <div class="order-meta">
        <div class="order-total">$${getOrderTotal(order)}</div>
      </div>
    </div>`).join('');
}
