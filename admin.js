// =============================================
// DIL DROP — ADMIN PANEL JS
// Reads/writes same localStorage as main site
// Keys: dd_orders, dd_users, dd_cart, dd_user
// =============================================

const ADMIN_EMAIL = 'sharyushirule615@gmail.com';
const WHATSAPP_NUM = '919028582201';

let orders   = [];
let users    = [];
let adminUser = null;
let currentSection = 'dashboard';

// =============================================
// INIT
// =============================================
window.addEventListener('DOMContentLoaded', () => {
  // Check if already logged in
  const saved = localStorage.getItem('dd_admin_session');
  if (saved) {
    adminUser = JSON.parse(saved);
    showDashboard();
  }
});

// =============================================
// AUTH
// =============================================
function adminLogin() {
  const email = document.getElementById('adminEmail').value.trim();
  const pass  = document.getElementById('adminPass').value;
  const errEl = document.getElementById('loginError');

  if (!email || !pass) {
    showLoginError('Please enter both email and password.');
    return;
  }

  // Check against localStorage users (same as main site)
  const storedUsers = JSON.parse(localStorage.getItem('dd_users') || '[]');

  // Admin shortcut — if email matches ADMIN_EMAIL, allow any password
  // (matches main site behavior)
  if (email === ADMIN_EMAIL) {
    const user = storedUsers.find(u => u.email === ADMIN_EMAIL) ||
                 { name: 'Admin', email: ADMIN_EMAIL, phone: '9028582201', role: 'admin' };

    // Try password match if user exists with a password
    if (user.pass && user.pass !== pass) {
      showLoginError('Incorrect password. Please try again.');
      return;
    }

    adminUser = { ...user, role: 'admin' };
    localStorage.setItem('dd_admin_session', JSON.stringify(adminUser));
    errEl.style.display = 'none';
    showDashboard();
    return;
  }

  // Check if user exists and has admin role
  const user = storedUsers.find(u => u.email === email && u.pass === pass && u.role === 'admin');
  if (!user) {
    showLoginError('Access denied. Admin credentials required.');
    return;
  }

  adminUser = user;
  localStorage.setItem('dd_admin_session', JSON.stringify(adminUser));
  errEl.style.display = 'none';
  showDashboard();
}

function showLoginError(msg) {
  const el = document.getElementById('loginError');
  el.textContent = '⚠️ ' + msg;
  el.style.display = 'block';
}

function adminLogout() {
  localStorage.removeItem('dd_admin_session');
  adminUser = null;
  document.getElementById('adminDashboard').style.display = 'none';
  document.getElementById('loginScreen').style.display   = 'flex';
  document.getElementById('adminEmail').value = '';
  document.getElementById('adminPass').value  = '';
}

function showDashboard() {
  document.getElementById('loginScreen').style.display   = 'none';
  document.getElementById('adminDashboard').style.display = 'flex';
  document.getElementById('adminUserInfo').textContent   = '👤 ' + (adminUser?.name || 'Admin');
  loadData();
}

// =============================================
// DATA
// =============================================
function loadData() {
  orders = JSON.parse(localStorage.getItem('dd_orders') || '[]');
  users  = JSON.parse(localStorage.getItem('dd_users')  || '[]');

  // Update last refresh time
  const now = new Date();
  document.getElementById('lastRefresh').textContent =
    'Updated ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  updateSidebarBadges();
  renderCurrentSection();
  showToast('Data refreshed ✅');
}

function updateSidebarBadges() {
  const pending = orders.filter(o =>
    o.status === 'Processing' || o.status === 'Pending'
  ).length;
  const qrCount = orders.filter(o => o.hasQR).length;

  document.getElementById('sbOrderBadge').textContent = orders.length;
  document.getElementById('sbQRBadge').textContent    = qrCount;
}

