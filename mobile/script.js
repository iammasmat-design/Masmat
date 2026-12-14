const SUPABASE_URL = "https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY = "sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const PAYSTACK_PUBLIC_KEY = "PASTE_YOUR_PAYSTACK_pk_test_KEY";
const headers = {
  'apikey': SUPABASE_KEY,
  'Authorization': 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json'
};

let role = 'user';
let mode = 'reg';
let partnerRole = 'rider';
let hist = [];
let myOpen = true;
let cart = [];
let payMethod = 'Card';
let orderStatus = null;
let activeOrder = null;
let liveRequest = null;
let riderOnline = true;
let walletHidden = false;
let currentUser = null;
let currentRider = null;
let currentVendor = null;
let selectedVehicle = 'Bike';

let vendors = [];
let vendorOrders = [];
let vendorOrderTab = 'all';
let settings = {
  vendor_commission: 10,
  rider_fee: 800,
  rider_per_km: 150,
  customer_delivery_fee: 500,
  min_vendor_withdrawal: 5000
};
let riderWallet = { earnings: 0, trips: 0, cashToRemit: 0 };
let vendorWallet = { pending: 0, available: 0, totalSales: 0 };
let profilePhotoData = "";
let vendorPhotoData = "";
let activePromo = null;
let promoDiscount = 0;
let finFilter = 'delivered';

const fmt = n => '₦' + Number(n || 0).toLocaleString('en-NG');

const ALL = [
  'p-login', 'p-user-home', 'p-user-shop', 'p-user-menu', 'p-user-cart',
  'p-user-support', 'p-user-profile', 'p-user-edit', 'p-user-track',
  'p-user-pay', 'p-user-new', 'p-user-vehicle', 'p-rider-home',
  'p-rider-request', 'p-rider-pickup', 'p-rider-deliver',
  'p-rider-earnings', 'p-rider-profile', 'p-vendor-home',
  'p-vendor-orders', 'p-vendor-finance', 'p-vendor-profile'
];

function togglePassVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  if (btn) btn.textContent = isPass ? '🙈' : '👁️';
}

function setMode(m) {
  mode = m;
  document.getElementById('m-reg').classList.toggle('on', m === 'reg');
  document.getElementById('m-log').classList.toggle('on', m === 'log');
  document.getElementById('reg-fields').classList.toggle('hide', m !== 'reg');
  document.getElementById('log-fields').classList.toggle('hide', m !== 'log');
}

function openPartnerPortal() {
  role = partnerRole;
  document.getElementById('customer-portal').classList.add('hide');
  document.getElementById('partner-portal').classList.remove('hide');
  setPartnerRole(partnerRole);
}

function backToCustomerPortal() {
  role = 'user';
  document.getElementById('partner-portal').classList.add('hide');
  document.getElementById('customer-portal').classList.remove('hide');
  setMode('reg');
}

function setPartnerRole(r) {
  partnerRole = r;
  role = r;
  document.getElementById('t-rider').classList.toggle('on', r === 'rider');
  document.getElementById('t-vendor').classList.toggle('on', r === 'vendor');
  const idInp = document.getElementById('partnerIdInput');
  const subBtn = document.getElementById('partnerSubmitBtn');
  if (r === 'rider') {
    idInp.placeholder = '🪪 Name / Email or Staff ID (e.g. R-1024)';
    subBtn.textContent = 'SIGN IN AS RIDER →';
  } else {
    idInp.placeholder = '🪪 Name / Email or Vendor ID (e.g. V-8821)';
    subBtn.textContent = 'SIGN IN AS VENDOR →';
  }
}

async function loadSettings() {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/app_settings?select=*&limit=1', { headers });
    if (r.ok) {
      const d = await r.json();
      if (d && d[0]) settings = { ...settings, ...d[0] };
    }
  } catch (e) {}
  const el = document.getElementById('vendorCommLabel');
  if (el) el.innerHTML = 'ⓘ ' + (settings.vendor_commission || 10) + '% Commission to MasMat';
}

async function loadRealData() {
  await loadSettings();
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/vendors?select=*', { headers });
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d)) {
        vendors = d.map(v => ({
          id: v.id,
          vendor_id: v.vendor_id || '',
          name: v.name || v.business_name || 'Vendor',
          type: v.type || 'Restaurant',
          rate: v.rating ? v.rating + ' ★' : '-',
          open: v.is_open !== false,
          menu: Array.isArray(v.menu) ? v.menu : [],
          email: v.email || '',
          phone: v.phone || '',
          address: v.address || '',
          photo_url: v.photo_url || v.avatar_url || ''
        }));
      }
    }
  } catch (e) {}

  try {
    const r2 = await fetch(SUPABASE_URL + '/rest/v1/orders?select=*&order=created_at.desc', { headers });
    if (r2.ok) {
      const d2 = await r2.json();
      if (Array.isArray(d2)) {
        vendorOrders = d2.map(o => ({
          id: o.id || '-',
          customer: o.customer_name || '-',
          items: o.items || '-',
          total: Number(o.total) || 0,
          date: o.created_at || '-',
          status: o.status || 'pending',
          pay: o.payment_method || '-',
          addr: o.address || '',
          vendorName: o.vendor_name || '',
          riderName: o.rider_name || '',
          riderStaffId: o.rider_staff_id || '',
          riderVehicle: o.rider_vehicle || '',
          riderPhone: o.rider_phone || '',
          riderPhoto: o.rider_photo || '',
          eta: o.eta || ''
        }));
      }
    }
  } catch (e) {}

  if (currentRider) {
    await loadRiderRealData(currentRider);
  }
  if (currentVendor) {
    await loadVendorRealData(currentVendor);
  }

  renderFinance(finFilter);
  renderVendorOrdersQueue();
}

async function loadRiderRealData(riderObj) {
  let tripsCount = 0;
  let earningsSum = 0;
  let cashRemitSum = 0;
  let txRows = [];

  try {
    const staffId = riderObj.staff_id || '';
    const r = await fetch(
      SUPABASE_URL + '/rest/v1/orders?select=*&order=created_at.desc',
      { headers }
    );
    if (r.ok) {
      const allOrders = await r.json();
      const myOrders = (allOrders || []).filter(o =>
        (staffId && o.rider_staff_id === staffId) ||
        (riderObj.name && o.rider_name === riderObj.name)
      );
      const delivered = myOrders.filter(o => (o.status || '').toLowerCase() === 'delivered');
      tripsCount = delivered.length;
      earningsSum = delivered.reduce((acc, o) => acc + (Number(o.rider_earning) || Number(settings.rider_fee) || 0), 0);
      cashRemitSum = myOrders
        .filter(o => /cash/i.test(o.payment_method || '') && (o.status || '').toLowerCase() !== 'cancelled')
        .reduce((acc, o) => acc + (Number(o.total) || 0), 0);
      txRows = delivered;

      const pendingReq = myOrders.find(o => o.status === 'lookingForRider' || o.status === 'requested_rider');
      if (pendingReq) {
        liveRequest = {
          id: pendingReq.id,
          from: pendingReq.vendor_name || 'Vendor',
          items: pendingReq.items || 'Order',
          status: 'waiting'
        };
      }
    }
  } catch (e) {}

  riderWallet = {
    earnings: Number(riderObj.wallet_balance ?? earningsSum) || 0,
    trips: Number(riderObj.deliveries_count ?? tripsCount) || 0,
    cashToRemit: Number(riderObj.cash_to_remit ?? cashRemitSum) || 0
  };

  renderRiderHome(txRows);
}

