function getSession() {
  const s = localStorage.getItem(KEYS.session);
  return s ? JSON.parse(s) : null;
}

function setSession(courier) {
  localStorage.setItem(KEYS.session, JSON.stringify(courier));
}

function clearSession() {
  localStorage.removeItem(KEYS.session);
}

function requireAuth() {
  if (!getSession()) {
    window.location.href = 'index.html';
  }
}

function requireGuest() {
  if (getSession()) {
    window.location.href = 'orders.html';
  }
}

function logout() {
  clearSession();
  window.location.href = 'index.html';
}

function login(username, password) {
  const courier = getCourierByUsername(username);
  if (!courier || courier.password !== password) return false;
  setSession(courier);
  return true;
}
