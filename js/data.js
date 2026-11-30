const COURIERS = [
  { id: 'c1', username: 'mehmet', password: '1234', name: 'Mehmet' },
  { id: 'c2', username: 'ayse',   password: '1234', name: 'Ayşe'   },
  { id: 'c3', username: 'emre',   password: '1234', name: 'Emre'   },
  { id: 'c4', username: 'zeynep', password: '1234', name: 'Zeynep' },
  { id: 'c5', username: 'burak',  password: '1234', name: 'Burak'  },
];

const DEFAULT_ORDERS = [
  {
    id: 'o1',
    orderNumber: '#10041',
    createdAt: '2026-10-27T08:05:00',
    customer: { name: 'John Doe',    phone: '+1 555-0101', address: '12 Oak Street, Apt 3B' },
    items: [
      { name: 'Margherita Pizza',  qty: 1, price: 12.99 },
      { name: 'Garlic Bread',      qty: 2, price: 3.50  },
    ],
    payment: 'cash',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
  {
    id: 'o2',
    orderNumber: '#10042',
    createdAt: '2026-10-27T08:20:00',
    customer: { name: 'Jane Smith',  phone: '+1 555-0102', address: '45 Maple Ave' },
    items: [
      { name: 'Cheeseburger',      qty: 2, price: 8.99  },
      { name: 'Fries',             qty: 2, price: 3.00  },
      { name: 'Cola',              qty: 2, price: 2.50  },
    ],
    payment: 'online',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
  {
    id: 'o3',
    orderNumber: '#10043',
    createdAt: '2026-10-27T08:45:00',
    customer: { name: 'Mike Johnson', phone: '+1 555-0103', address: '78 Pine Road, Floor 2' },
    items: [
      { name: 'Sushi Platter (12 pcs)', qty: 1, price: 22.00 },
      { name: 'Miso Soup',              qty: 2, price: 3.00  },
    ],
    payment: 'card',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
  {
    id: 'o4',
    orderNumber: '#10044',
    createdAt: '2026-10-27T09:10:00',
    customer: { name: 'Lisa Brown',   phone: '+1 555-0104', address: '9 Elm Court' },
    items: [
      { name: 'Chicken Shawarma',  qty: 3, price: 9.50  },
      { name: 'Hummus & Pita',     qty: 1, price: 5.00  },
    ],
    payment: 'cash',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
  {
    id: 'o5',
    orderNumber: '#10045',
    createdAt: '2026-10-27T09:30:00',
    customer: { name: 'Carlos Ruiz',  phone: '+1 555-0105', address: '33 Cedar Blvd, Unit 7' },
    items: [
      { name: 'Pepperoni Pizza',   qty: 1, price: 14.99 },
      { name: 'Caesar Salad',      qty: 1, price: 7.50  },
    ],
    payment: 'online',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
  {
    id: 'o6',
    orderNumber: '#10046',
    createdAt: '2026-10-27T09:55:00',
    customer: { name: 'Amira Hassan', phone: '+1 555-0106', address: '21 Birch Lane, Suite 4' },
    items: [
      { name: 'Falafel Wrap',      qty: 2, price: 8.00  },
      { name: 'Tabbouleh',         qty: 1, price: 4.50  },
      { name: 'Lemonade',          qty: 2, price: 3.00  },
    ],
    payment: 'card',
    status: 'new',
    courierId: null,
    courierName: null,
    completedAt: null,
    paymentMethod: null,
  },
];

const DATA_VERSION = 'v2';

const KEYS = {
  orders:  'cms_orders',
  session: 'cms_session',
  history: 'cms_history',
  version: 'cms_version',
};

function initData() {
  if (localStorage.getItem(KEYS.version) !== DATA_VERSION) {
    localStorage.removeItem(KEYS.orders);
    localStorage.removeItem(KEYS.history);
    localStorage.setItem(KEYS.version, DATA_VERSION);
  }
  if (!localStorage.getItem(KEYS.orders)) {
    localStorage.setItem(KEYS.orders, JSON.stringify(DEFAULT_ORDERS));
  }
  if (!localStorage.getItem(KEYS.history)) {
    localStorage.setItem(KEYS.history, JSON.stringify([]));
  }
}

function getOrders() {
  return JSON.parse(localStorage.getItem(KEYS.orders)) || [];
}

function saveOrders(orders) {
  localStorage.setItem(KEYS.orders, JSON.stringify(orders));
}

function getOrderById(id) {
  return getOrders().find(o => o.id === id) || null;
}

function updateOrder(updatedOrder) {
  const orders = getOrders();
  const idx = orders.findIndex(o => o.id === updatedOrder.id);
  if (idx !== -1) {
    orders[idx] = updatedOrder;
    saveOrders(orders);
  }
}

function completeOrder(order, paymentMethod) {
  const orders = getOrders();
  const remaining = orders.filter(o => o.id !== order.id);
  saveOrders(remaining);

  const history = getHistory();
  history.push({ ...order, status: 'completed', completedAt: new Date().toISOString(), paymentMethod });
  localStorage.setItem(KEYS.history, JSON.stringify(history));
}

function getHistory() {
  return JSON.parse(localStorage.getItem(KEYS.history)) || [];
}

function getCourierByUsername(username) {
  return COURIERS.find(c => c.username === username.toLowerCase()) || null;
}

function getOrderTotal(order) {
  return order.items.reduce((sum, item) => sum + item.qty * item.price, 0).toFixed(2);
}

function formatTime(isoString) {
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function paymentLabel(code) {
  const map = { cash: 'Cash', online: 'Online Payment', card: 'Credit Card at Door' };
  return map[code] || code;
}