function renderRiderHome(txRows = []) {
  const name = (currentRider && (currentRider.name || currentRider.full_name)) || 'Rider';
  const staffId = (currentRider && (currentRider.staff_id || currentRider.id)) || '—';
  const photoUrl = (currentRider && (currentRider.photo_url || currentRider.avatar_url)) || '';

  document.getElementById('riderCardName').textContent = name;
  document.getElementById('riderStaffId').textContent = staffId;
  document.getElementById('riderProfileName').textContent = name;
  document.getElementById('riderProfileId').textContent = staffId;

  const hImg = document.getElementById('riderHeaderPhoto');
  const hEmoji = document.getElementById('riderHeaderAvatarEmoji');
  const pImg = document.getElementById('riderProfilePhoto');
  const pEmoji = document.getElementById('riderProfileAvatarEmoji');

  if (photoUrl) {
    hImg.src = photoUrl;
    hImg.classList.remove('hide');
    hEmoji.classList.add('hide');
    pImg.src = photoUrl;
    pImg.classList.remove('hide');
    pEmoji.classList.add('hide');
  } else {
    hImg.classList.add('hide');
    hEmoji.classList.remove('hide');
    pImg.classList.add('hide');
    pEmoji.classList.remove('hide');
  }

  updateWalletDisplay();
  document.getElementById('riderTrips').textContent = String(riderWallet.trips);
  document.getElementById('riderEarningsToday').textContent = fmt(riderWallet.earnings);
  document.getElementById('riderCashToRemit').textContent = fmt(riderWallet.cashToRemit);
  document.getElementById('riderTotalEarnings').textContent = fmt(riderWallet.earnings);
  document.getElementById('riderTotalTrips').textContent = String(riderWallet.trips);

  const badge = document.getElementById('riderNewReqBadge');
  if (badge) badge.textContent = (liveRequest ? 1 : 0) + ' New';

  const txEl = document.getElementById('riderTxHistory');
  if (txEl) {
    if (!txRows.length) {
      txEl.innerHTML = '<div class="empty">No transactions yet</div>';
    } else {
      txEl.innerHTML = txRows.map(o =>
        '<div class="row"><span><b>#' + o.id + '</b><br><small>' + (o.items || 'Delivery') + '</small></span><b>' + fmt(o.rider_earning || settings.rider_fee || 0) + '</b></div>'
      ).join('');
    }
  }
}

function toggleWalletVisibility() {
  walletHidden = !walletHidden;
  updateWalletDisplay();
}

function updateWalletDisplay() {
  const el = document.getElementById('riderWalletBalance');
  if (!el) return;
  el.textContent = walletHidden ? '₦••••' : fmt(riderWallet.earnings);
}

async function loadVendorRealData(vendorObj) {
  const vName = vendorObj.name || vendorObj.business_name || 'Vendor';
  const vId = vendorObj.vendor_id || vendorObj.id || '—';
  myOpen = vendorObj.is_open !== false;
  vendorPhotoData = vendorObj.photo_url || vendorObj.avatar_url || vendorPhotoData || '';

  document.getElementById('vendorHomeName').textContent = vName;
  document.getElementById('vendorPillInitial').textContent = vName.charAt(0).toUpperCase() || 'V';
  document.getElementById('vendorProfileName').textContent = vName;
  document.getElementById('vendorProfileId').textContent = vId;

  document.getElementById('vpEmail').value = vendorObj.email || '';
  document.getElementById('vpPhone').value = vendorObj.phone || '';
  document.getElementById('vpAddress').value = vendorObj.address || '';
  applyVendorPhotoUI(vendorPhotoData);

  syncStoreStatusUI();

  const myOrders = vendorOrders.filter(o =>
    !o.vendorName || o.vendorName.toLowerCase() === vName.toLowerCase()
  );
  const delivered = myOrders.filter(o => (o.status || '').toLowerCase() === 'delivered');
  const pending = myOrders.filter(o => !['delivered', 'cancelled'].includes((o.status || '').toLowerCase()));
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayOrders = myOrders.filter(o => String(o.date || '').startsWith(todayStr));
  const todayRev = todayOrders
    .filter(o => (o.status || '').toLowerCase() === 'delivered')
    .reduce((s, o) => s + (Number(o.total) || 0), 0);

  const commRate = (Number(settings.vendor_commission) || 10) / 100;
  const availableNet = delivered.reduce((s, o) => s + Math.round((Number(o.total) || 0) * (1 - commRate)), 0);
  const pendingNet = pending.reduce((s, o) => s + Math.round((Number(o.total) || 0) * (1 - commRate)), 0);

  vendorWallet = {
    available: Number(vendorObj.available_balance ?? availableNet) || 0,
    pending: Number(vendorObj.pending_balance ?? pendingNet) || 0,
    totalSales: delivered.reduce((s, o) => s + (Number(o.total) || 0), 0)
  };

  document.getElementById('vendorTodayOrders').textContent = String(todayOrders.length);
  document.getElementById('vendorTodayRev').textContent = fmt(todayRev);
  document.getElementById('vendorAvailable').textContent = fmt(vendorWallet.available);
  document.getElementById('vendorPending').textContent = fmt(vendorWallet.pending);

  const newCntEl = document.getElementById('vendorNewOrdersCount');
  const newBoxEl = document.getElementById('vendorNewOrder');
  if (newCntEl) newCntEl.textContent = String(pending.length);
  if (newBoxEl) {
    if (!pending.length) {
      newBoxEl.innerHTML = '<div class="empty">No new orders yet</div>';
    } else {
      newBoxEl.innerHTML = pending.slice(0, 3).map(o =>
        '<div class="row" onclick="show(\'p-vendor-orders\')"><span><b>#' + o.id + '</b> • ' + o.customer + '<br><small>' + o.items + '</small></span><b>' + fmt(o.total) + '</b></div>'
      ).join('');
    }
  }

  renderVendorMenu();
}

function syncStoreStatusUI() {
  const statusEl = document.getElementById('myStatus');
  const dotEl = document.getElementById('statusDot');
  const subEl = document.getElementById('storeStatusSub');
  const btnEl = document.getElementById('toggleBtn');
  if (!statusEl || !btnEl) return;

  if (myOpen) {
    statusEl.textContent = 'OPEN';
    statusEl.className = 'status-tag open-tag';
    if (dotEl) { dotEl.textContent = '●'; dotEl.className = 'status-dot open-dot'; }
    if (subEl) subEl.textContent = 'Accepting live customer orders';
    btnEl.textContent = '⏻ CLOSE STORE';
    btnEl.className = 'store-toggle-big is-open';
  } else {
    statusEl.textContent = 'CLOSED';
    statusEl.className = 'status-tag closed-tag';
    if (dotEl) { dotEl.textContent = '●'; dotEl.className = 'status-dot closed-dot'; }
    if (subEl) subEl.textContent = 'Store is currently paused for orders';
    btnEl.textContent = '⏻ OPEN STORE';
    btnEl.className = 'store-toggle-big is-closed';
  }
}

