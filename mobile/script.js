const SUPABASE_URL='https://honkbyeqzbevrkpznhku.supabase.co';
const SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhvbmtieWVxemJldnJrcHpuaGt1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc1MDgzOTEsImV4cCI6MjA3MzA4NDM5MX0.T9k5kF3I0X4NkJh2FZz8yK7aD4vQ7m6X8yZqW1aB2c';
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json','Prefer':'return=representation'};
const PAYSTACK_PUBLIC_KEY='pk_test_83e4f9bbfdbafcfc0a34a9ff6b0e37c7a54dc9b6';
const ADMIN_EMAIL='masmatlogistics@gmail.com';
const ALL=['p-login','p-user-home','p-user-shop','p-user-menu','p-user-cart','p-user-support','p-user-profile','p-user-edit','p-user-track','p-user-address','p-user-pay','p-user-new','p-user-vehicle','p-user-rate','p-rider-home','p-rider-request','p-rider-pickup','p-rider-deliver','p-rider-earnings','p-rider-profile','p-vendor-home','p-vendor-add','p-vendor-menu-page','p-vendor-reviews','p-vendor-history','p-vendor-orders','p-vendor-finance','p-vendor-profile'];
let hist=[],role='user',cart=[],cartType='shop',currentUser=null,currentRider=null,currentVendor=null,activeOrder=null,lastOrder=null,orderStatus=null,trackedRider=null,pendingRatingOrder=null;
let allVendors=[],allOrders=[],allRiders=[],currentVendorMenu=[],vendorFilter='all',finFilter='delivered',chosenVendor=null,chosenPay='Card',appliedPromo=null,activeChatOrderId=null,pendingVendorSelection=null,vendorSearchRiderTimer=null,riderOnline=true,showWallet=true,gpsWatchId=null,gpsTimer=null;
let deliveryFee=0,deliveryKm=0,deliveryMins=0,deliveryCoords=null,pickupCoords=null,shopLat=null,shopLng=null,shopAddress='';

