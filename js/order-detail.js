const STATUS_FLOW = ['new', 'ready', 'otw', 'delivered'];

const STATUS_CONFIG = {
  new:       { label: 'Awaiting',   btnLabel: 'Mark as Ready',  btnClass: 'btn-secondary', next: 'ready'     },
  ready:     { label: 'Ready',      btnLabel: 'On the Way',     btnClass: 'btn-blue',      next: 'otw'       },
  otw:       { label: 'On the Way', btnLabel: 'Mark Delivered', btnClass: 'btn-orange',    next: 'delivered' },
  delivered: { label: 'Delivered',  btnLabel: null,             btnClass: null,            next: null        },
};

const STEP_LABELS = ['Order Received', 'Ready for Pickup', 'On the Way', 'Delivered'];

function getOrderId() {
  return new URLSearchParams(window.location.search).get('id');
}

function renderSteps(status) {
  const currentIdx = STATUS_FLOW.indexOf(status);
  return STEP_LABELS.map((label, i) => {
    let cls = i < currentIdx ? 'done' : i === currentIdx ? 'active' : '';
    return `<div class="status-step ${cls}"><div class="step-dot"></div>${label}</div>`;
  }).join('');
}

function renderDetail(order) {
  const session = getSession();
  const cfg = STATUS_CONFIG[order.status];
  const isMine = order.courierId === session.id;
  const isClaimed = !!order.courierId;

  // Header status badge
  document.getElementById('statusBadge').textContent = cfg.label;
  document.getElementById('statusBadge').className = `status-badge badge-${order.status === 'new' ? 'new' : order.status === 'ready' ? 'ready' : order.status === 'otw' ? 'otw' : 'delivered'}`;

  // Customer info
  document.getElementById('custName').textContent    = order.customer.name;
  document.getElementById('custPhone').textContent   = order.customer.phone;
  document.getElementById('custAddress').textContent = order.customer.address;
  document.getElementById('custPayment').innerHTML   = `<span class="payment-badge pay-${order.payment}">${paymentLabel(order.payment)}</span>`;
  document.getElementById('orderNumber').textContent = order.orderNumber;
  document.getElementById('orderTime').textContent   = formatDate(order.createdAt) + ' ' + formatTime(order.createdAt);

  // Items
  const itemRows = order.items.map(item => `
    <tr>
      <td>${item.name}</td>
      <td class="text-right">${item.qty}</td>
      <td class="text-right">$${item.price.toFixed(2)}</td>
      <td class="text-right">$${(item.qty * item.price).toFixed(2)}</td>
    </tr>`).join('');

  document.getElementById('itemsBody').innerHTML = itemRows;
  document.getElementById('orderTotal').textContent = '$' + getOrderTotal(order);

  // Steps
  document.getElementById('statusSteps').innerHTML = renderSteps(order.status);

  // Courier assignment
  const courierEl = document.getElementById('assignedCourier');
  if (order.courierName) {
    courierEl.querySelector('span').textContent = order.courierName + (isMine ? ' (you)' : '');
    courierEl.style.display = 'block';
  } else {
    courierEl.style.display = 'none';
  }

  // Action button
  const btnGroup = document.getElementById('actionBtnGroup');
  btnGroup.innerHTML = '';

  if (order.status === 'delivered') {
    btnGroup.innerHTML = `<button class="btn btn-green btn-full btn-lg" id="paymentBtn">Confirm Payment</button>`;
    document.getElementById('paymentBtn').addEventListener('click', () => showPaymentModal(order));
    return;
  }

  // If claimed by someone else, show locked message
  if (isClaimed && !isMine) {
    btnGroup.innerHTML = `<div style="text-align:center;color:#9CA3AF;font-size:13px;padding:10px;">This order is assigned to <strong>${order.courierName}</strong></div>`;
    return;
  }

  btnGroup.innerHTML = `<button class="btn ${cfg.btnClass} btn-full btn-lg" id="mainActionBtn">${cfg.btnLabel}</button>`;
  document.getElementById('mainActionBtn').addEventListener('click', () => advanceStatus(order));
}

function advanceStatus(order) {
  const session = getSession();
  const next = STATUS_CONFIG[order.status].next;
  if (!next) return;

  order.status = next;

  // Claim the order on first action
  if (!order.courierId) {
    order.courierId   = session.id;
    order.courierName = session.name;
  }

  updateOrder(order);
  renderDetail(order);
}

function showPaymentModal(order) {
  const overlay = document.createElement('div');
  overlay.className = 'payment-overlay';
  overlay.innerHTML = `
    <div class="payment-modal">
      <h2>Payment Confirmation</h2>
      <p>How was this order paid?</p>
      <div class="payment-options">
        <button class="btn btn-secondary btn-full btn-lg" id="payOpt-cash">💵 Cash</button>
        <button class="btn btn-secondary btn-full btn-lg" id="payOpt-card">💳 Credit Card at Door</button>
        <button class="btn btn-green btn-full btn-lg"     id="payOpt-online">✅ Already Paid Online</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);

  ['cash', 'card', 'online'].forEach(method => {
    document.getElementById('payOpt-' + method).addEventListener('click', () => {
      completeOrder(order, method);
      window.location.href = 'orders.html';
    });
  });
}

document.addEventListener('DOMContentLoaded', function() {
  initData();
  requireAuth();

  const id = getOrderId();
  if (!id) { window.location.href = 'orders.html'; return; }

  const order = getOrderById(id);
  if (!order) { window.location.href = 'orders.html'; return; }

  document.getElementById('backBtn').addEventListener('click', () => {
    window.location.href = 'orders.html';
  });

  renderDetail(order);
});