async function toggleOpen() {
  myOpen = !myOpen;
  syncStoreStatusUI();
  if (currentVendor && currentVendor.id) {
    try {
      await fetch(SUPABASE_URL + '/rest/v1/vendors?id=eq.' + encodeURIComponent(currentVendor.id), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_open: myOpen })
      });
    } catch (e) {}
  }
}

function show(id) {
  const visible = ALL.find(x => !document.getElementById(x).classList.contains('hide'));
  if (visible && visible !== 'p-login') hist.push(visible);
  ALL.forEach(x => document.getElementById(x).classList.add('hide'));
  document.getElementById(id).classList.remove('hide');
  window.scrollTo(0, 0);

  if (id === 'p-user-shop') renderShops('');
  if (id === 'p-user-cart') renderCart();
  if (id === 'p-user-track') syncUserStatus();
  if (id === 'p-vendor-home') renderVendorMenu();
  if (id === 'p-vendor-orders') renderVendorOrdersQueue();
  if (id === 'p-user-pay') renderPay();
  if (id === 'p-vendor-finance') renderFinance(finFilter);
  if (id === 'p-rider-request') refreshRiderRequest();
}

function goBack() {
  if (hist.length > 0) {
    const prev = hist.pop();
    ALL.forEach(x => document.getElementById(x).classList.add('hide'));
    document.getElementById(prev).classList.remove('hide');
  } else {
    goHome();
  }
}

async function syncCustomerToAdmin(name, email, phone) {
  if (!email) return;
  try {
    const check = await fetch(SUPABASE_URL + '/rest/v1/customers?email=eq.' + encodeURIComponent(email) + '&select=id', { headers });
    const arr = await check.json();
    if (arr && arr.length > 0) {
      await fetch(SUPABASE_URL + '/rest/v1/customers?email=eq.' + encodeURIComponent(email), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ name, phone: phone || '', status: 'active', is_active: true })
      });
    } else {
      await fetch(SUPABASE_URL + '/rest/v1/customers', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, email, phone: phone || '', status: 'active', is_active: true })
      });
    }
  } catch (e) {}
}

async function doRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPass').value;
  const phoneVal = document.getElementById('regPhone').value.trim();
  if (!name || !email || !pass) return alert('Fill Full Name, Email and Password');
  try {
    const res = await fetch(SUPABASE_URL + '/auth/v1/signup', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password: pass, data: { full_name: name, phone: phoneVal } })
    });
    const j = await res.json();
    if (!res.ok) return alert(j.msg || j.message || 'Registration failed');
    await syncCustomerToAdmin(name, email, phoneVal);
    alert('Registered! Now switch to Login with your email.');
    setMode('log');
  } catch (e) {
    alert('Registration failed - check internet');
  }
}

async function login() {
  const email = document.getElementById('logEmail').value.trim();
  const pass = document.getElementById('logPass').value;
  if (!email || !pass) return alert('Enter Email + Password');
  try {
    const res = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password: pass })
    });
    const j = await res.json();
    if (!res.ok) return alert('Incorrect Email or Password. Please Register first.');
    const nm = (j.user && j.user.user_metadata && j.user.user_metadata.full_name) || email;
    const ph = (j.user && j.user.user_metadata && j.user.user_metadata.phone) || '';
    currentUser = { name: nm, email, phone: ph };
    await syncCustomerToAdmin(nm, email, ph);
    document.getElementById('homeName').textContent = nm;
    document.getElementById('profileName').textContent = nm;
    document.getElementById('profileEmail').textContent = email;
    if (ph) document.getElementById('profilePhone').textContent = ph;
    await loadRealData();
    document.getElementById('nav').style.display = 'flex';
    show('p-user-home');
  } catch (e) {
    alert('Login failed - check internet');
  }
}

async function loginPartner() {
  const idOrEmail = document.getElementById('partnerIdInput').value.trim();
  const pass = document.getElementById('partnerPassInput').value;
  if (!idOrEmail || !pass) return alert('Enter your ID / Name / Email and Password from Admin');

  if (partnerRole === 'rider') {
    try {
      const q = 'or=(staff_id.eq.' + encodeURIComponent(idOrEmail) + ',email.eq.' + encodeURIComponent(idOrEmail) + ',name.eq.' + encodeURIComponent(idOrEmail) + ')';
      const r = await fetch(SUPABASE_URL + '/rest/v1/riders?' + q + '&select=*', { headers });
      const arr = await r.json();
      if (!arr || !arr.length) return alert('Rider account not found. Ask Admin to provision your account.');
      if (String(arr[0].password) !== pass) return alert('Incorrect password');
      if (arr[0].status === 'suspended' || arr[0].is_active === false) return alert('Account disabled by Admin.');
      currentRider = arr[0];
      await loadRealData();
      document.getElementById('nav').style.display = 'flex';
      show('p-rider-home');
    } catch (e) {
      alert('Partner login failed');
    }
  } else {
    try {
      const q = 'or=(vendor_id.eq.' + encodeURIComponent(idOrEmail) + ',email.eq.' + encodeURIComponent(idOrEmail) + ',name.eq.' + encodeURIComponent(idOrEmail) + ')';
      const r = await fetch(SUPABASE_URL + '/rest/v1/vendors?' + q + '&select=*', { headers });
      const arr = await r.json();
      if (!arr || !arr.length) return alert('Vendor account not found. Ask Admin to provision your account.');
      if (String(arr[0].password) !== pass) return alert('Incorrect password');
      if (arr[0].status === 'suspended' || arr[0].is_active === false) return alert('Account disabled by Admin.');
      currentVendor = arr[0];
      await loadRealData();
      document.getElementById('nav').style.display = 'flex';
      show('p-vendor-home');
    } catch (e) {
      alert('Partner login failed');
    }
  }
}

async function forgotPass() {
  const email = prompt('Enter your registered email:');
  if (!email) return;
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/recover', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email })
    });
    if (!r.ok) return alert('Could not send reset');
    alert('Reset link sent to ' + email);
  } catch (e) {
    alert('Reset failed');
  }
}

function logout() {
  currentUser = null;
  currentRider = null;
  currentVendor = null;
  document.getElementById('nav').style.display = 'none';
  hist = [];
  ALL.forEach(x => document.getElementById(x).classList.add('hide'));
  document.getElementById('p-login').classList.remove('hide');
  backToCustomerPortal();
}

function goHome() {
  hist = [];
  if (role === 'user') show('p-user-home');
  else if (role === 'rider') show('p-rider-home');
  else if (role === 'vendor') show('p-vendor-home');
  hist = [];
}

function goOrder() {
  if (role === 'user') show('p-user-new');
  else if (role === 'rider') show('p-rider-request');
  else if (role === 'vendor') show('p-vendor-orders');
}

function goProfile() {
  if (role === 'user') show('p-user-profile');
  else if (role === 'rider') show('p-rider-profile');
  else if (role === 'vendor') show('p-vendor-profile');
}