// --- FIX 1+2+3 HELPERS ---
let orderContacts={user:'',vendor:'',rider:''};
function _cleanPhone(p){if(!p)return '';p=String(p).replace(/[^0-9+]/g,'');if(p.length===11&&p.charAt(0)==='0')p='+234'+p.slice(1);return p;}
function callContact(roleName){
  let phone=_cleanPhone(orderContacts[roleName]||'');
  if(!phone){alert('Phone number not available for this order yet.');return;}
  window.location.href='tel:'+phone;
}
function isMyOrder(o){
  if(!o)return false;
  if(role==='user'&&currentUser)return (o.customer_id&&currentUser.customer_id&&String(o.customer_id)===String(currentUser.customer_id))||(o.customer_email&&currentUser.email&&String(o.customer_email).toLowerCase()===String(currentUser.email).toLowerCase())||(o.customer&&currentUser.name&&String(o.customer)===String(currentUser.name));
  if(role==='vendor'&&currentVendor)return String(o.vendor_uuid||o.vendor_id||'')===String(currentVendor.id);
  if(role==='rider'&&currentRider)return String(o.rider_id||'')===String(currentRider.id);
  return false;
}
function isActiveStatus(s){return !!s&&!['delivered','cancelled','vendor_rejected'].includes(s);}
async function loadOrderContacts(o){
  orderContacts={user:'',vendor:'',rider:''};
  if(!o)return;
  try{
    if(o.customer_id){let r=await fetch(SUPABASE_URL+'/rest/v1/mm_customers?id=eq.'+o.customer_id+'&select=phone,email',{headers});let d=await r.json();if(d&&d[0])orderContacts.user=d[0].phone||'';}
    if(!orderContacts.user&&o.customer_email){let r=await fetch(SUPABASE_URL+'/rest/v1/mm_customers?email=eq.'+encodeURIComponent(o.customer_email)+'&select=phone',{headers});let d=await r.json();if(d&&d[0])orderContacts.user=d[0].phone||'';}
  }catch(e){}
  try{
    if(o.vendor_uuid){let r=await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?id=eq.'+o.vendor_uuid+'&select=phone',{headers});let d=await r.json();if(d&&d[0])orderContacts.vendor=d[0].phone||'';}
    if(!orderContacts.vendor&&currentVendor)orderContacts.vendor=currentVendor.phone||'';
  }catch(e){}
  try{
    if(o.rider_id){let r=await fetch(SUPABASE_URL+'/rest/v1/mm_riders?id=eq.'+o.rider_id+'&select=phone',{headers});let d=await r.json();if(d&&d[0])orderContacts.rider=d[0].phone||'';}
    if(!orderContacts.rider&&trackedRider)orderContacts.rider=trackedRider.phone||'';
  }catch(e){}
  window.__contacts=orderContacts;
}
function updateCallButtons(){
  let st=orderStatus;
  let showEl=(id,on)=>{let el=document.getElementById(id);if(el)el.style.display=on?'block':'none';};
  showEl('callVendorBtn',role==='user'&&!!activeOrder&&['preparing','prepared','lookingForRider','riderAssigned','pickedUp','delivering'].includes(st));
  showEl('callRiderBtn',role==='user'&&!!activeOrder&&['riderAssigned','pickedUp','delivering'].includes(st));
  showEl('callRiderBtn2',role==='user'&&!!activeOrder&&['riderAssigned','pickedUp','delivering'].includes(st));
  showEl('vendorCallRiderBtn',role==='vendor'&&!!activeOrder&&['riderAssigned','pickedUp','delivering'].includes(st));
  showEl('vendorCallUserBtn',role==='vendor'&&!!activeOrder&&['riderAssigned','pickedUp','delivering'].includes(st));
  let riderOn=role==='rider'&&!!activeOrder&&['riderAssigned','pickedUp','delivering'].includes(st);
  showEl('riderCallVendorBtn',riderOn);showEl('riderCallUserBtn',riderOn);
  showEl('riderCallVendorBtn2',riderOn);showEl('riderCallUserBtn2',riderOn);
}
function clearPendingRating(){
  pendingRatingOrder=null;window._ratedForOrder=null;
  try{localStorage.removeItem('masmat_pending_rating');sessionStorage.removeItem('masmat_pending_rating');}catch(e){}
}
function saveActive(){
  try{
    if(activeOrder&&activeOrder.uuid&&isActiveStatus(activeOrder.status)&&(isMyOrder(activeOrder)||(!currentUser&&!currentVendor&&!currentRider))){
      localStorage.setItem('masmat_active_order',JSON.stringify(activeOrder));
    }else localStorage.removeItem('masmat_active_order');
  }catch(e){}
  try{if(lastOrder)localStorage.setItem('masmat_last_order',JSON.stringify(lastOrder));}catch(e){}
}
function restoreActive(){
  try{
    let s=localStorage.getItem('masmat_active_order');
    if(s){let o=JSON.parse(s);
      if(o&&isActiveStatus(o.status)){activeOrder=o;orderStatus=o.status;}
      else localStorage.removeItem('masmat_active_order');
    }
  }catch(e){}
  try{let l=localStorage.getItem('masmat_last_order');if(l)lastOrder=JSON.parse(l);}catch(e){}
}
function show(id){
  if(id==='p-user-rate'&&!currentUser){id='p-login';}
  if(!currentUser&&!currentRider&&!currentVendor)clearPendingRating();
  let visible=ALL.find(x=>!document.getElementById(x).classList.contains('hide'));
  if(visible&&visible!=='p-login')hist.push(visible);
  ALL.forEach(x=>document.getElementById(x).classList.add('hide'));
  document.getElementById(id).classList.remove('hide');
  window.scrollTo(0,0);
  if(id==='p-user-home')loadPromos();
  if(id==='p-user-shop')renderShops('');
  if(id==='p-user-cart')renderCart();
  if(id==='p-vendor-home'){renderVendorMenuPage();renderVendorHome();}
  if(id==='p-vendor-menu-page')renderVendorMenuPage();
  if(id==='p-vendor-reviews')loadVendorReviews();
  if(id==='p-vendor-history')filterVendorHistory('all');
  if(id==='p-user-pay')renderPay();
  if(id==='p-vendor-finance')renderFinance(finFilter);
  if(id==='p-vendor-orders'){loadRealData().then(()=>{filterVendorOrders('all');renderVendorCurrent();});}
  if(id==='p-rider-request')refreshRiderRequest();
  if(id==='p-user-track')syncAll();
  updateCallButtons();
}
function goBack(){
  let rateEl=document.getElementById('p-user-rate');
  if(rateEl&&!rateEl.classList.contains('hide')&&!currentUser){show('p-login');return;}
  if(hist.length>0){let prev=hist.pop();ALL.forEach(x=>document.getElementById(x).classList.add('hide'));document.getElementById(prev).classList.remove('hide');}
  else goHome();
}
function goHome(){
  hist=[];
  if(!currentUser&&!currentRider&&!currentVendor){show('p-login');return;}
  if(role==='user')show('p-user-home');
  if(role==='rider')show('p-rider-home');
  if(role==='vendor')show('p-vendor-home');
  hist=[];
}
function goOrder(){if(role==='user')show('p-user-track');if(role==='rider')show('p-rider-request');if(role==='vendor')show('p-vendor-orders');}
function goProfile(){if(role==='user')show('p-user-profile');if(role==='rider')show('p-rider-profile');if(role==='vendor')show('p-vendor-profile');}
function setPortal(p){document.getElementById('portal-customer').classList.toggle('hide',p!=='customer');document.getElementById('portal-partner').classList.toggle('hide',p!=='partner');}
function setMode(m){document.getElementById('m-reg').classList.toggle('on',m==='reg');document.getElementById('m-log').classList.toggle('on',m==='log');document.getElementById('reg-fields').classList.toggle('hide',m!=='reg');document.getElementById('log-fields').classList.toggle('hide',m!=='log');}
function setRole(r){role=r;document.getElementById('t-rider').classList.toggle('on',r==='rider');document.getElementById('t-vendor').classList.toggle('on',r==='vendor');document.getElementById('log-rider').classList.toggle('hide',r!=='rider');document.getElementById('log-vendor').classList.toggle('hide',r!=='vendor');}
function togglePass(id){let e=document.getElementById(id);if(e)e.type=e.type==='password'?'text':'password';}
function toggleFaq(id){let e=document.getElementById(id);if(e)e.style.display=e.style.display==='block'?'none':'block';}
function toggleWallet(){showWallet=!showWallet;syncRiderWallet();}
function logout(){
  stopGps();
  activeOrder=null;orderStatus=null;lastOrder=null;trackedRider=null;
  currentUser=null;currentRider=null;currentVendor=null;
  orderContacts={user:'',vendor:'',rider:''};window.__contacts=orderContacts;
  clearPendingRating();
  try{localStorage.removeItem('masmat_active_order');localStorage.removeItem('masmat_last_order');}catch(e){}
  document.getElementById('nav').style.display='none';hist=[];
  ALL.forEach(x=>document.getElementById(x).classList.add('hide'));
  document.getElementById('p-login').classList.remove('hide');setPortal('customer');
}
async function doRegister(){
  let name=document.getElementById('regName').value.trim(),email=document.getElementById('regEmail').value.trim(),pass=document.getElementById('regPass').value,phone=document.getElementById('regPhone').value.trim();
  if(!name||!email||!pass||!phone)return alert('Fill all fields');
  if(pass.length<6)return alert('Password must be at least 6 chars');
  try{
    let res=await fetch(SUPABASE_URL+'/auth/v1/signup',{method:'POST',headers:{'apikey':SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass})});
    let data=await res.json();if(data.error)throw new Error(data.error.message||'Signup failed');
    let uid=data.user?data.user.id:null;
    if(uid){await fetch(SUPABASE_URL+'/rest/v1/mm_customers',{method:'POST',headers,body:JSON.stringify({auth_user_id:uid,name,email,phone,address:''})});}
    alert('Registration successful. Please login.');
    setMode('log');document.getElementById('logEmail').value=email;
  }catch(e){alert(e.message||'Registration failed');}
}
async function forgotPass(){
  let email=document.getElementById('logEmail').value.trim()||prompt('Enter your email for password reset');
  if(!email)return;
  try{
    let res=await fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers:{'apikey':SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email})});
    if(!res.ok)throw new Error('Reset failed');
    alert('Password reset link sent to '+email);
  }catch(e){alert('Could not send reset link. Please email masmatlogistics@gmail.com');}
}
async function login(){
  if(document.getElementById('portal-partner')&&!document.getElementById('portal-partner').classList.contains('hide')){
    if(role==='rider'){
      let id=document.getElementById('riderID').value.trim(),pass=document.getElementById('riderPass').value;
      if(!id||!pass)return alert('Enter Staff ID and Password');
      try{
        let res=await fetch(SUPABASE_URL+'/rest/v1/mm_riders?staff_id=eq.'+encodeURIComponent(id)+'&select=*',{headers});
        let arr=await res.json();if(!arr||!arr[0])return alert('Rider not found. Contact Admin.');
        if(arr[0].password!==pass)return alert('Wrong password.');
        currentRider=arr[0];orderContacts.rider=currentRider.phone||'';window.__contacts=orderContacts;
        if(activeOrder&&!isMyOrder(activeOrder)){activeOrder=null;orderStatus=null;}
        document.getElementById('riderCardName').innerText=currentRider.name||'Rider';
        document.getElementById('riderStaffId').innerText=currentRider.staff_id||'';
        document.getElementById('riderProfileName').innerText=currentRider.name||'';
        document.getElementById('riderProfileId').innerText=currentRider.staff_id||'';
        document.getElementById('nav').style.display='flex';
        show('p-rider-home');loadRealData();startGps();
      }catch(e){alert('Login failed. Try again.');}
      return;
    }
    if(role==='vendor'){
      let id=document.getElementById('vendorID').value.trim(),pass=document.getElementById('vendorPass').value;
      if(!id||!pass)return alert('Enter Vendor ID and Password');
      try{
        let res=await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?vendor_id=eq.'+encodeURIComponent(id)+'&select=*',{headers});
        let arr=await res.json();if(!arr||!arr[0])return alert('Vendor not found. Contact Admin.');
        if(arr[0].password!==pass)return alert('Wrong password.');
        currentVendor=arr[0];orderContacts.vendor=currentVendor.phone||'';window.__contacts=orderContacts;
        if(activeOrder&&!isMyOrder(activeOrder)){activeOrder=null;orderStatus=null;}
        document.getElementById('vendorHomeName').innerText=currentVendor.store_name||currentVendor.name||'Vendor';
        document.getElementById('vendorProfileName').innerText=currentVendor.store_name||currentVendor.name||'';
        document.getElementById('vendorProfileId').innerText=currentVendor.vendor_id||'';
        document.getElementById('vendorProfileEmail').innerText=currentVendor.email||'';
        document.getElementById('vendorProfilePhone').innerText=currentVendor.phone||'';
        document.getElementById('vendorProfileAddr').innerText=currentVendor.address||'';
        document.getElementById('nav').style.display='flex';
        show('p-vendor-home');loadRealData();
      }catch(e){alert('Login failed. Try again.');}
      return;
    }
    return;
  }
  let email=document.getElementById('logEmail').value.trim(),pass=document.getElementById('logPass').value;
  if(!email||!pass)return alert('Enter email and password');
  try{
    let res=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'apikey':SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass})});
    let data=await res.json();if(data.error)throw new Error('Invalid email or password');
    currentUser={auth_id:data.user.id,email:data.user.email,name:data.user.email.split('@')[0]};
    try{
      let chk=await fetch(SUPABASE_URL+'/rest/v1/mm_customers?auth_user_id=eq.'+currentUser.auth_id+'&select=id,phone,email,name,address,photo_url',{headers});
      let arr=await chk.json();
      if(arr&&arr[0]){currentUser.customer_id=arr[0].id;currentUser.phone=arr[0].phone||'';currentUser.name=arr[0].name||currentUser.name;currentUser.address=arr[0].address||'';currentUser.photo_url=arr[0].photo_url||'';orderContacts.user=currentUser.phone;}
    }catch(e){}
    // FIX 1: drop any restored order that is NOT this user's
    if(activeOrder&&!isMyOrder(activeOrder)){activeOrder=null;orderStatus=null;try{localStorage.removeItem('masmat_active_order');}catch(e){}}
    role='user';
    document.getElementById('homeName').innerText=currentUser.name||'';
    document.getElementById('profileName').innerText=currentUser.name||'';
    document.getElementById('profileEmail').innerText=currentUser.email||'';
    document.getElementById('profilePhone').innerText=currentUser.phone||'';
    document.getElementById('profileAddr').innerText=currentUser.address||'';
    document.getElementById('nav').style.display='flex';
    show('p-user-home');loadRealData();syncUserStatus();
  }catch(e){alert(e.message||'Login failed');}
}
function loadPromos(){fetch(SUPABASE_URL+'/rest/v1/mm_promotions?select=*&order=created_at.desc',{headers}).then(r=>r.json()).then(d=>{let el=document.getElementById('homePromos');if(!el)return;if(!d||!d.length){el.innerHTML='No promotions yet';return;}el.innerHTML=d.map(p=>'<div class="card" style="margin:8px 0"><b>'+(p.title||'Promo')+'</b><br><small>'+(p.description||'')+'</small></div>').join('');}).catch(()=>{});}
async function loadRealData(){
  try{
    let [v,o,r]=await Promise.all([
      fetch(SUPABASE_URL+'/rest/v1/mm_vendors?select=*&order=created_at.desc',{headers}).then(x=>x.json()),
      fetch(SUPABASE_URL+'/rest/v1/mm_orders?select=*&order=created_at.desc',{headers}).then(x=>x.json()),
      fetch(SUPABASE_URL+'/rest/v1/mm_riders?select=*',{headers}).then(x=>x.json())
    ]);
    allVendors=Array.isArray(v)?v:[];allOrders=Array.isArray(o)?o:[];allRiders=Array.isArray(r)?r:[];
    // FIX 1: never let a vendor/rider list overwrite the user's activeOrder with someone else's order
    if(role==='user'&&currentUser){
      let mine=allOrders.filter(x=>isMyOrder(x));
      let act=mine.find(x=>isActiveStatus(x.status));
      if(act&&(!activeOrder||String(activeOrder.uuid)!==String(act.uuid))){activeOrder=act;orderStatus=act.status;saveActive();}
      if(activeOrder&&!isMyOrder(activeOrder)){activeOrder=null;orderStatus=null;}
    }
    renderShops('');syncUserStatus();renderVendorHome();renderRiderHome();syncRiderWallet();
    if(document.getElementById('p-user-track')&&!document.getElementById('p-user-track').classList.contains('hide'))syncUserStatus();
  }catch(e){}
}
function renderShops(q){
  let list=document.getElementById('shopList');if(!list)return;
  let filtered=allVendors.filter(v=>(v.is_open!==false)&&(!q||(v.store_name||'').toLowerCase().includes(q.toLowerCase())||(v.category||'').toLowerCase().includes(q.toLowerCase())));
  if(!filtered.length){list.innerHTML='<div class="empty">No vendors open right now</div>';return;}
  list.innerHTML=filtered.map(v=>'<div class="row" onclick="openMenu(\''+v.id+'\')"><span>🏪 <b>'+(v.store_name||'Store')+'</b><br><small>'+(v.category||'')+' • '+(v.address||'')+'</small></span><span>›</span></div>').join('');
}
function doSearch(){renderShops(document.getElementById('searchBox').value||'');}
async function openMenu(vendorId){
  let v=allVendors.find(x=>String(x.id)===String(vendorId));if(!v)return;
  chosenVendor=v;cartType='shop';
  document.getElementById('menuTitle').innerText=(v.store_name||'MENU').toUpperCase();
  document.getElementById('menuStatus').innerHTML=v.is_open===false?'<b style="color:red">CLOSED</b>':'<b style="color:green">● OPEN</b>';
  show('p-user-menu');loadVendorReviews();
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?vendor_id=eq.'+v.id+'&select=*&order=created_at.desc',{headers});
    let items=await r.json();currentVendorMenu=items||[];
    document.getElementById('menuItems').innerHTML=!items.length?'<div class="empty">No items yet</div>':items.map((it,i)=>'<div class="row"><span><b>'+it.name+'</b><br><small>'+(it.description||'')+'</small><br><b>₦'+Number(it.price||0).toLocaleString()+'</b></span><button type="button" class="badge" onclick="addToCart('+i+')">Add +</button></div>').join('');
  }catch(e){document.getElementById('menuItems').innerHTML='<div class="empty">Could not load menu</div>';}
}
function addToCart(i){
  let it=currentVendorMenu[i];if(!it)return;
  let found=cart.find(x=>x.id===it.id&&x.vendor_id===it.vendor_id);
  if(found)found.qty++;else cart.push({id:it.id,name:it.name,price:Number(it.price||0),qty:1,vendor_id:it.vendor_id,vendor_name:chosenVendor?chosenVendor.store_name:''});
  updateCartCount();alert(it.name+' added to cart');
}
function updateCartCount(){let n=cart.reduce((a,c)=>a+c.qty,0);document.getElementById('cartCount').innerText=n;document.querySelectorAll('.cartCount2').forEach(e=>e.innerText=n);}
function renderCart(){
  let box=document.getElementById('cartItems');if(!box)return;
  if(!cart.length){box.innerHTML='<div class="empty">Cart is empty</div>';document.getElementById('cartTotal').innerText='';return;}
  box.innerHTML=cart.map((c,i)=>'<div class="row"><span>'+c.name+' x '+c.qty+'</span><b>₦'+(c.price*c.qty).toLocaleString()+' <span style="color:red;cursor:pointer" onclick="removeCart('+i+')">✕</span></b></div>').join('');
  let total=cart.reduce((a,c)=>a+c.price*c.qty,0);
  document.getElementById('cartTotal').innerText='Subtotal: ₦'+total.toLocaleString();
}
function removeCart(i){cart.splice(i,1);updateCartCount();renderCart();}
function confirmAddress(){
  let addr=document.getElementById('addrManual').value.trim();
  if(!addr)return alert('Enter delivery address');
  if(currentUser)currentUser.address=addr;
  show('p-user-pay');
}
function selPay(el,method){chosenPay=method;document.querySelectorAll('.payOpt').forEach(x=>x.classList.remove('sel'));el.classList.add('sel');document.getElementById('payMsg').innerText='Selected: '+method;}
function togglePromo(){document.getElementById('promoBox').style.display=document.getElementById('promoToggle').checked?'block':'none';}
async function applyPromo(){
  let code=document.getElementById('promoCode').value.trim().toUpperCase();if(!code)return;
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_promotions?code=eq.'+encodeURIComponent(code)+'&select=*',{headers});
    let d=await r.json();
    if(d&&d[0]){appliedPromo=d[0];document.getElementById('promoMsg').innerText='Promo applied: '+(d[0].title||code);}
    else{document.getElementById('promoMsg').innerText='Invalid promo code';}
  }catch(e){document.getElementById('promoMsg').innerText='Could not verify promo';}
  renderPay();
}
function renderPay(){
  let total=cart.reduce((a,c)=>a+c.price*c.qty,0);
  let fee=deliveryFee||500;
  let disc=appliedPromo?Math.round(total*(Number(appliedPromo.discount_percent||0)/100)):0;
  let grand=total+fee-disc;
  document.getElementById('paySummary').innerHTML=cart.map(c=>'<div class="row"><span>'+c.name+' x '+c.qty+'</span><b>₦'+(c.price*c.qty).toLocaleString()+'</b></div>').join('');
  document.getElementById('payBreakdown').innerHTML='Items: ₦'+total.toLocaleString()+'<br>Delivery: ₦'+fee.toLocaleString()+(disc?'<br>Promo: -₦'+disc.toLocaleString():'');
  document.getElementById('payTotal').innerText='Total: ₦'+grand.toLocaleString();
  document.getElementById('payBtnTotal').innerText='₦'+grand.toLocaleString();
}
async function payNow(){
  if(!cart.length)return alert('Cart is empty');
  let total=cart.reduce((a,c)=>a+c.price*c.qty,0);
  let fee=deliveryFee||500;
  let disc=appliedPromo?Math.round(total*(Number(appliedPromo.discount_percent||0)/100)):0;
  let grand=total+fee-disc;
  let vendorId=cart[0]?cart[0].vendor_id:null;
  let vendor=allVendors.find(v=>String(v.id)===String(vendorId));
  let orderNumber='MM-'+Math.floor(100000+Math.random()*899999);
  let payload={order_number:orderNumber,customer:currentUser?currentUser.name:'Customer',customer_email:currentUser?currentUser.email:'',customer_id:currentUser?currentUser.customer_id:null,customer_phone:currentUser?currentUser.phone:'',vendor_uuid:vendorId,vendor_id:vendor?vendor.vendor_id:'',vendor_name:vendor?vendor.store_name:'',items:cart,total:grand,delivery_fee:fee,status:'pending',payment_method:chosenPay,pickup_address:vendor?vendor.address:'',delivery_address:document.getElementById('addrManual').value||(currentUser?currentUser.address:'')};
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders',{method:'POST',headers,body:JSON.stringify(payload)});
    let d=await r.json();if(!Array.isArray(d)||!d[0])throw new Error('Order failed');
    activeOrder=d[0];orderStatus='pending';lastOrder=d[0];saveActive();cart=[];updateCartCount();
    alert('Order placed! '+orderNumber);
    show('p-user-track');syncUserStatus();
  }catch(e){alert('Could not place order. Try again.');}
}
function selectVehicle(v){localStorage.setItem('masmat_vehicle',v);alert(v+' selected');}
async function confirmDelivery(){
  let pickup=document.getElementById('vehPickup').value||document.getElementById('pickupLoc').value;
  let drop=document.getElementById('vehDrop').value||document.getElementById('dropLoc').value;
  if(!pickup||!drop)return alert('Enter pickup and drop-off');
  let orderNumber='MM-'+Math.floor(100000+Math.random()*899999);
  let payload={order_number:orderNumber,customer:currentUser?currentUser.name:'Customer',customer_email:currentUser?currentUser.email:'',customer_id:currentUser?currentUser.customer_id:null,customer_phone:currentUser?currentUser.phone:'',vendor_uuid:null,vendor_name:'Direct Delivery',items:[{name:document.getElementById('itemType').value||'Package',qty:1,price:0}],total:deliveryFee||800,delivery_fee:deliveryFee||800,status:'pending',payment_method:'Cash on Delivery',pickup_address:pickup,delivery_address:drop};
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders',{method:'POST',headers,body:JSON.stringify(payload)});
    let d=await r.json();if(!Array.isArray(d)||!d[0])throw new Error('Failed');
    activeOrder=d[0];orderStatus='pending';lastOrder=d[0];saveActive();
    alert('Delivery requested! '+orderNumber);show('p-user-track');syncUserStatus();
  }catch(e){alert('Could not request delivery');}
}
function cancelOrder(){
  if(!activeOrder)return;
  if(!['pending','preparing'].includes(orderStatus))return alert('Cannot cancel after rider picks up. Contact Support.');
  if(!confirm('Cancel this order?'))return;
  setOrderStatus('cancelled');
}
async function setOrderStatus(newStatus,extra){
  if(!activeOrder)return;
  let patch={status:newStatus};if(extra)Object.assign(patch,extra);
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid,{method:'PATCH',headers,body:JSON.stringify(patch)});
    let d=await r.json();if(Array.isArray(d)&&d[0]){activeOrder=d[0];}
    orderStatus=newStatus;saveActive();
    if(activeOrder)loadOrderContacts(activeOrder);
    updateCallButtons();
    if(newStatus==='delivered'&&role==='user'&&!window._ratedForOrder){setTimeout(()=>showRatingPopup(activeOrder),800);}
    syncUserStatus();renderVendorCurrent();renderVendorHome();
  }catch(e){}
}
function syncUserStatus(){
  // FIX 1: Track card ONLY if this order belongs to logged-in user AND is active
  let hasActive=!!activeOrder&&isActiveStatus(orderStatus)&&(role!=='user'||isMyOrder(activeOrder)||!currentUser);
  let has=hasActive;
  let card=document.getElementById('homeTrackCard');
  if(card)card.style.display=(role==='user'&&hasActive)?'block':'none';
  if(hasActive){
    document.getElementById('homeOrderId').innerText=activeOrder.order_number||activeOrder.id||'—';
    document.getElementById('homeOrderStatus').innerText='● '+orderStatus;
  }else{
    document.getElementById('homeOrderId').innerText='—';
    document.getElementById('homeOrderStatus').innerText='⏳ No active order yet';
  }
  let empty=document.getElementById('trackEmpty'),live=document.getElementById('trackLiveBox');
  if(empty)empty.style.display=has?'none':'block';
  if(live)live.style.display=has?'block':'none';
  if(has){
    document.getElementById('trackOrderId').innerText=activeOrder.order_number||activeOrder.id||'—';
    let label={pending:'⏳ Waiting for Vendor',preparing:'🍳 Vendor Preparing',prepared:'✅ Ready for Rider',lookingForRider:'🏍️ Looking for Rider',riderAssigned:'🏍️ Rider Assigned',pickedUp:'📦 Rider Picked Up',delivering:'🚚 Delivering to You',delivered:'✅ Delivered',cancelled:'❌ Cancelled'}[orderStatus]||orderStatus;
    document.getElementById('liveStatus').innerText=label;
    document.getElementById('liveSub').innerText='Order '+(activeOrder.order_number||'')+' • '+label;
    let showRider=['riderAssigned','pickedUp','delivering'].includes(orderStatus);
    document.getElementById('riderCardBox').style.display=showRider?'flex':'none';
    document.getElementById('trackRiderName').innerText=(trackedRider?trackedRider.name:'Rider')||'Not assigned yet';
    document.getElementById('trackRiderVehicle').innerText=trackedRider?trackedRider.vehicle||'—':'—';
    document.getElementById('trackRiderId').innerText=trackedRider?trackedRider.staff_id||'—':'—';
    document.getElementById('riderDetailsCard').style.display=showRider?'block':'none';
    document.getElementById('trackRiderName2').innerText=trackedRider?trackedRider.name:'—';
    document.getElementById('trackRiderVehicle2').innerText=trackedRider?trackedRider.vehicle||'—':'—';
    document.getElementById('cancelOrderBtn').style.display=['pending','preparing'].includes(orderStatus)?'block':'none';
    document.getElementById('orderAgainBtn').style.display=orderStatus==='delivered'?'block':'none';
    if(activeOrder&&isMyOrder(activeOrder))loadOrderContacts(activeOrder);
  }
  updateCallButtons();
}
async function pollOrder(){
  if(!activeOrder||!isActiveStatus(orderStatus))return;
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid+'&select=*',{headers});
    let d=await r.json();if(!d||!d[0])return;
    // FIX 1: ignore poll result if it is not my order
    if(currentUser&&!isMyOrder(d[0]))return;
    let newStatus=d[0].status;
    activeOrder=d[0];
    if(d[0].rider_id&&(!trackedRider||String(trackedRider.id)!==String(d[0].rider_id))){
      let rr=await fetch(SUPABASE_URL+'/rest/v1/mm_riders?id=eq.'+d[0].rider_id+'&select=*',{headers});
      let ra=await rr.json();if(ra&&ra[0])trackedRider=ra[0];
    }
    if(newStatus!==orderStatus){
      orderStatus=newStatus;saveActive();
      if(activeOrder)loadOrderContacts(activeOrder);
      updateCallButtons();
      if(newStatus==='delivered'&&role==='user'&&!window._ratedForOrder){setTimeout(()=>showRatingPopup(activeOrder),800);}
      syncUserStatus();
    }
  }catch(e){}
}
function syncAll(){syncUserStatus();loadRealData();}
function showRatingPopup(order){
  if(!currentUser||!order)return;
  if(order.customer_id&&currentUser.customer_id&&String(order.customer_id)!==String(currentUser.customer_id))return;
  if(order.customer_email&&currentUser.email&&String(order.customer_email).toLowerCase()!==String(currentUser.email).toLowerCase())return;
  if(window._ratedForOrder===order.id)return;
  pendingRatingOrder=order;
  let refEl=document.getElementById('rateOrderRef');if(refEl)refEl.innerText=order.id||order.order_number||'—';
  show('p-user-rate');
}
function skipRating(){
  pendingRatingOrder=null;window._ratedForOrder=null;clearPendingRating();
  if(!currentUser){show('p-login');return;}
  show('p-user-home');
}
async function submitRating(){
  if(!pendingRatingOrder)return alert('No order to rate');
  let riderStars=document.getElementById('rateRiderStars').value,vendorStars=document.getElementById('rateVendorStars').value,comment=document.getElementById('rateComment').value;
  try{
    await fetch(SUPABASE_URL+'/rest/v1/mm_ratings',{method:'POST',headers,body:JSON.stringify({order_id:pendingRatingOrder.id,order_number:pendingRatingOrder.order_number,rider_stars:Number(riderStars),vendor_stars:Number(vendorStars),comment,customer:currentUser?currentUser.name:'',customer_email:currentUser?currentUser.email:''})});
  }catch(e){}
  pendingRatingOrder=null;window._ratedForOrder=null;clearPendingRating();
  alert('Thanks for rating!');
  if(!currentUser){show('p-login');return;}
  show('p-user-home');
}
function orderAgain(){show('p-user-shop');}
async function submitUserReview(){
  if(!chosenVendor)return;
  let stars=document.getElementById('userReviewStars').value,text=document.getElementById('userReviewText').value;
  if(!text.trim())return alert('Write a comment');
  try{
    await fetch(SUPABASE_URL+'/rest/v1/mm_reviews',{method:'POST',headers,body:JSON.stringify({vendor_id:chosenVendor.id,stars:Number(stars),comment:text,customer:currentUser?currentUser.name:'Customer'})});
    document.getElementById('userReviewText').value='';loadVendorReviews();alert('Review posted');
  }catch(e){alert('Could not post review');}
}
async function loadVendorReviews(){
  if(!chosenVendor&&!currentVendor)return;
  let vid=chosenVendor?chosenVendor.id:(currentVendor?currentVendor.id:null);if(!vid)return;
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_reviews?vendor_id=eq.'+vid+'&select=*&order=created_at.desc',{headers});
    let d=await r.json();
    let html=!d||!d.length?'<div class="empty">No reviews yet — be the first!</div>':d.map(x=>'<div style="border-bottom:1px solid #eee;padding:6px 0"><b>'+(x.customer||'Customer')+'</b> '+'⭐'.repeat(x.stars||5)+'<br><small>'+(x.comment||'')+'</small></div>').join('');
    let a=document.getElementById('userVendorReviews');if(a)a.innerHTML=html;
    let b=document.getElementById('vendorReviewsList');if(b)b.innerHTML=html;
    let c=document.getElementById('vendorReviewCount');if(c)c.innerText=d?d.length:0;
  }catch(e){}
}
function renderVendorHome(){
  if(!currentVendor)return;
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let today=new Date().toDateString();
  let todays=mine.filter(o=>new Date(o.created_at).toDateString()===today);
  document.getElementById('vendorTodayOrders').innerText=todays.length;
  document.getElementById('vendorTodayRev').innerText='₦'+todays.filter(o=>o.status==='delivered').reduce((a,c)=>a+Number(c.total||0),0).toLocaleString();
  document.getElementById('vendorNewCount').innerText=mine.filter(o=>o.status==='pending').length;
  let newest=mine.find(o=>o.status==='pending')||mine[0];
  let box=document.getElementById('vendorNewOrder');
  if(box)box.innerHTML=newest?('<b>'+(newest.order_number||'')+'</b><br><small>'+(newest.customer||'')+' • ₦'+Number(newest.total||0).toLocaleString()+' • '+newest.status+'</small>'):'No new orders yet';
  let st=currentVendor.is_open===false?'CLOSED':'OPEN';
  document.getElementById('myStatus').innerText=st;
  document.getElementById('myStatusSub').innerText=st==='OPEN'?'Accepting live customer orders':'Store closed';
  document.getElementById('toggleBtn').innerText=st==='OPEN'?'🔴 CLOSE STORE':'🟢 OPEN STORE';
}
function renderVendorCurrent(){
  if(!currentVendor)return;
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let cur=mine.find(o=>isActiveStatus(o.status))||mine[0];
  let box=document.getElementById('vendorCurrentOrder');
  if(!cur){if(box)box.innerHTML='No active order';document.getElementById('vendorOrderStatus').innerText='No order';return;}
  if(box)box.innerHTML='<b>'+(cur.order_number||'')+'</b><br><small>'+(cur.customer||'')+' • ₦'+Number(cur.total||0).toLocaleString()+'</small><br><small>'+(cur.delivery_address||'')+'</small>';
  document.getElementById('vendorOrderStatus').innerText=cur.status;
  // FIX 1: only set activeOrder if this order belongs to THIS vendor
  if(String(cur.vendor_uuid)===String(currentVendor.id)){activeOrder=cur;orderStatus=cur.status;saveActive();loadOrderContacts(cur);}
  document.getElementById('vendorAcceptBtn').style.display=cur.status==='pending'?'block':'none';
  document.getElementById('vendorRejectBtn').style.display=cur.status==='pending'?'block':'none';
  document.getElementById('vendorPreparedBtn').style.display=cur.status==='preparing'?'block':'none';
  document.getElementById('vendorRequestRiderBtn').style.display=cur.status==='prepared'?'block':'none';
  updateCallButtons();
}
async function vendorAccept(){
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let cur=mine.find(o=>o.status==='pending');if(!cur)return alert('No pending order');
  activeOrder=cur;orderStatus='preparing';
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+cur.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'preparing'})});}catch(e){}
  loadOrderContacts(activeOrder);updateCallButtons();syncUserStatus();renderVendorCurrent();alert('Order accepted');
}
async function vendorReject(){
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let cur=mine.find(o=>o.status==='pending');if(!cur)return;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+cur.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'vendor_rejected'})});}catch(e){}
  if(activeOrder&&String(activeOrder.uuid)===String(cur.uuid)){activeOrder=null;orderStatus=null;saveActive();}
  renderVendorCurrent();alert('Order rejected');
}
async function vendorPrepared(){
  if(!activeOrder)return;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'prepared'})});}catch(e){}
  orderStatus='prepared';saveActive();renderVendorCurrent();alert('Marked as Prepared');
}
function requestRiderForPickup(){
  if(!activeOrder)return;
  document.getElementById('searchRiderBox').classList.remove('hide');
  setOrderStatus('lookingForRider');
}
function filterVendorOrders(f){
  vendorFilter=f;
  ['all','pending','transit','delivered'].forEach(x=>{let el=document.getElementById('vtab-'+x);if(el)el.classList.toggle('on',x===f);});
  let list=document.getElementById('vendorOrdersList');if(!list||!currentVendor)return;
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let filtered=f==='all'?mine:f==='pending'?mine.filter(o=>o.status==='pending'):f==='transit'?mine.filter(o=>['preparing','prepared','lookingForRider','riderAssigned','pickedUp','delivering'].includes(o.status)):mine.filter(o=>o.status==='delivered');
  list.innerHTML=!filtered.length?'<div class="empty">No Orders Recorded Yet</div>':filtered.map(o=>'<div class="row" onclick="selectVendorOrder(\''+o.uuid+'\')"><span><b>'+(o.order_number||'')+'</b><br><small>'+(o.customer||'')+' • ₦'+Number(o.total||0).toLocaleString()+'</small></span><b>'+o.status+'</b></div>').join('');
}
function selectVendorOrder(uuid){
  let o=allOrders.find(x=>String(x.uuid)===String(uuid));if(!o)return;
  // FIX 1: vendor must not hijack another vendor's order
  if(currentVendor&&String(o.vendor_uuid)!==String(currentVendor.id))return;
  activeOrder=o;orderStatus=o.status;saveActive();loadOrderContacts(o);renderVendorCurrent();
}
function filterVendorHistory(f){
  ['all','pending','transit','delivered'].forEach(x=>{let el=document.getElementById('htab-'+x);if(el)el.classList.toggle('on',x===f);});
  let list=document.getElementById('vendorHistoryList');if(!list||!currentVendor)return;
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  let filtered=f==='all'?mine:f==='pending'?mine.filter(o=>o.status==='pending'):f==='transit'?mine.filter(o=>['preparing','prepared','lookingForRider','riderAssigned','pickedUp','delivering'].includes(o.status)):mine.filter(o=>o.status==='delivered');
  list.innerHTML=!filtered.length?'<div class="empty">No Orders Yet</div>':filtered.map(o=>'<div class="row"><span><b>'+(o.order_number||'')+'</b><br><small>'+(o.customer||'')+'</small></span><b>'+o.status+'</b></div>').join('');
}
function renderFinance(f){
  finFilter=f;
  ['del','can','all'].forEach(x=>{let el=document.getElementById('tab-'+x);if(el)el.classList.toggle('on',(x==='del'&&f==='delivered')||(x==='can'&&f==='cancelled')||(x==='all'&&f==='all'));});
  if(!currentVendor)return;
  let mine=allOrders.filter(o=>String(o.vendor_uuid)===String(currentVendor.id));
  document.getElementById('finSales').innerText='₦'+mine.filter(o=>o.status==='delivered').reduce((a,c)=>a+Number(c.total||0),0).toLocaleString();
  document.getElementById('finSalesCount').innerText=mine.filter(o=>o.status==='delivered').length+' delivered orders';
  document.getElementById('finDelivered').innerText=mine.filter(o=>o.status==='delivered').length;
  document.getElementById('finCancelled').innerText=mine.filter(o=>['cancelled','vendor_rejected'].includes(o.status)).length;
  let filtered=f==='all'?mine:mine.filter(o=>f==='delivered'?o.status==='delivered':['cancelled','vendor_rejected'].includes(o.status));
  document.getElementById('finList').innerHTML=!filtered.length?'<div class="empty">No orders yet</div>':filtered.map(o=>'<div class="row"><span>'+(o.order_number||'')+' • '+(o.customer||'')+'</span><b>₦'+Number(o.total||0).toLocaleString()+'</b></div>').join('');
}
function showFin(f){renderFinance(f);}
function openVendorAdd(){show('p-vendor-add');}
async function addVendorItem(){
  if(!currentVendor)return;
  let name=document.getElementById('vName').value.trim(),desc=document.getElementById('vDesc').value,price=Number(document.getElementById('vPrice').value||0);
  if(!name||!price)return alert('Enter name and price');
  try{
    await fetch(SUPABASE_URL+'/rest/v1/mm_menu_items',{method:'POST',headers,body:JSON.stringify({vendor_id:currentVendor.id,name,description:desc,price})});
    alert('Item added');show('p-vendor-home');renderVendorMenuPage();
  }catch(e){alert('Could not add item');}
}
function cancelEdit(){document.getElementById('editIdx').value='-1';}
async function renderVendorMenuPage(){
  if(!currentVendor)return;
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?vendor_id=eq.'+currentVendor.id+'&select=*',{headers});
    let items=await r.json();
    document.getElementById('vendorMenuCount').innerText=(items?items.length:0)+' items';
    document.getElementById('vendorMenuCount2').innerText=(items?items.length:0)+' items';
    document.getElementById('vendorMenuList').innerHTML=!items||!items.length?'<div class="empty">No items yet</div>':items.map(it=>'<div class="row"><span><b>'+it.name+'</b><br>₦'+Number(it.price||0).toLocaleString()+'</span><span>›</span></div>').join('');
  }catch(e){}
}
async function toggleOpen(){
  if(!currentVendor)return;
  let next=currentVendor.is_open===false?true:false;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?id=eq.'+currentVendor.id,{method:'PATCH',headers,body:JSON.stringify({is_open:next})});currentVendor.is_open=next;renderVendorHome();}catch(e){}
}
async function requestWithdrawal(){alert('Withdrawal request sent to Admin.');}
async function saveVendorProfile(){
  if(!currentVendor)return;
  let email=document.getElementById('vEmail').value,phone=document.getElementById('vPhone').value,addr=document.getElementById('vAddr').value;
  try{
    await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?id=eq.'+currentVendor.id,{method:'PATCH',headers,body:JSON.stringify({email,phone,address:addr})});
    currentVendor.email=email;currentVendor.phone=phone;currentVendor.address=addr;orderContacts.vendor=phone;
    alert('Profile saved');
  }catch(e){alert('Could not save');}
}
function renderRiderHome(){
  if(!currentRider)return;
  let mine=allOrders.filter(o=>String(o.rider_id)===String(currentRider.id));
  let today=new Date().toDateString();
  let todays=mine.filter(o=>new Date(o.created_at).toDateString()===today);
  document.getElementById('riderTrips').innerText=todays.filter(o=>o.status==='delivered').length;
  document.getElementById('riderEarningsToday').innerText='₦'+todays.filter(o=>o.status==='delivered').reduce((a,c)=>a+Number(c.delivery_fee||0),0).toLocaleString();
  document.getElementById('riderNewCount').innerText=allOrders.filter(o=>['lookingForRider','prepared'].includes(o.status)).length+' New';
  let histEl=document.getElementById('riderOrderHistory');
  if(histEl)histEl.innerHTML=!mine.length?'<div class="empty">No orders yet</div>':mine.slice(0,5).map(o=>'<div class="row"><span>'+(o.order_number||'')+'</span><b>'+o.status+'</b></div>').join('');
}
function refreshRiderRequest(){
  let open=allOrders.filter(o=>['lookingForRider','prepared'].includes(o.status));
  let box=document.getElementById('riderReqBody');if(!box)return;
  if(!open.length){box.innerHTML='No live requests yet — new real orders will appear here';document.getElementById('riderReqDetails').style.display='none';return;}
  let o=open[0];
  box.innerHTML='<b>'+(o.order_number||'')+'</b><br><small>'+(o.customer||'')+' • ₦'+Number(o.total||0).toLocaleString()+'</small><br><small>'+(o.pickup_address||'')+' → '+(o.delivery_address||'')+'</small>';
  document.getElementById('riderReqDetails').style.display='block';
  document.getElementById('riderReqPickup').innerText=o.pickup_address||'—';
  document.getElementById('riderReqDrop').innerText=o.delivery_address||'—';
  document.getElementById('riderReqVendor').innerText=o.vendor_id||o.vendor_name||'—';
  document.getElementById('riderReqTotal').innerText='₦'+Number(o.total||0).toLocaleString();
  pendingVendorSelection=o;
}
async function riderAccept(){
  let o=pendingVendorSelection||allOrders.find(x=>['lookingForRider','prepared'].includes(x.status));
  if(!o)return alert('No request to accept');
  if(!currentRider)return;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+o.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'riderAssigned',rider_id:currentRider.id,rider_name:currentRider.name})});}catch(e){}
  activeOrder={...o,status:'riderAssigned',rider_id:currentRider.id};orderStatus='riderAssigned';trackedRider=currentRider;
  orderContacts.rider=currentRider.phone||orderContacts.rider;
  loadOrderContacts(activeOrder);saveActive();updateCallButtons();
  show('p-rider-pickup');syncRiderWallet();alert('Order accepted');
}
async function riderReject(){
  let o=pendingVendorSelection;if(!o)return;
  pendingVendorSelection=null;refreshRiderRequest();alert('Request rejected');
}
async function riderPickedUp(){
  if(!activeOrder)return;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'pickedUp'})});}catch(e){}
  orderStatus='pickedUp';activeOrder.status='pickedUp';saveActive();
  if(activeOrder)loadOrderContacts(activeOrder);
  updateCallButtons();show('p-rider-deliver');
}
async function riderDelivered(){
  if(!activeOrder)return;
  try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid,{method:'PATCH',headers,body:JSON.stringify({status:'delivered'})});}catch(e){}
  orderStatus='delivered';activeOrder.status='delivered';saveActive();updateCallButtons();
  alert('Marked as Delivered');show('p-rider-home');loadRealData();
}
function confirmRiderPayment(m){alert(m+' payment confirmed');}
function syncRiderWallet(){
  if(!currentRider)return;
  let mine=allOrders.filter(o=>String(o.rider_id)===String(currentRider.id));
  let total=mine.filter(o=>o.status==='delivered').reduce((a,c)=>a+Number(c.delivery_fee||0)*0.7,0);
  document.getElementById('riderWalletBalance').innerText=showWallet?'₦'+Math.round(total).toLocaleString():'••••';
  document.getElementById('riderTotalEarnings').innerText='₦'+Math.round(total).toLocaleString();
  document.getElementById('riderTotalTrips').innerText=mine.filter(o=>o.status==='delivered').length;
  document.getElementById('riderCashToRemit').innerText='₦'+mine.filter(o=>o.status==='delivered'&&o.payment_method==='Cash on Delivery').reduce((a,c)=>a+Number(c.total||0),0).toLocaleString();
  let tx=document.getElementById('riderTxHistory');
  if(tx)tx.innerHTML=!mine.length?'<div class="empty">No transactions yet</div>':mine.slice(0,10).map(o=>'<div class="row"><span>'+(o.order_number||'')+'</span><b>₦'+Number(o.delivery_fee||0).toLocaleString()+' • '+o.status+'</b></div>').join('');
}
function saveProfile(){
  if(!currentUser)return;
  let name=document.getElementById('eName').value,email=document.getElementById('eEmail').value,phone=document.getElementById('ePhone').value,addr=document.getElementById('eAddr').value;
  fetch(SUPABASE_URL+'/rest/v1/mm_customers?id=eq.'+currentUser.customer_id,{method:'PATCH',headers,body:JSON.stringify({name,email,phone,address:addr})}).then(()=>{
    currentUser.name=name;currentUser.email=email;currentUser.phone=phone;currentUser.address=addr;orderContacts.user=phone;
    document.getElementById('homeName').innerText=name;document.getElementById('profileName').innerText=name;
    alert('Profile saved');show('p-user-profile');
  }).catch(()=>alert('Could not save'));
}
function previewProfilePhoto(e){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{document.getElementById('profilePreview').src=r.result;document.getElementById('profilePreview').style.display='block';};r.readAsDataURL(f);}
function previewVendorPhoto(e){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{document.getElementById('vendorProfileImg').src=r.result;document.getElementById('vendorProfileImg').style.display='block';};r.readAsDataURL(f);}
function previewVendorItemPhoto(e){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{document.getElementById('vItemPhotoPreview').src=r.result;document.getElementById('vItemPhotoPreview').style.display='block';};r.readAsDataURL(f);}
function openLiveChat(){document.getElementById('liveChatBox').classList.remove('hide');}
function sendChat(){
  let inp=document.getElementById('chatInput');if(!inp.value.trim())return;
  let box=document.getElementById('chatMessages');box.innerHTML+='<div><b>You:</b> '+inp.value+'</div>';inp.value='';
}
function useMyLocation(){
  if(!navigator.geolocation)return alert('Geolocation not supported');
  navigator.geolocation.getCurrentPosition(p=>{
    shopLat=p.coords.latitude;shopLng=p.coords.longitude;
    document.getElementById('addrManual').value='My Current Location ('+shopLat.toFixed(4)+', '+shopLng.toFixed(4)+')';
  },()=>alert('Could not get location'));
}
function startGps(){
  if(!navigator.geolocation||!currentRider)return;
  if(gpsWatchId!==null)return;
  gpsWatchId=navigator.geolocation.watchPosition(async p=>{
    if(!activeOrder||!currentRider)return;
    try{await fetch(SUPABASE_URL+'/rest/v1/mm_orders?uuid=eq.'+activeOrder.uuid,{method:'PATCH',headers,body:JSON.stringify({rider_lat:p.coords.latitude,rider_lng:p.coords.longitude})});}catch(e){}
  },()=>{},{enableHighAccuracy:true,maximumAge:5000});
}
function stopGps(){if(gpsWatchId!==null){navigator.geolocation.clearWatch(gpsWatchId);gpsWatchId=null;}}
function calcAddressFare(){deliveryFee=600;document.getElementById('addrFare').innerText='₦600';document.getElementById('addrDist').innerText='~3 km';}
function calcRealFare(){deliveryFee=800;let el=document.getElementById('newFare');if(el)el.innerText='₦800';}
restoreActive();
setInterval(()=>{if(activeOrder&&isActiveStatus(orderStatus))pollOrder();},3000);
setInterval(()=>{if(currentUser||currentVendor||currentRider)loadRealData();},3000);