function renderCurrentSection() {
  switch (currentSection) {
    case 'dashboard': renderDashboard(); break;
    case 'orders':    renderOrders();    break;
    case 'qrorders':  renderQROrders();  break;
    case 'customers': renderCustomers(); break;
    case 'analytics': renderAnalytics(); break;
  }
}

// =============================================
// NAVIGATION
// =============================================
function showSection(name, el) {
  currentSection = name;

  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const sec = document.getElementById('sec-' + name);
  if (sec) sec.classList.add('active');

  if (el) {
    el.classList.add('active');
  } else {
    document.querySelector(`[data-section="${name}"]`)?.classList.add('active');
  }

  const titles = {
    dashboard: 'Dashboard',
    orders:    'All Orders',
    qrorders:  'QR Orders',
    customers: 'Customers',
    analytics: 'Analytics'
  };
  document.getElementById('topbarTitle').textContent = titles[name] || name;
  document.getElementById('topbarSub').textContent   =
    `${orders.length} total orders • ${users.length} users`;

  renderCurrentSection();

  // On mobile, close sidebar after navigation
  if (window.innerWidth <= 700) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// =============================================
// DASHBOARD
// =============================================
function renderDashboard() {
  const pending   = orders.filter(o => o.status === 'Processing' || o.status === 'Pending').length;
  const revenue   = orders.reduce((s, o) => s + (o.total || 0), 0);
  const qrOrders  = orders.filter(o => o.hasQR).length;
  const delivered = orders.filter(o => o.status === 'Delivered').length;
  const uniqueCust = new Set(orders.map(o => o.customer?.email || o.address?.phone)).size;

  document.getElementById('st-total').textContent    = orders.length;
  document.getElementById('st-pending').textContent  = pending;
  document.getElementById('st-revenue').textContent  = '₹' + revenue.toLocaleString('en-IN');
  document.getElementById('st-qr').textContent       = qrOrders;
  document.getElementById('st-customers').textContent= uniqueCust;
  document.getElementById('st-delivered').textContent= delivered;

  // Recent orders (last 5)
  const recent = orders.slice(0, 5);
  const tbody  = document.getElementById('recentOrdersBody');

  if (!recent.length) {
    tbody.innerHTML = `<tr><td colspan="7">
      <div class="empty-state"><div class="empty-icon">📦</div><p>No orders yet</p></div>
    </td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map(o => orderTableRow(o)).join('');
}

// =============================================
// ALL ORDERS
// =============================================
function renderOrders() {
  const statusFilter  = document.getElementById('filterStatus')?.value  || 'All';
  const payFilter     = document.getElementById('filterPayment')?.value || 'All';
  const searchTerm    = (document.getElementById('searchOrders')?.value || '').toLowerCase();

  let filtered = [...orders];

  if (statusFilter !== 'All') filtered = filtered.filter(o => o.status === statusFilter);
  if (payFilter    !== 'All') filtered = filtered.filter(o => o.payment === payFilter);
  if (searchTerm) {
    filtered = filtered.filter(o =>
      (o.id||'').toLowerCase().includes(searchTerm) ||
      (o.customer?.name||'').toLowerCase().includes(searchTerm) ||
      (o.address?.name||'').toLowerCase().includes(searchTerm) ||
      (o.address?.phone||'').includes(searchTerm) ||
      (o.customer?.phone||'').includes(searchTerm) ||
      (o.customer?.email||'').toLowerCase().includes(searchTerm)
    );
  }

  const tbody = document.getElementById('allOrdersBody');

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9">
      <div class="empty-state"><div class="empty-icon">🔍</div><p>No orders match your filters</p></div>
    </td></tr>`;
    document.getElementById('ordersCount').textContent = 'Showing 0 orders';
    return;
  }

  tbody.innerHTML = filtered.map(o => orderTableRow(o, true)).join('');
  document.getElementById('ordersCount').textContent =
    `Showing ${filtered.length} of ${orders.length} orders`;
}

function orderTableRow(o, showDetails = false) {
  const name      = o.customer?.name || o.address?.name || '-';
  const phone     = o.address?.phone || o.customer?.phone || '-';
  const itemNames = (o.items || []).map(i => `${i.emoji||''} ${i.name}`).join('<br/>');
  const statusCls = (o.status || 'pending').toLowerCase().replace(' ', '-');

  return `<tr>
    <td>
      <strong style="color:var(--rose)">${o.id}</strong>
      <div style="font-size:10px;color:#999;margin-top:1px">${o.date || ''}</div>
    </td>
    ${showDetails ? `<td style="font-size:11px;color:#777">${o.date||''}</td>` : ''}
    <td>
      <div style="font-weight:600">${name}</div>
      <div style="font-size:11px;color:#999">${o.customer?.email||o.address?.email||''}</div>
    </td>
    <td>
      <a href="https://wa.me/91${phone}" target="_blank"
         style="color:var(--rose);text-decoration:none;font-size:13px">
        📞 ${phone}
      </a>
    </td>
    <td style="font-size:12px;max-width:160px">${itemNames || '-'}</td>
    <td style="font-weight:700;color:var(--rose)">₹${o.total}</td>
    <td>
      <span style="font-size:12px;background:${o.payment==='UPI'?'#e8f5e9':'#fff3e0'};
        color:${o.payment==='UPI'?'#2e7d32':'#e65100'};padding:3px 8px;border-radius:10px;font-weight:600">
        ${o.payment}
      </span>
    </td>
    <td><span class="status-badge status-${statusCls}">${o.status || 'Pending'}</span></td>
    <td>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <select class="status-select" onchange="changeStatus('${o.id}', this.value)">
          ${['Pending','Confirmed','Processing','Dispatched','Delivered']
            .map(s => `<option${o.status===s?' selected':''}>${s}</option>`).join('')}
        </select>
        <button class="btn-sm btn-rose-sm"  onclick="openOrderModal('${o.id}')">👁 View</button>
        <a href="https://wa.me/91${phone}" target="_blank"
           class="btn-sm btn-outline-sm" style="text-decoration:none">💬</a>
      </div>
    </td>
  </tr>`;
}

// =============================================
// QR ORDERS
// =============================================
function renderQROrders() {
  const qrList  = orders.filter(o => o.hasQR);
  const listEl  = document.getElementById('qrOrdersList');
  const countEl = document.getElementById('qrOrderCount');

  if (countEl) countEl.textContent = qrList.length + ' QR orders';

  if (!qrList.length) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📱</div>
        <p>No QR orders yet</p>
      </div>`;
    return;
  }

  listEl.innerHTML = qrList.map(o => {
    const cust   = o.customer || {};
    const addr   = o.address  || {};
    const items  = o.items    || [];
    const custom = items.find(i => i.details)?.details || {};
    const phone  = addr.phone || cust.phone || '';
    const statusCls = (o.status || 'pending').toLowerCase().replace(' ', '-');

    const itemsHtml = items.map(i => `
      <div style="display:flex;justify-content:space-between;padding:6px 0;
           border-bottom:1px solid var(--border);font-size:13px">
        <span>${i.emoji||''} ${i.name} ×${i.qty||1}</span>
        <strong>₹${i.price*(i.qty||1)}</strong>
      </div>
      ${i.details?.message ? `
        <div style="font-size:11px;color:var(--text-soft);padding:4px 0 6px;
             font-style:italic">"${i.details.message}"</div>` : ''}
    `).join('');

    return `
    <div class="qr-order-card">
      <div class="qr-card-head">
        <div>
          <div class="qr-card-id">${o.id}</div>
          <div class="qr-card-date">${o.date || ''} • ${o.payment}</div>
        </div>
        <span class="status-badge status-${statusCls}">${o.status||'Pending'}</span>
      </div>

      <!-- Customer -->
      <div class="detail-block">
        <div class="detail-block-title">👤 Customer</div>
        <div class="detail-row"><strong>Name</strong><span>${cust.name||addr.name||'-'}</span></div>
        <div class="detail-row"><strong>Email</strong><span>${cust.email||addr.email||'-'}</span></div>
        <div class="detail-row"><strong>Phone</strong><span>${phone||'-'}</span></div>
        <div class="detail-row"><strong>Address</strong>
          <span>${addr.address||'-'}, ${addr.city||''} ${addr.state||''} - ${addr.pin||''}</span>
        </div>
      </div>

      ${(custom.occasion||custom.lang||custom.forWhom||custom.deliveryDate) ? `
      <div class="detail-block" style="border-color:#e8d5f5;background:#faf5ff">
        <div class="detail-block-title" style="color:#7b1fa2">🎨 Preferences</div>
        ${custom.occasion   ? `<div class="detail-row"><strong>Occasion</strong><span>${custom.occasion}</span></div>`:''}
        ${custom.lang       ? `<div class="detail-row"><strong>Language</strong><span>${custom.lang}</span></div>`:''}
        ${custom.forWhom    ? `<div class="detail-row"><strong>For Whom</strong><span>${custom.forWhom}</span></div>`:''}
        ${custom.deliveryDate?`<div class="detail-row"><strong>Delivery</strong><span>${custom.deliveryDate}</span></div>`:''}
        ${custom.message    ? `<div class="detail-row"><strong>Message</strong><span style="font-style:italic">"${custom.message}"</span></div>`:''}
      </div>` : ''}

      <!-- Items -->
      <div class="detail-block" style="border-color:#d0e8ff;background:#f0f7ff">
        <div class="detail-block-title" style="color:#1565c0">🛍️ Items</div>
        ${itemsHtml}
        <div style="display:flex;justify-content:space-between;font-size:14px;
             font-weight:700;color:var(--rose);padding-top:8px;margin-top:4px;
             border-top:1px solid #d0e8ff">
          <span>Total</span><span>₹${o.total}</span>
        </div>
      </div>

      <!-- Actions -->
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <a href="https://wa.me/91${phone}" target="_blank"
           class="btn-sm btn-rose-sm" style="text-decoration:none">💬 WhatsApp Customer</a>
        <button class="btn-sm btn-green-sm" onclick="changeStatus('${o.id}','Delivered')">
          ✅ Mark Delivered
        </button>
        <select class="status-select" onchange="changeStatus('${o.id}',this.value)">
          ${['Pending','Confirmed','Processing','Dispatched','Delivered']
            .map(s=>`<option${o.status===s?' selected':''}>${s}</option>`).join('')}
        </select>
      </div>
    </div>`;
  }).join('');
}

// =============================================
// CUSTOMERS
// =============================================
function renderCustomers() {
  const searchTerm = (document.getElementById('searchCustomers')?.value || '').toLowerCase();

  // Build unique customers from orders
  const custMap = new Map();
  orders.forEach(o => {
    const key   = o.customer?.email || o.address?.phone || o.address?.email;
    if (!key) return;
    if (!custMap.has(key)) {
      custMap.set(key, {
        name:   o.customer?.name  || o.address?.name  || '-',
        email:  o.customer?.email || o.address?.email || '-',
        phone:  o.customer?.phone || o.address?.phone || '-',
        orders: [],
      });
    }
    custMap.get(key).orders.push(o);
  });

  let customers = [...custMap.values()];

  if (searchTerm) {
    customers = customers.filter(c =>
      c.name.toLowerCase().includes(searchTerm)  ||
      c.email.toLowerCase().includes(searchTerm) ||
      c.phone.includes(searchTerm)
    );
  }

  const tbody = document.getElementById('customersBody');

  if (!customers.length) {
    tbody.innerHTML = `<tr><td colspan="7">
      <div class="empty-state"><div class="empty-icon">👥</div><p>No customers found</p></div>
    </td></tr>`;
    return;
  }

  tbody.innerHTML = customers.map(c => {
    const totalSpent = c.orders.reduce((s, o) => s + (o.total || 0), 0);
    const lastOrder  = c.orders[0];
    return `<tr>
      <td style="font-weight:600">${c.name}</td>
      <td style="font-size:12px;color:var(--text-soft)">${c.email}</td>
      <td>${c.phone}</td>
      <td>
        <span style="background:var(--blush);color:var(--rose);
          padding:3px 10px;border-radius:20px;font-size:12px;font-weight:700">
          ${c.orders.length}
        </span>
      </td>
      <td style="font-weight:700;color:var(--rose)">₹${totalSpent.toLocaleString('en-IN')}</td>
      <td style="font-size:12px;color:var(--text-soft)">${lastOrder?.date||'-'}</td>
      <td>
        <div style="display:flex;gap:6px">
          <a href="https://wa.me/91${c.phone}" target="_blank"
             class="btn-sm btn-rose-sm" style="text-decoration:none">💬 WhatsApp</a>
          <button class="btn-sm btn-ghost-sm"
            onclick="filterOrdersByCustomer('${c.email||c.phone}')">📦 Orders</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function filterOrdersByCustomer(key) {
  const searchEl = document.getElementById('searchOrders');
  if (searchEl) searchEl.value = key;
  showSection('orders', null);
}

// =============================================
// ANALYTICS
// =============================================
function renderAnalytics() {
  const total = orders.length || 1;

  // Revenue breakdown by item type
  const revenueByType = {};
  orders.forEach(o => {
    (o.items||[]).forEach(i => {
      const t = i.type || 'Other';
      revenueByType[t] = (revenueByType[t] || 0) + (i.price * (i.qty||1));
    });
  });

  document.getElementById('revenueBreakdown').innerHTML =
    buildBreakdown(revenueByType, '₹', 'var(--rose)');

  // Orders by type
  const ordersByType = {};
  orders.forEach(o => {
    (o.items||[]).forEach(i => {
      const t = i.type || 'Other';
      ordersByType[t] = (ordersByType[t] || 0) + 1;
    });
  });
  document.getElementById('ordersByType').innerHTML =
    buildBreakdown(ordersByType, '', 'var(--blue)');

  // Payment methods
  const payMap = {};
  orders.forEach(o => { payMap[o.payment||'Unknown'] = (payMap[o.payment||'Unknown']||0) + 1; });
  document.getElementById('paymentBreakdown').innerHTML =
    buildBreakdown(payMap, '', 'var(--green)');

  // Status breakdown
  const statusMap = {};
  orders.forEach(o => { statusMap[o.status||'Pending'] = (statusMap[o.status||'Pending']||0) + 1; });
  document.getElementById('statusBreakdown').innerHTML =
    buildBreakdown(statusMap, '', 'var(--purple)');
}

function buildBreakdown(obj, prefix, color) {
  if (!Object.keys(obj).length) {
    return '<div class="empty-state" style="padding:24px"><p>No data yet</p></div>';
  }
  const max = Math.max(...Object.values(obj));
  return Object.entries(obj)
    .sort((a,b) => b[1]-a[1])
    .map(([label, val]) => `
      <div class="analytics-row">
        <span style="font-size:13px;color:var(--text);min-width:120px">${label}</span>
        <div class="analytics-bar-wrap">
          <div class="analytics-bar" style="width:${(val/max)*100}%;background:${color}"></div>
        </div>
        <strong style="font-size:13px;color:var(--text);min-width:40px;text-align:right">
          ${prefix}${val}
        </strong>
      </div>`).join('');
}

// =============================================
// ORDER DETAIL MODAL
// =============================================
function openOrderModal(orderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;

  const cust   = o.customer || {};
  const addr   = o.address  || {};
  const items  = o.items    || [];
  const custom = items.find(i => i.details)?.details || {};
  const phone  = addr.phone || cust.phone || '';
  const statusCls = (o.status || 'pending').toLowerCase();

  document.getElementById('modalOrderId').textContent = '📦 Order ' + o.id;

  document.getElementById('modalOrderContent').innerHTML = `
    <div class="modal-body">

      <!-- Header -->
      <div style="display:flex;justify-content:space-between;align-items:center;
           margin-bottom:20px;flex-wrap:wrap;gap:8px">
        <div>
          <div style="font-size:13px;color:var(--text-soft)">${o.date||''}</div>
          <div style="font-size:14px;font-weight:600;margin-top:2px">
            Payment: <span style="color:var(--rose)">${o.payment}</span>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <span class="status-badge status-${statusCls}">${o.status||'Pending'}</span>
          <select class="status-select" onchange="changeStatus('${o.id}',this.value)">
            ${['Pending','Confirmed','Processing','Dispatched','Delivered']
              .map(s=>`<option${o.status===s?' selected':''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- Customer Details -->
      <div class="detail-block">
        <div class="detail-block-title">👤 Customer Details</div>
        <div class="detail-row"><strong>Name</strong><span>${cust.name||addr.name||'-'}</span></div>
        <div class="detail-row"><strong>Email</strong><span>${cust.email||addr.email||'-'}</span></div>
        <div class="detail-row"><strong>Phone</strong>
          <span><a href="https://wa.me/91${phone}" target="_blank"
                   style="color:var(--rose)">${phone||'-'}</a></span>
        </div>
        <div class="detail-row"><strong>Address</strong>
          <span>${addr.address||'-'}, ${addr.city||''}, ${addr.state||''} - ${addr.pin||''}</span>
        </div>
      </div>

      <!-- Order Preferences (if any) -->
      ${(custom.occasion||custom.lang||custom.forWhom||custom.message) ? `
      <div class="detail-block" style="border-color:#e8d5f5;background:#faf5ff">
        <div class="detail-block-title" style="color:#7b1fa2">🎨 Customization</div>
        ${custom.occasion  ?`<div class="detail-row"><strong>Occasion</strong><span>${custom.occasion}</span></div>`:''}
        ${custom.lang      ?`<div class="detail-row"><strong>Language</strong><span>${custom.lang}</span></div>`:''}
        ${custom.forWhom   ?`<div class="detail-row"><strong>For Whom</strong><span>${custom.forWhom}</span></div>`:''}
        ${custom.theme     ?`<div class="detail-row"><strong>Theme</strong><span>${custom.theme}</span></div>`:''}
        ${custom.color     ?`<div class="detail-row"><strong>Color</strong><span>${custom.color}</span></div>`:''}
        ${custom.receiverName?`<div class="detail-row"><strong>Receiver</strong><span>${custom.receiverName}</span></div>`:''}
        ${custom.senderName?`<div class="detail-row"><strong>Sender</strong><span>${custom.senderName}</span></div>`:''}
        ${custom.deliveryDate?`<div class="detail-row"><strong>Delivery</strong><span>${custom.deliveryDate}</span></div>`:''}
        ${custom.message   ?`<div class="detail-row"><strong>Message</strong>
          <span style="font-style:italic;color:#555">"${custom.message}"</span></div>`:''}
        ${custom.quote     ?`<div class="detail-row"><strong>Quote</strong><span>${custom.quote}</span></div>`:''}
        ${custom.memories  ?`<div class="detail-row"><strong>Memories</strong><span>${custom.memories}</span></div>`:''}
        ${custom.other     ?`<div class="detail-row"><strong>Instructions</strong><span>${custom.other}</span></div>`:''}
      </div>` : ''}

      <!-- Items -->
      <div class="detail-block" style="border-color:#d0e8ff;background:#f0f7ff">
        <div class="detail-block-title" style="color:#1565c0">🛍️ Items Ordered</div>
        ${items.map(i => `
          <div style="display:flex;justify-content:space-between;padding:8px 0;
               border-bottom:1px solid #d0e8ff;font-size:13px">
            <div>
              <div>${i.emoji||''} <strong>${i.name}</strong> ×${i.qty||1}</div>
              <div style="font-size:11px;color:var(--text-soft);margin-top:2px">${i.type||''}</div>
              ${i.details?.message ? `<div style="font-size:11px;color:#888;
                font-style:italic;margin-top:2px">"${i.details.message}"</div>` : ''}
            </div>
            <strong style="color:var(--rose)">₹${i.price*(i.qty||1)}</strong>
          </div>`).join('')}
        <div style="display:flex;justify-content:space-between;font-size:15px;
             font-weight:700;color:var(--rose);padding-top:10px;margin-top:4px">
          <span>Total</span><span>₹${o.total}</span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
        <a href="https://wa.me/91${phone}" target="_blank"
           class="btn-sm btn-rose-sm" style="text-decoration:none;padding:8px 16px">
          💬 WhatsApp Customer
        </a>
        <button class="btn-sm btn-green-sm" style="padding:8px 16px"
          onclick="changeStatus('${o.id}','Delivered');closeOrderModal()">
          ✅ Mark as Delivered
        </button>
        <button class="btn-sm btn-ghost-sm" style="padding:8px 16px"
          onclick="closeOrderModal()">Close</button>
      </div>
    </div>`;

  document.getElementById('orderDetailModal').classList.add('open');
}

function closeOrderModal() {
  document.getElementById('orderDetailModal').classList.remove('open');
}

// =============================================
// STATUS UPDATE
// =============================================
function changeStatus(orderId, status) {
  orders = JSON.parse(localStorage.getItem('dd_orders') || '[]');
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  order.status = status;
  localStorage.setItem('dd_orders', JSON.stringify(orders));
  showToast(`Order ${orderId} → ${status} ✅`);

  // Notify customer via WhatsApp
  const phone = order.address?.phone || order.customer?.phone;
  if (phone) {
    const customerName = order.customer?.name || order.address?.name || '';
    const msg = encodeURIComponent(
      `💝 Dil Drop Order Update!\n\nHello ${customerName}!\n\n` +
      `Your order *${orderId}* status: *${status}*\n\n` +
      `For any queries, just reply here. 💬\n— Dil Drop Team`
    );
    setTimeout(() => window.open(`https://wa.me/91${phone}?text=${msg}`, '_blank'), 400);
  }

  // Re-render
  renderCurrentSection();
  updateSidebarBadges();
}

// =============================================
// EXPORT CSV
// =============================================
function exportOrders() {
  if (!orders.length) {
    showToast('No orders to export ❗');
    return;
  }

  const headers = ['Order ID','Date','Customer Name','Email','Phone',
                   'City','State','Items','Total','Payment','Status'];
  const rows = orders.map(o => {
    const cust  = o.customer || {};
    const addr  = o.address  || {};
    const items = (o.items||[]).map(i => `${i.name}(₹${i.price})`).join(' | ');
    return [
      o.id,
      o.date||'',
      cust.name||addr.name||'',
      cust.email||addr.email||'',
      addr.phone||cust.phone||'',
      addr.city||'',
      addr.state||'',
      `"${items}"`,
      o.total,
      o.payment||'',
      o.status||''
    ].join(',');
  });

  const csv     = [headers.join(','), ...rows].join('\n');
  const blob    = new Blob([csv], { type: 'text/csv' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href        = url;
  a.download    = `dildrop-orders-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Orders exported as CSV 📥');
}

// =============================================
// CLEAR DELIVERED
// =============================================
function clearDelivered() {
  const count = orders.filter(o => o.status === 'Delivered').length;
  if (!count) { showToast('No delivered orders to archive ❗'); return; }
  if (!confirm(`Archive ${count} delivered orders? They will be removed from the panel.`)) return;

  orders = orders.filter(o => o.status !== 'Delivered');
  localStorage.setItem('dd_orders', JSON.stringify(orders));
  showToast(`${count} orders archived ✅`);
  renderCurrentSection();
  updateSidebarBadges();
}

// =============================================
// TOAST
// =============================================
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}