function renderShops(q) {
  const list = document.getElementById('shopList');
  if (!vendors.length) {
    list.innerHTML = '<div class="empty">No vendors yet<br><small>Real vendors from Admin will appear here</small></div>';
    return;
  }
  const filtered = vendors.filter(v =>
    !q ||
    v.name.toLowerCase().includes(q.toLowerCase()) ||
    v.type.toLowerCase().includes(q.toLowerCase())
  );
  if (!filtered.length) {
    list.innerHTML = '<div class="empty">No results</div>';
    return;
  }
  list.innerHTML = filtered.map(v => {
    const idx = vendors.indexOf(v);
    return '<div class="row" onclick="openMenu(' + idx + ')"><span>' + v.name + '<br><small>' + v.type + ' • ' + v.rate + '</small></span><span class="' + (v.open ? 'open' : 'closed') + '">' + (v.open ? '🟢 Open' : '🔴 Closed') + '</span></div>';
  }).join('');
}

function doSearch() {
  renderShops(document.getElementById('searchBox').value);
}

function openMenu(i) {
  const v = vendors[i];
  document.getElementById('menuTitle').textContent = v.name.toUpperCase() + ' MENU';
  document.getElementById('menuStatus').innerHTML = '<span class="' + (v.open ? 'open' : 'closed') + '">' + (v.open ? '🟢 OPEN' : '🔴 CLOSED') + '</span><br><br>';
  const items = v.menu || [];
  document.getElementById('menuItems').innerHTML = items.length
    ? items.map((m, idx) =>
        '<div class="item"><div class="itemImg">' + (m.img || '🍽️') + '</div><div style="flex:1"><b>' + m.n + '</b><br><small>' + (m.d || '') + '</small><br><b>' + fmt(m.p) + '</b></div><button type="button" class="addBtn" onclick="addToCart(' + i + ',' + idx + ')">+ ADD</button></div>'
      ).join('')
    : '<div class="empty">No items yet</div>';
  show('p-user-menu');
}

function addToCart(vi, mi) {
  const v = vendors[vi];
  const item = v.menu[mi];
  cart.push({
    name: item.n,
    price: Number(item.p) || 0,
    img: item.img || '🍽️',
    desc: item.d || '',
    store: v.name
  });
  updateCart();
  alert(item.n + ' added to cart!');
}

function updateCart() {
  document.getElementById('cartCount').textContent = String(cart.length);
  document.querySelectorAll('.cartCount2').forEach(e => { e.textContent = String(cart.length); });
  renderCart();
}

function renderCart() {
  const el = document.getElementById('cartItems');
  const checkoutBtn = document.getElementById('checkoutBtn');
  if (!el) return;

  if (cart.length === 0) {
    el.innerHTML = '<div class="empty">Your cart is empty.</div>';
    document.getElementById('cartTotal').textContent = '';
    if (checkoutBtn) {
      checkoutBtn.disabled = true;
      checkoutBtn.setAttribute('aria-disabled', 'true');
      checkoutBtn.classList.add('btn-disabled');
    }
    return;
  }

  if (checkoutBtn) {
    checkoutBtn.disabled = false;
    checkoutBtn.removeAttribute('aria-disabled');
    checkoutBtn.classList.remove('btn-disabled');
  }

  let total = 0;
  el.innerHTML = cart.map((c, i) => {
    total += Number(c.price) || 0;
    return '<div class="item"><div class="itemImg">' + c.img + '</div><div style="flex:1"><b>' + c.name + '</b><br><small>' + c.store + ' • ' + c.desc + '</small><br><b>' + fmt(c.price) + '</b></div><button type="button" class="addBtn" style="background:#aaa" onclick="removeItem(' + i + ')">✕</button></div>';
  }).join('');
  document.getElementById('cartTotal').textContent = 'Total: ' + fmt(total);
}

function proceedToCheckout() {
  if (cart.length === 0) return;
  show('p-user-pay');
}

function removeItem(i) {
  cart.splice(i, 1);
  updateCart();
}

function previewProfilePhoto(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = function (ev) {
    profilePhotoData = ev.target.result;
    document.getElementById('profilePreview').src = profilePhotoData;
    document.getElementById('profilePreview').style.display = 'block';
    document.getElementById('profilePreviewIcon').style.display = 'none';
    document.getElementById('profileImg').src = profilePhotoData;
    document.getElementById('profileImg').style.display = 'block';
    document.getElementById('profileImgIcon').style.display = 'none';
    localStorage.setItem('masmat_profile_photo', profilePhotoData);
  };
  r.readAsDataURL(f);
}

function saveProfile() {
  const n = document.getElementById('eName').value || document.getElementById('profileName').textContent || '—';
  const e = document.getElementById('eEmail').value || document.getElementById('profileEmail').textContent || '—';
  const p = document.getElementById('ePhone').value || document.getElementById('profilePhone').textContent || '—';
  const a = document.getElementById('eAddr').value || document.getElementById('profileAddr').textContent || '—';
  document.getElementById('profileName').textContent = n;
  document.getElementById('homeName').textContent = n;
  document.getElementById('profileEmail').textContent = e;
  document.getElementById('profilePhone').textContent = p;
  document.getElementById('profileAddr').textContent = a;
  if (profilePhotoData) localStorage.setItem('masmat_profile_photo', profilePhotoData);
  alert('Profile Saved!');
  show('p-user-profile');
}

// 6. VENDOR PROFILE PHOTO & SUPABASE SAVE
function applyVendorPhotoUI(url) {
  const img = document.getElementById('vendorProfileImg');
  const icon = document.getElementById('vendorProfileIcon');
  if (!img || !icon) return;
  if (url) {
    img.src = url;
    img.style.display = 'block';
    icon.style.display = 'none';
  } else {
    img.style.display = 'none';
    icon.style.display = 'flex';
  }
}

function previewVendorPhoto(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = function (ev) {
    vendorPhotoData = ev.target.result;
    applyVendorPhotoUI(vendorPhotoData);
  };
  r.readAsDataURL(f);
}

async function saveVendorProfile() {
  const email = document.getElementById('vpEmail').value.trim();
  const phone = document.getElementById('vpPhone').value.trim();
  const address = document.getElementById('vpAddress').value.trim();

  if (currentVendor) {
    currentVendor.email = email;
    currentVendor.phone = phone;
    currentVendor.address = address;
    if (vendorPhotoData) {
      currentVendor.photo_url = vendorPhotoData;
      currentVendor.avatar_url = vendorPhotoData;
    }

    const filterParam = currentVendor.id
      ? 'id=eq.' + encodeURIComponent(currentVendor.id)
      : 'vendor_id=eq.' + encodeURIComponent(currentVendor.vendor_id || '');

    if (filterParam.split('=')[1]) {
      try {
        const payload = {
          email,
          phone,
          address
        };
        if (vendorPhotoData) {
          payload.photo_url = vendorPhotoData;
          payload.avatar_url = vendorPhotoData;
        }
        const res = await fetch(SUPABASE_URL + '/rest/v1/vendors?' + filterParam, {
          method: 'PATCH',
          headers,
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          console.warn('Vendor profile PATCH returned', res.status);
        }
      } catch (e) {
        alert('Saved locally; could not reach Supabase right now.');
      }
    }
  }

  applyVendorPhotoUI(vendorPhotoData);
  alert('Vendor profile saved!');
}

window.addEventListener('load', () => {
  renderCart();
  syncUserStatus();
  const s = localStorage.getItem('masmat_profile_photo');
  if (s) {
    profilePhotoData = s;
    const pi = document.getElementById('profileImg');
    if (pi) {
      pi.src = s;
      pi.style.display = 'block';
      document.getElementById('profileImgIcon').style.display = 'none';
    }
  }
});

function toggleFaq(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = el.style.display === 'block' ? 'none' : 'block';
}

function openLiveChat() {
  document.getElementById('liveChatBox').classList.remove('hide');
}

async function sendChat() {
  const inp = document.getElementById('chatInput');
  const msg = inp.value.trim();
  if (!msg) return;
  const box = document.getElementById('chatMessages');
  box.innerHTML += '<div><b>You:</b> ' + msg + '</div>';
  inp.value = '';
  try {
    await fetch(SUPABASE_URL + '/rest/v1/complaints', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer_name: document.getElementById('homeName').textContent || 'User',
        email: document.getElementById('profileEmail').textContent || '',
        message: 'LIVE CHAT: ' + msg,
        status: 'open'
      })
    });
  } catch (e) {}
  setTimeout(() => {
    box.innerHTML += '<div style="color:#1a2f4a"><b>Admin:</b> Thanks, we received your message. We are checking now.</div>';
  }, 1200);
}

