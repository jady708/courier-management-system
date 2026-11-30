/**
 * PRESENTATION layer — helpers shared by all pages.
 * Pages only render data and forward clicks to application services.
 */
(function (CMS) {
  'use strict';

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /** Data from the restaurant is external input: always escape before inserting as HTML. */
  const escape = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

  const formatTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formatDate = (iso) => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  const money = (amount) => `$${amount.toFixed(2)}`;

  function statusBadge(state) {
    return `<span class="status-badge badge-${state.code}">${escape(state.label)}</span>`;
  }

  function paymentBadge(code) {
    const method = CMS.app.delivery.paymentMethod(code);
    const label = method ? method.label : code;
    return `<span class="payment-badge pay-${escape(code)}">${escape(label)}</span>`;
  }

  /** Redirects to the login page when nobody is signed in. */
  function requireCourier() {
    const courier = CMS.app.auth.currentCourier();
    if (!courier) window.location.replace('index.html');
    return courier;
  }

  function mountNav(courier) {
    const nameEl = document.getElementById('courierName');
    if (nameEl) nameEl.textContent = courier.name;
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        CMS.app.auth.logout();
        window.location.href = 'index.html';
      });
    }
  }

  let toastTimer = null;
  function toast(message) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  /** Runs a user action; business-rule errors are shown to the courier instead of crashing. */
  function attempt(action) {
    try {
      return action();
    } catch (err) {
      if (err instanceof CMS.shared.errors.DomainError) {
        toast(err.message);
        return null;
      }
      throw err;
    }
  }

  CMS.ui = { escape, formatTime, formatDate, money, statusBadge, paymentBadge, requireCourier, mountNav, toast, attempt };
})(window.CMS = window.CMS || {});
