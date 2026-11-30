(function (CMS) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const { auth, couriers } = CMS.app;
    if (auth.currentCourier()) {
      window.location.replace('orders.html');
      return;
    }

    const usernames = couriers.all().map((c) => c.username).join(' · ');
    document.getElementById('accountList').textContent = usernames;

    document.getElementById('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const username = document.getElementById('username').value;
      const password = document.getElementById('password').value;
      if (auth.login(username, password)) {
        window.location.href = 'orders.html';
      } else {
        document.getElementById('loginError').style.display = 'block';
      }
    });
  });
})(window.CMS);