function calcRealFare() {
  const pickup = document.getElementById('pickupLoc').value;
  const drop = document.getElementById('dropLoc').value;
  if (!pickup || !drop) return alert('Enter Pickup + Drop-off');
  document.getElementById('newFare').textContent = fmt(settings.customer_delivery_fee);
  document.getElementById('newDist').textContent = 'Calculating on map...';
  document.getElementById('newTime').textContent = '-';
}

function selectVehicle(v) {
  selectedVehicle = v;
  alert(v + ' Selected');
}

function getCartTotal() {
  return cart.reduce((a, c) => a + (Number(c.price) || 0), 0);
}

function getFinalTotal() {
  return Math.max(0, getCartTotal() - promoDiscount);
}

async function applyPromo() {
  const code = document.getElementById('promoCodeInput').value.trim().toUpperCase();
  if (!code) return alert('Enter Promo Code');
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/promos?code=eq.' + encodeURIComponent(code) + '&is_active=eq.true&select=*', { headers });
    const arr = await r.json();
    if (!arr || !arr.length) return alert('Invalid / Expired / Disabled Promo Code');
    activePromo = arr[0];
    const total = getCartTotal();
    if (Number(activePromo.min_order || 0) > 0 && total < Number(activePromo.min_order)) {
      return alert('This promo needs min order ' + fmt(activePromo.min_order));
    }
    promoDiscount = activePromo.type === 'percent'
      ? Math.round(total * Number(activePromo.value) / 100)
      : Number(activePromo.value);
    const newTotal = getFinalTotal();
    document.getElementById('promoMsg').textContent = 'Promo Applied: -' + fmt(promoDiscount) + ' | New Total: ' + fmt(newTotal);
    document.getElementById('payTotal').textContent = 'Total to Pay: ' + fmt(newTotal) + ' (Discount ' + fmt(promoDiscount) + ')';
    document.getElementById('payBtnTotal').textContent = fmt(newTotal);
  } catch (e) {
    alert('Promo check failed');
  }
}

async function submitComplaint() {
  const msg = document.getElementById('complaintText').value.trim();
  if (!msg) return alert('Type your complaint first');
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/complaints', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer_name: document.getElementById('homeName').textContent || 'User',
        email: document.getElementById('profileEmail').textContent || '',
        message: msg,
        status: 'open'
      })
    });
    if (!res.ok) throw new Error('fail');
    alert('Complaint Sent to Admin!');
    document.getElementById('complaintText').value = '';
  } catch (e) {
    alert('Complaint failed');
  }
}

function renderPay() {
  const el = document.getElementById('paySummary');
  const total = getCartTotal();
  activePromo = null;
  promoDiscount = 0;
  const msgEl = document.getElementById('promoMsg');
  if (msgEl) msgEl.textContent = '';
  const inp = document.getElementById('promoCodeInput');
  if (inp) inp.value = '';
  if (cart.length === 0) {
    el.innerHTML = '<div class="empty">No items in cart.</div>';
  } else {
    el.innerHTML = cart.map(c =>
      '<div class="row"><span>' + c.img + ' ' + c.name + '</span><b>' + fmt(c.price) + '</b></div>'
    ).join('');
  }
  document.getElementById('payTotal').textContent = 'Total to Pay: ' + fmt(total);
  document.getElementById('payBtnTotal').textContent = fmt(total);
}

function selPay(el, m) {
  payMethod = m;
  document.querySelectorAll('.payOpt').forEach(x => x.classList.remove('sel'));
  el.classList.add('sel');
  document.getElementById('payMsg').textContent = 'Selected: ' + m;
}

function payNow() {
  const total = getFinalTotal();
  if (cart.length === 0) return alert('Cart is empty');
  if (payMethod === 'Cash on Delivery') {
    finishOrder('Cash on Delivery', total);
    return;
  }
  if (typeof PaystackPop === 'undefined' || PAYSTACK_PUBLIC_KEY.indexOf('PASTE_') === 0) {
    finishOrder('Paystack', total);
    return;
  }
  const h = PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: (currentUser && currentUser.email) || document.getElementById('logEmail').value || 'customer@masmat.ng',
    amount: total * 100,
    currency: 'NGN',
    ref: 'MASMAT-' + Date.now(),
    callback: function (res) {
      finishOrder('Paystack - ' + res.reference, total);
    },
    onClose: function () {
      alert('Payment cancelled');
    }
  });
  h.openIframe();
}

async function finishOrder(pay, total) {
  const vendorName = (cart[0] && cart[0].store) || (currentVendor && (currentVendor.name || currentVendor.business_name)) || 'Vendor';
  const itemsStr = cart.map(c => c.name).join(', ');
  const dropAddr = document.getElementById('dropLoc') ? document.getElementById('dropLoc').value : '';
  const orderId = 'ORD-' + String(Date.now()).slice(-5);

  activeOrder = {
    id: orderId,
    customer: (currentUser && currentUser.name) || document.getElementById('homeName').textContent || 'Customer',
    items: itemsStr,
    total,
    status: 'pending',
    vendorName,
    riderName: '',
    riderStaffId: '',
    riderVehicle: '',
    riderPhone: '',
    riderPhoto: '',
    eta: '15-20 mins'
  };
  orderStatus = 'pending';

  try {
    await fetch(SUPABASE_URL + '/rest/v1/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: orderId,
        customer_name: activeOrder.customer,
        items: itemsStr,
        total,
        status: 'pending',
        payment_method: pay + (activePromo ? ' | Promo:' + activePromo.code : '') + (promoDiscount > 0 ? ' | Discount:' + promoDiscount : ''),
        address: dropAddr,
        vendor_name: vendorName
      })
    });
  } catch (e) {}

  vendorOrders.unshift({
    id: orderId,
    customer: activeOrder.customer,
    items: itemsStr,
    total,
    date: new Date().toISOString(),
    status: 'pending',
    pay,
    addr: dropAddr,
    vendorName
  });

  cart = [];
  activePromo = null;
  promoDiscount = 0;
  updateCart();
  syncUserStatus();
  renderVendorOrdersQueue();
  show('p-user-track');
}

function confirmDelivery() {
  const pickup = document.getElementById('vehPickup').value || 'Pickup';
  const drop = document.getElementById('vehDrop').value || 'Drop-off';
  const orderId = 'DLV-' + String(Date.now()).slice(-5);
  activeOrder = {
    id: orderId,
    items: selectedVehicle + ' (' + pickup + ' → ' + drop + ')',
    status: 'preparing',
    vendorName: pickup,
    riderName: '',
    riderStaffId: '',
    riderVehicle: selectedVehicle,
    eta: '15 mins'
  };
  orderStatus = 'preparing';
  syncUserStatus();
  show('p-user-track');
}

// VENDOR MENU CRUD
function addVendorItem() {
  const n = document.getElementById('vName').value.trim();
  const d = document.getElementById('vDesc').value.trim();
  const pr = document.getElementById('vPrice').value.trim();
  const ph = document.getElementById('vPhoto').value.trim();
  const idx = document.getElementById('editIdx').value;
  if (!n || !pr) return alert('Enter Item Name and Price in Naira');

  if (!vendors.length) {
    vendors.push({
      name: currentVendor ? (currentVendor.name || currentVendor.business_name || 'My Store') : 'My Store',
      type: 'Restaurant',
      rate: '-',
      open: myOpen,
      menu: []
    });
  }
  const targetVendor = currentVendor
    ? (vendors.find(v => v.name === (currentVendor.name || currentVendor.business_name)) || vendors[0])
    : vendors[0];

  const itemObj = {
    img: ph || '🍽️',
    n,
    d: d || 'Fresh and tasty',
    p: Number(pr) || 0
  };

  if (idx !== '-1') {
    targetVendor.menu[Number(idx)] = itemObj;
  } else {
    targetVendor.menu.push(itemObj);
  }
  cancelEdit();
  renderVendorMenu();
}

function editVendorItem(i) {
  const targetVendor = currentVendor
    ? (vendors.find(v => v.name === (currentVendor.name || currentVendor.business_name)) || vendors[0])
    : vendors[0];
  const m = targetVendor.menu[i];
  document.getElementById('vName').value = m.n;
  document.getElementById('vDesc').value = m.d;
  document.getElementById('vPrice').value = m.p;
  document.getElementById('vPhoto').value = (m.img && m.img.startsWith('http')) ? m.img : '';
  document.getElementById('editIdx').value = String(i);
  document.getElementById('vSaveBtn').textContent = 'Save Changes';
  document.getElementById('vCancelBtn').style.display = 'block';
}

function cancelEdit() {
  document.getElementById('vName').value = '';
  document.getElementById('vDesc').value = '';
  document.getElementById('vPrice').value = '';
  document.getElementById('vPhoto').value = '';
  document.getElementById('editIdx').value = '-1';
  document.getElementById('vSaveBtn').textContent = '+ Add Item to Menu';
  document.getElementById('vCancelBtn').style.display = 'none';
}

function deleteVendorItem(i) {
  const targetVendor = currentVendor
    ? (vendors.find(v => v.name === (currentVendor.name || currentVendor.business_name)) || vendors[0])
    : vendors[0];
  if (!confirm('Delete ' + targetVendor.menu[i].n + '?')) return;
  targetVendor.menu.splice(i, 1);
  renderVendorMenu();
}

function renderVendorMenu() {
  const el = document.getElementById('vendorMenuList');
  const cntEl = document.getElementById('vendorMenuCount');
  if (!el) return;
  const targetVendor = vendors.length
    ? (currentVendor ? (vendors.find(v => v.name === (currentVendor.name || currentVendor.business_name)) || vendors[0]) : vendors[0])
    : null;
  const menu = (targetVendor && targetVendor.menu) || [];
  if (cntEl) cntEl.textContent = menu.length + ' items';
  if (!menu.length) {
    el.innerHTML = '<div class="empty">No items yet — Add your first real item using the form above.</div>';
    return;
  }
  el.innerHTML = menu.map((m, i) => {
    const thumb = (m.img && m.img.startsWith('http'))
      ? '<img src="' + m.img + '" alt="' + m.n + '" style="width:46px;height:46px;border-radius:10px;object-fit:cover">'
      : '<div class="itemImg">' + (m.img || '🍽️') + '</div>';
    return '<div class="item">' + thumb + '<div style="flex:1"><b>' + m.n + '</b><br><small>' + m.d + '</small><br><b>' + fmt(m.p) + '</b></div><div><button type="button" class="badge" onclick="editVendorItem(' + i + ')">Edit</button> <button type="button" class="badge" style="background:#e74c3c" onclick="deleteVendorItem(' + i + ')">Delete</button></div></div>';
  }).join('');
}

// 2 & 7. CUSTOMER LIVE TRACKING SYNC
function syncUserStatus() {
  const noActiveBox = document.getElementById('noActiveOrderBox');
  const activeBox = document.getElementById('activeOrderTrackBox');
  const home = document.getElementById('homeOrderStatus');
  const homeId = document.getElementById('homeOrderId');

  const isActive = Boolean(activeOrder && orderStatus && orderStatus !== 'delivered' && orderStatus !== 'cancelled');

  if (!isActive) {
    if (home) home.textContent = '⏳ No active order yet';
    if (homeId) homeId.textContent = '—';
    if (noActiveBox) noActiveBox.classList.remove('hide');
    if (activeBox) activeBox.classList.add('hide');
    return;
  }

  if (noActiveBox) noActiveBox.classList.add('hide');
  if (activeBox) activeBox.classList.remove('hide');
  if (homeId) homeId.textContent = activeOrder.id || 'LIVE';

  const banner = document.getElementById('trackBannerStatus');
  const s = document.getElementById('liveStatus');
  const sub = document.getElementById('liveSub');
  const stepPicked = document.getElementById('stepPickedUp');
  const stepDeliv = document.getElementById('stepDelivered');
  const onWayMsg = document.getElementById('trackOnWayText');

  if (stepPicked) stepPicked.textContent = '○ Picked Up';
  if (stepDeliv) stepDeliv.textContent = '○ Delivered';
  if (onWayMsg) onWayMsg.textContent = '';

  if (orderStatus === 'pending' || orderStatus === 'preparing' || orderStatus === 'accepted') {
    if (banner) banner.textContent = 'Order is being prepared';
    if (s) s.textContent = '🍳 Order is being prepared';
    if (sub) sub.textContent = 'Vendor is preparing your order.';
  } else if (orderStatus === 'lookingForRider') {
    if (banner) banner.textContent = 'SEARCHING FOR NEARBY RIDERS...';
    if (s) s.textContent = '🔍 Searching for nearby riders...';
    if (sub) sub.textContent = 'Order is ready and requesting an available rider.';
  } else if (orderStatus === 'riderAssigned' || orderStatus === 'pickedUp' || orderStatus === 'delivering') {
    if (banner) banner.textContent = 'TRACK YOUR ORDER';
    if (s) s.textContent = '✓ Picked Up — Rider on the way';
    if (sub) sub.textContent = 'Live route from Vendor to your location.';
    if (stepPicked) stepPicked.textContent = '✓ Picked Up';
    if (onWayMsg) onWayMsg.textContent = 'Order #' + (activeOrder.id || '') + ' is on the way';
  }

  if (home && s) home.textContent = s.textContent;

  const rNameEl = document.getElementById('trackRiderName');
  const rVehEl = document.getElementById('trackRiderVehicle');
  const rIdEl = document.getElementById('trackRiderId');
  const rEtaEl = document.getElementById('trackRiderEta');
  const rPickEl = document.getElementById('trackPickupVendor');
  const rPhotoEl = document.getElementById('trackRiderPhoto');
  const rEmojiEl = document.getElementById('trackRiderAvatarFallback');

  if (rNameEl) rNameEl.textContent = activeOrder.riderName || 'Not assigned yet';
  if (rVehEl) rVehEl.textContent = activeOrder.riderVehicle || '—';
  if (rIdEl) rIdEl.textContent = activeOrder.riderStaffId || '—';
  if (rEtaEl) rEtaEl.textContent = activeOrder.eta || '—';
  if (rPickEl) rPickEl.textContent = activeOrder.vendorName || 'Vendor';

  if (activeOrder.riderPhoto && rPhotoEl && rEmojiEl) {
    rPhotoEl.src = activeOrder.riderPhoto;
    rPhotoEl.classList.remove('hide');
    rEmojiEl.classList.add('hide');
  } else if (rPhotoEl && rEmojiEl) {
    rPhotoEl.classList.add('hide');
    rEmojiEl.classList.remove('hide');
  }
}

function callAssignedRider() {
  if (activeOrder && activeOrder.riderPhone) {
    window.location.href = 'tel:' + activeOrder.riderPhone;
  } else {
    alert('Calling assigned rider...');
  }
}

async function cancelActiveOrder() {
  if (!activeOrder) return;
  if (!confirm('Cancel this order?')) return;
  const oid = activeOrder.id;
  orderStatus = 'cancelled';
  activeOrder = null;
  if (oid) {
    try {
      await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(oid), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'cancelled' })
      });
    } catch (e) {}
  }
  syncUserStatus();
}

// 7. ORDER FLOW: VENDOR -> RIDER -> CUSTOMER LIVE SYNC
function setVendorOrderTab(tab) {
  vendorOrderTab = tab;
  ['all', 'pending', 'transit', 'delivered'].forEach(t => {
    const el = document.getElementById('om-' + t);
    if (el) el.classList.toggle('on', t === tab);
  });
  renderVendorOrdersQueue();
}

function renderVendorOrdersQueue() {
  const listEl = document.getElementById('vendorOrderQueueList');
  const actBox = document.getElementById('vendorActiveOrderActions');
  if (!listEl) return;

  const all = vendorOrders;
  const pending = all.filter(o => ['pending', 'accepted', 'preparing', 'lookingForRider'].includes((o.status || '').toLowerCase()));
  const transit = all.filter(o => ['riderAssigned', 'pickedUp', 'delivering', 'in_transit'].includes((o.status || '').toLowerCase()));
  const delivered = all.filter(o => (o.status || '').toLowerCase() === 'delivered');

  if (document.getElementById('cntAll')) document.getElementById('cntAll').textContent = String(all.length);
  if (document.getElementById('cntPending')) document.getElementById('cntPending').textContent = String(pending.length);
  if (document.getElementById('cntTransit')) document.getElementById('cntTransit').textContent = String(transit.length);
  if (document.getElementById('cntDelivered')) document.getElementById('cntDelivered').textContent = String(delivered.length);

  let rows = all;
  if (vendorOrderTab === 'pending') rows = pending;
  else if (vendorOrderTab === 'transit') rows = transit;
  else if (vendorOrderTab === 'delivered') rows = delivered;

  const hasCurrent = Boolean(activeOrder && orderStatus && orderStatus !== 'delivered' && orderStatus !== 'cancelled');
  if (actBox) {
    if (hasCurrent || rows.length > 0) {
      actBox.classList.remove('hide');
      document.getElementById('vendorOrderStatus').textContent = orderStatus || (rows[0] && rows[0].status) || 'Pending';
    } else {
      actBox.classList.add('hide');
    }
  }

  if (!rows.length) {
    listEl.innerHTML =
      '<div class="empty-box-icon">📦</div>' +
      '<div class="empty-title">No Orders Recorded Yet</div>' +
      '<div class="empty-desc">Ensure your store status is set to OPEN and your menu items are listed to start receiving orders.</div>';
    return;
  }

  listEl.innerHTML = rows.map(o =>
    '<div class="row"><span><b>#' + o.id + ' - ' + o.customer + '</b><br><small>' + o.items + '</small></span><span style="text-align:right"><b>' + fmt(o.total) + '</b><br><small>' + o.status + '</small></span></div>'
  ).join('');
}

async function vendorAccept() {
  if (!activeOrder && vendorOrders.length) {
    activeOrder = { ...vendorOrders[0] };
  }
  if (!activeOrder) activeOrder = { id: 'ORD-LIVE', items: 'Customer Order', vendorName: (currentVendor && currentVendor.name) || 'Vendor' };
  orderStatus = 'preparing';
  activeOrder.status = 'preparing';
  document.getElementById('vendorOrderStatus').textContent = 'Order is being prepared';
  if (activeOrder.id) {
    try {
      await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(activeOrder.id), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'preparing' })
      });
    } catch (e) {}
  }
  syncUserStatus();
  renderVendorOrdersQueue();
}

function vendorDonePreparingSearchRider() {
  orderStatus = 'lookingForRider';
  if (!activeOrder) {
    activeOrder = { id: 'ORD-LIVE', items: 'Customer Order', vendorName: (currentVendor && currentVendor.name) || 'Vendor' };
  }
  activeOrder.status = 'lookingForRider';
  document.getElementById('vendorOrderStatus').textContent = 'Searching for nearby riders...';
  const searchCard = document.getElementById('vendorRiderSearchCard');
  if (searchCard) searchCard.classList.remove('hide');
  syncUserStatus();
  goHome();
}

async function requestRiderForPickup() {
  orderStatus = 'lookingForRider';
  if (!activeOrder) activeOrder = { id: 'ORD-LIVE', items: 'Order', vendorName: (currentVendor && currentVendor.name) || 'Vendor' };
  liveRequest = {
    id: activeOrder.id || ('REQ-' + Date.now()),
    from: activeOrder.vendorName || (currentVendor && currentVendor.name) || 'Vendor',
    items: activeOrder.items || 'Delivery Order',
    status: 'waiting'
  };
  try {
    await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(activeOrder.id), {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'lookingForRider' })
    });
  } catch (e) {}
  const badge = document.getElementById('riderNewReqBadge');
  if (badge) badge.textContent = '1 New';
  syncUserStatus();
  refreshRiderRequest();
  alert('Delivery request sent to nearby/online riders!');
}

function refreshRiderRequest() {
  const body = document.getElementById('riderReqBody');
  const acc = document.getElementById('riderAcceptBtn');
  const rej = document.getElementById('riderRejectBtn');
  if (!body) return;
  if (!liveRequest) {
    body.innerHTML = '<div class="empty">No live requests yet — new real orders will appear here</div>';
    if (acc) acc.style.opacity = '0.4';
    if (rej) rej.style.opacity = '0.4';
    return;
  }
  body.innerHTML = '<div><b>' + liveRequest.id + '</b><br>Pickup: ' + liveRequest.from + ' • ' + liveRequest.items + '<br><small>Status: Waiting for rider response</small></div>';
  if (acc) acc.style.opacity = '1';
  if (rej) rej.style.opacity = '1';
}

async function riderAccept() {
  if (!liveRequest) return alert('No live delivery request to accept.');
  const rName = (currentRider && (currentRider.name || currentRider.full_name)) || 'Assigned Rider';
  const rStaff = (currentRider && currentRider.staff_id) || '—';
  const rVeh = (currentRider && currentRider.vehicle_type) || selectedVehicle || 'Bike';
  const rPhone = (currentRider && currentRider.phone) || '';
  const rPhoto = (currentRider && (currentRider.photo_url || currentRider.avatar_url)) || '';

  if (!activeOrder) {
    activeOrder = { id: liveRequest.id, items: liveRequest.items, vendorName: liveRequest.from };
  }
  activeOrder.riderName = rName;
  activeOrder.riderStaffId = rStaff;
  activeOrder.riderVehicle = rVeh;
  activeOrder.riderPhone = rPhone;
  activeOrder.riderPhoto = rPhoto;
  activeOrder.eta = '12 mins';
  orderStatus = 'riderAssigned';
  activeOrder.status = 'riderAssigned';

  try {
    await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(activeOrder.id), {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'riderAssigned',
        rider_name: rName,
        rider_staff_id: rStaff,
        rider_vehicle: rVeh
      })
    });
  } catch (e) {}

  liveRequest = null;
  const badge = document.getElementById('riderNewReqBadge');
  if (badge) badge.textContent = '0 New';
  syncUserStatus();
  show('p-rider-pickup');
}

function riderReject() {
  if (!liveRequest) return alert('No live delivery request to decline.');
  if (!confirm('Decline this delivery request?')) return;
  liveRequest = null;
  const badge = document.getElementById('riderNewReqBadge');
  if (badge) badge.textContent = '0 New';
  refreshRiderRequest();
  show('p-rider-home');
}

async function riderPickedUp() {
  orderStatus = 'pickedUp';
  if (activeOrder) {
    activeOrder.status = 'pickedUp';
    try {
      await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(activeOrder.id), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'pickedUp' })
      });
    } catch (e) {}
  }
  syncUserStatus();
  show('p-rider-deliver');
}

function confirmRiderPayment(method) {
  const amt = prompt('How much did customer pay? Enter amount in Naira');
  if (!amt) return;
  if (method === 'Cash' || method === 'Transfer') {
    riderWallet.cashToRemit += Number(amt) || 0;
    document.getElementById('riderCashToRemit').textContent = fmt(riderWallet.cashToRemit);
  }
}

async function riderDelivered() {
  const finishedId = activeOrder && activeOrder.id;
  orderStatus = 'delivered';
  if (activeOrder) activeOrder.status = 'delivered';

  if (finishedId) {
    try {
      await fetch(SUPABASE_URL + '/rest/v1/orders?id=eq.' + encodeURIComponent(finishedId), {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'delivered' })
      });
    } catch (e) {}
  }

  activeOrder = null;
  syncUserStatus();

  const earn = Number(settings.rider_fee) || 0;
  riderWallet.earnings += earn;
  riderWallet.trips += 1;
  renderRiderHome();
  show('p-rider-earnings');
}

function toggleOnline() {
  riderOnline = !riderOnline;
  const lbl = document.getElementById('riderOnlineLabel');
  if (lbl) {
    lbl.textContent = riderOnline ? '● Online - Available' : '● Offline - Unavailable';
    lbl.className = riderOnline ? 'online-dot-text' : 'offline-dot-text';
  }
}

async function requestWithdrawal() {
  const amt = vendorWallet.available;
  if (amt < Number(settings.min_vendor_withdrawal || 0)) {
    return alert('Minimum withdrawal is ' + fmt(settings.min_vendor_withdrawal) + '. Your available is ' + fmt(amt));
  }
  if (!confirm('Request withdrawal of ' + fmt(amt) + '? Admin approves Mon & Thu.')) return;
  try {
    await fetch(SUPABASE_URL + '/rest/v1/withdrawals', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        vendor_id: currentVendor ? (currentVendor.vendor_id || currentVendor.id || '') : '',
        amount: amt,
        status: 'pending'
      })
    });
  } catch (e) {}
  vendorWallet.available = 0;
  document.getElementById('vendorAvailable').textContent = fmt(0);
  alert('Withdrawal request submitted.');
}

function showFin(f) {
  finFilter = f;
  ['tab-del', 'tab-can', 'tab-all'].forEach(id => document.getElementById(id).classList.remove('on'));
  if (f === 'delivered') document.getElementById('tab-del').classList.add('on');
  if (f === 'cancelled') document.getElementById('tab-can').classList.add('on');
  if (f === 'all') document.getElementById('tab-all').classList.add('on');
  renderFinance(f);
}

function renderFinance(f) {
  finFilter = f || finFilter;
  const del = vendorOrders.filter(o => (o.status || '').toLowerCase() === 'delivered');
  const can = vendorOrders.filter(o => (o.status || '').toLowerCase() === 'cancelled');
  const totalSales = del.reduce((a, o) => a + (Number(o.total) || 0), 0);
  document.getElementById('finSales').textContent = fmt(totalSales);
  document.getElementById('finSalesCount').textContent = del.length + ' delivered orders';
  document.getElementById('finDelivered').textContent = String(del.length);
  document.getElementById('finCancelled').textContent = String(can.length);

  const list = finFilter === 'all' ? vendorOrders : finFilter === 'delivered' ? del : can;
  document.getElementById('finList').innerHTML = list.length
    ? list.map(o => {
        const idx = vendorOrders.indexOf(o);
        return '<div class="row" onclick="showOrderDetail(' + idx + ')"><span><b>#' + o.id + ' - ' + o.customer + '</b><br><small>' + o.items + ' • ' + o.date + '</small></span><span style="text-align:right"><b>' + fmt(o.total) + '</b><br><small style="color:' + (o.status === 'delivered' ? 'green' : 'red') + '">' + (o.status === 'delivered' ? '✅ Delivered' : '❌ ' + o.status) + '</small></span></div>';
      }).join('')
    : '<div class="empty">No orders yet - real orders will appear here</div>';
  document.getElementById('finDetail').style.display = 'none';
}

function showOrderDetail(idx) {
  const o = vendorOrders[idx];
  if (!o) return;
  document.getElementById('finDetail').style.display = 'block';
  document.getElementById('finDetailBody').innerHTML =
    '<div class="row"><span>Order ID</span><b>#' + o.id + '</b></div>' +
    '<div class="row"><span>Customer</span><b>' + o.customer + '</b></div>' +
    '<div class="row"><span>Items</span><b>' + o.items + '</b></div>' +
    '<div class="row"><span>Total</span><b>' + fmt(o.total) + '</b></div>' +
    '<div class="row"><span>Date</span><b>' + o.date + '</b></div>' +
    '<div class="row"><span>Payment</span><b>' + o.pay + '</b></div>' +
    '<div class="row"><span>Address</span><b>' + o.addr + '</b></div>' +
    '<div class="row"><span>Status</span><b>' + String(o.status || '').toUpperCase() + '</b></div>';
}

loadRealData();
