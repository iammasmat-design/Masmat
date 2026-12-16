const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
const PAYSTACK_PUBLIC_KEY="pk_test_xxxxxxxxxxxxxxxx";
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
let hist=[],role='user',currentUser=null,currentRider=null,currentVendor=null,portal='customer';
let cart=[],vendors=[],menuItems=[],allOrders=[],activeOrder=null,pendingRatingOrder=null,profilePhotoData=null;
let deliveryFee=500,deliveryDist=0,promoDiscount=0,appliedPromo=null,promoSlides=[],promoIdx=0,promoTimer=null;
let selectedPay='Card',selectedVehicle='Bike',addressFare=0,addressDist=0,currentMenuVendor=null;
let ALL=['p-login','p-user-home','p-user-shop','p-user-menu','p-user-cart','p-user-support','p-user-profile','p-user-edit','p-user-track','p-user-address','p-user-pay','p-user-new','p-user-vehicle','p-user-rate','p-rider-home','p-rider-request','p-rider-pickup','p-rider-deliver','p-rider-earnings','p-rider-profile','p-vendor-home','p-vendor-add','p-vendor-menu-page','p-vendor-reviews','p-vendor-history','p-vendor-orders','p-vendor-finance','p-vendor-profile'];

// ---------- NAV / BOOT - FIX 1 + 2 ----------
function show(id){
  if(id==='p-user-rate' && !currentUser){ show('p-login'); return; }
  if((id==='p-user-home'||id==='p-user-shop'||id==='p-user-track'||id==='p-user-profile') && !currentUser && !currentRider && !currentVendor && role==='user'){ show('p-login'); return; }
  let visible=ALL.find(x=>{let e=document.getElementById(x); return e && !e.classList.contains('hide');});
  if(visible&&visible!=='p-login'&&visible!==id) hist.push(visible);
  ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});
  let el=document.getElementById(id); if(!el) return; el.classList.remove('hide'); window.scrollTo(0,0);
  let nav=document.getElementById('nav'); if(nav) nav.style.display=(id==='p-login'||id==='p-user-rate')?'none':'flex';
  if(id==='p-user-home'){ loadHomePromos(); loadUserHome(); }
  if(id==='p-user-shop') loadShop();
  if(id==='p-user-track') renderTrack();
  if(id==='p-user-profile') renderProfile();
  if(id==='p-rider-home') loadRiderHome();
  if(id==='p-vendor-home') loadVendorHome();
}
function goBack(){
  if(hist.length>0){ let prev=hist.pop(); ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');}); document.getElementById(prev).classList.remove('hide'); window.scrollTo(0,0);
    let nav=document.getElementById('nav'); if(nav) nav.style.display=(prev==='p-login'||prev==='p-user-rate')?'none':'flex'; return; }
  goHome();
}
function goHome(){ hist=[]; if(!currentUser && !currentRider && !currentVendor){ show('p-login'); return; } if(role==='user') show('p-user-home'); if(role==='rider') show('p-rider-home'); if(role==='vendor') show('p-vendor-home'); hist=[]; }
function goOrder(){ if(role==='user') show('p-user-track'); else if(role==='rider') show('p-rider-request'); else show('p-vendor-orders'); }
function goProfile(){ if(role==='user') show('p-user-profile'); else if(role==='rider') show('p-rider-profile'); else show('p-vendor-profile'); }
function logout(){ currentUser=null; currentRider=null; currentVendor=null; role='user'; cart=[]; activeOrder=null; pendingRatingOrder=null; try{ localStorage.removeItem('mm_user'); localStorage.removeItem('masmat_user'); localStorage.removeItem('mm_rider'); localStorage.removeItem('mm_vendor'); sessionStorage.removeItem('mm_user'); }catch(e){} let nav=document.getElementById('nav'); if(nav) nav.style.display='none'; hist=[]; ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');}); document.getElementById('p-login').classList.remove('hide'); }
window.addEventListener('load',()=>{
  try{ const s=localStorage.getItem('masmat_profile_photo'); if(s){ profilePhotoData=s; const pi=document.getElementById('profileImg'); if(pi){ pi.src=s; pi.style.display='block'; let ic=document.getElementById('profileImgIcon'); if(ic) ic.style.display='none'; } } }catch(e){}
  // FIX: Fresh open ALWAYS Login, hide nav, never auto-show Rate/Home, never syncAll on load
  try{ localStorage.removeItem('mm_pending_rating'); localStorage.removeItem('mm_show_rate'); sessionStorage.removeItem('mm_pending_rating'); }catch(e){}
  let nav=document.getElementById('nav'); if(nav) nav.style.display='none';
  ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});
  let lg=document.getElementById('p-login'); if(lg) lg.classList.remove('hide');
});

// ---------- PORTAL / AUTH ----------
function setMode(m){ document.getElementById('m-reg').classList.toggle('on',m==='reg'); document.getElementById('m-log').classList.toggle('on',m==='log'); document.getElementById('reg-fields').classList.toggle('hide',m!=='reg'); document.getElementById('log-fields').classList.toggle('hide',m!=='log'); }
function setPortal(p){ portal=p; document.getElementById('portal-customer').classList.toggle('hide',p!=='customer'); document.getElementById('portal-partner').classList.toggle('hide',p!=='partner'); if(p==='partner') setRole('rider'); }
function setRole(r){ role=r; document.getElementById('t-rider').classList.toggle('on',r==='rider'); document.getElementById('t-vendor').classList.toggle('on',r==='vendor'); document.getElementById('log-rider').classList.toggle('hide',r!=='rider'); document.getElementById('log-vendor').classList.toggle('hide',r!=='vendor'); }
function togglePass(id){ let el=document.getElementById(id); if(el) el.type=el.type==='password'?'text':'password'; }
async function fetchTable(t){ try{ let r=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?select=*&order=created_at.desc',{headers}); if(r.ok){ let d=await r.json(); return Array.isArray(d)?d:[]; } return []; }catch(e){ return []; } }
async function doRegister(){
  let name=document.getElementById('regName').value.trim(), email=document.getElementById('regEmail').value.trim(), pass=document.getElementById('regPass').value, phone=document.getElementById('regPhone').value.trim();
  if(!name||!email||!pass) return alert('Fill Name, Email and Password'); if(pass.length<6) return alert('Password must be 6+ chars');
  let r=await fetch(SUPABASE_URL+'/rest/v1/mm_customers',{method:'POST',headers:{...headers,'Prefer':'return=representation'},body:JSON.stringify({full_name:name,name:name,email:email,phone:phone,password:pass,status:'active',is_active:true})});
  if(!r.ok) return alert('Register failed - email may already exist. Try Login.');
  let d=await r.json(); currentUser=d[0]||{full_name:name,email:email,phone:phone}; role='user'; try{ localStorage.setItem('mm_user',JSON.stringify(currentUser)); }catch(e){}
  alert('✅ Registered! Welcome '+name); show('p-user-home');
}
async function login(){
  if(portal==='partner'){
    if(role==='rider'){
      let id=document.getElementById('riderID').value.trim(), pass=document.getElementById('riderPass').value; if(!id||!pass) return alert('Enter Staff ID + Password');
      let list=await fetchTable('mm_riders'); let u=list.find(x=>String(x.staff_id)===id && String(x.password)===pass);
      if(!u) return alert('Invalid Rider ID or Password'); if(u.status==='suspended'||u.is_active===false) return alert('Account suspended/disabled. Contact Admin.');
      currentRider=u; role='rider'; try{ localStorage.setItem('mm_rider',JSON.stringify(u)); }catch(e){} show('p-rider-home'); return;
    } else {
      let id=document.getElementById('vendorID').value.trim(), pass=document.getElementById('vendorPass').value; if(!id||!pass) return alert('Enter Vendor ID + Password');
      let list=await fetchTable('mm_vendors'); let u=list.find(x=>String(x.vendor_id)===id && String(x.password)===pass);
      if(!u) return alert('Invalid Vendor ID or Password'); if(u.status==='suspended'||u.is_active===false) return alert('Account suspended/disabled. Contact Admin.');
      currentVendor=u; role='vendor'; try{ localStorage.setItem('mm_vendor',JSON.stringify(u)); }catch(e){} show('p-vendor-home'); return;
    }
  }
  let email=document.getElementById('logEmail').value.trim(), pass=document.getElementById('logPass').value; if(!email||!pass) return alert('Enter Email + Password');
  let list=await fetchTable('mm_customers'); let u=list.find(x=>String(x.email).toLowerCase()===email.toLowerCase() && String(x.password)===pass);
  if(!u) return alert('Invalid Email or Password'); if(u.status==='suspended'||u.is_active===false) return alert('Account suspended. Contact Admin.');
  currentUser=u; role='user'; try{ localStorage.setItem('mm_user',JSON.stringify(u)); }catch(e){} show('p-user-home');
}
async function forgotPass(){ let email=prompt('Enter your email for reset:'); if(!email) return; try{ let r=await fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers,body:JSON.stringify({email:email})}); if(r.ok) alert('Reset link sent to '+email); else alert('Could not send reset link.'); }catch(e){ alert('Could not send reset.'); } }

// ---------- HOME / PROMOS - PHOTO ONLY, NO FORCED TEXT ----------
async function loadHomePromos(){
  let el=document.getElementById('homePromos'); if(!el) return;
  try{ let r=await fetch(SUPABASE_URL+'/rest/v1/mm_promos?order=created_at.desc&limit=20',{headers}); let d=await r.json(); promoSlides=(d||[]).filter(p=>p.is_active!==false); }catch(e){ promoSlides=[]; }
  promoIdx=0; renderPromoSlide();
  if(promoTimer) clearInterval(promoTimer);
  if(promoSlides.length>1) promoTimer=setInterval(()=>{ promoIdx=(promoIdx+1)%promoSlides.length; renderPromoSlide(); },5000);
}
function renderPromoSlide(){
  let el=document.getElementById('homePromos'); if(!el) return;
  if(!promoSlides.length){ el.innerHTML='<div class="empty">No promotions yet</div>'; return; }
  let p=promoSlides[promoIdx % promoSlides.length];
  let imgHtml=(p.image_url && String(p.image_url).trim())?'<img src="'+p.image_url+'" onerror="this.style.display=\'none\'" alt="">':'';
  let txt=(p.title||p.subtitle)?'<div class="promoText">'+(p.title?'<b>'+p.title+'</b><br>':'')+'<small>'+(p.subtitle||'')+'</small></div>':'';
  let btn=p.cta?'<div style="padding:12px"><button type="button" class="btn btnO" onclick="show(\'p-user-shop\')">'+p.cta+' →</button></div>':'';
  el.innerHTML='<div class="card promoCard">'+txt+imgHtml+btn+'</div><small>Showing '+(promoIdx+1)+' of '+promoSlides.length+'</small>';
}
async function loadUserHome(){
  if(currentUser){ let hn=document.getElementById('homeName'); if(hn) hn.innerText=currentUser.full_name||currentUser.name||'Customer'; }
  updateCartCount(); let orders=await fetchTable('mm_orders');
  let my=orders.filter(o=> currentUser && (o.customer_email===currentUser.email || o.customer_id===currentUser.id || o.customer_name===(currentUser.full_name||currentUser.name)));
  activeOrder=my.find(o=>!['delivered','cancelled'].includes(String(o.order_status||o.status||'').toLowerCase())) || my[0] || null;
  let st=document.getElementById('homeOrderStatus'), idEl=document.getElementById('homeOrderId');
  if(activeOrder){ if(idEl) idEl.innerText='#'+(activeOrder.order_number||activeOrder.id); if(st) st.innerText=(activeOrder.order_status||activeOrder.status||'Pending'); }
  else { if(idEl) idEl.innerText='—'; if(st) st.innerText='⏳ No active order yet'; }
}
function updateCartCount(){ let c=cart.reduce((a,i)=>a+(i.qty||1),0); let el=document.getElementById('cartCount'); if(el) el.innerText=c; document.querySelectorAll('.cartCount2').forEach(e=>e.innerText=c); }

// ---------- SHOP / MENU / CART ----------
async function loadShop(){
  let el=document.getElementById('shopList'); if(!el) return; el.innerHTML='Loading...';
  vendors=await fetchTable('mm_vendors'); let items=await fetchTable('mm_menu_items');
  let open=vendors.filter(v=>v.is_active!==false && v.status!=='suspended');
  if(!open.length){ el.innerHTML='<div class="empty">No vendors yet. Vendors appear when Admin approves them.</div>'; return; }
  el.innerHTML=open.map((v,i)=>{
    let count=items.filter(it=>String(it.vendor_id)===String(v.vendor_id||v.id)).length;
    let photo=v.photo_url||v.photo||''; let ph=photo?'<img src="'+photo+'" style="width:44px;height:44px;border-radius:50%;object-fit:cover">':'<span style="font-size:28px">🏪</span>';
    return '<div class="row" onclick="openMenu('+i+')" style="align-items:center;cursor:pointer">'+ph+'<span style="flex:1"><b>'+(v.store_name||v.business_name||v.name)+'</b><br><small>'+(v.address||v.phone||'')+' • '+count+' items • '+(v.is_open===false?'🔴 Closed':'🟢 Open')+'</small></span><span>›</span></div>';
  }).join('');
}
function doSearch(){ let q=(document.getElementById('searchBox').value||'').toLowerCase(); let rows=document.querySelectorAll('#shopList .row'); rows.forEach(r=>{ r.style.display=r.innerText.toLowerCase().includes(q)?'flex':'none'; }); }
async function openMenu(idx){
  currentMenuVendor=vendors[idx]; if(!currentMenuVendor) return;
  document.getElementById('menuTitle').innerText=(currentMenuVendor.store_name||currentMenuVendor.business_name||'MENU');
  let ms=document.getElementById('menuStatus'); if(ms) ms.innerHTML=currentMenuVendor.is_open===false?'<b style="color:red">🔴 Closed now</b>':'<b style="color:green">🟢 Open - Accepting orders</b>';
  let items=await fetchTable('mm_menu_items'); menuItems=items.filter(it=>String(it.vendor_id)===String(currentMenuVendor.vendor_id||currentMenuVendor.id));
  let el=document.getElementById('menuItems');
  if(!menuItems.length) el.innerHTML='<div class="empty">No menu items yet for this vendor.</div>';
  else el.innerHTML=menuItems.map((it,i)=>{ let ph=it.photo_url||it.photo||it.image_url||''; let phH=ph?'<img src="'+ph+'" style="width:56px;height:56px;border-radius:10px;object-fit:cover">':'<span style="font-size:30px">🍔</span>'; return '<div class="row" style="align-items:center">'+phH+'<span style="flex:1"><b>'+(it.item_name||it.name)+'</b><br><small>'+(it.description||'')+'</small><br><b>'+fmt(it.price||0)+'</b></span><button type="button" class="badge" onclick="addToCart('+i+')">+ Add</button></div>'; }).join('');
  loadVendorReviewsForUser(currentMenuVendor); show('p-user-menu');
}
function addToCart(i){ let it=menuItems[i]; let ex=cart.find(c=>String(c.id)===String(it.id)); if(ex) ex.qty=(ex.qty||1)+1; else cart.push({...it,qty:1,vendor_id:currentMenuVendor.vendor_id||currentMenuVendor.id,vendor_name:currentMenuVendor.store_name||currentMenuVendor.business_name}); updateCartCount(); alert((it.item_name||it.name)+' added to cart'); }
function renderCart(){
  let el=document.getElementById('cartItems'); if(!el) return;
  if(!cart.length){ el.innerHTML='<div class="empty">Cart is empty</div>'; document.getElementById('cartTotal').innerText=''; document.getElementById('checkoutBtn').style.display='none'; return; }
  document.getElementById('checkoutBtn').style.display='block';
  el.innerHTML=cart.map((it,i)=>'<div class="row"><span><b>'+(it.item_name||it.name)+'</b><br><small>'+fmt(it.price||0)+' x '+(it.qty||1)+'</small></span><span><button type="button" class="badge" onclick="changeQty('+i+',-1)">-</button> '+(it.qty||1)+' <button type="button" class="badge" onclick="changeQty('+i+',1)">+</button> <button type="button" class="badge" style="background:#e74c3c" onclick="removeCart('+i+')">✕</button></span></div>').join('');
  let sub=cart.reduce((a,i)=>a+(Number(i.price||0)*(i.qty||1)),0);
  document.getElementById('cartTotal').innerText='Subtotal: '+fmt(sub)+' + Delivery '+fmt(deliveryFee)+' = Total '+fmt(sub+deliveryFee);
}
function changeQty(i,d){ cart[i].qty=(cart[i].qty||1)+d; if(cart[i].qty<=0) cart.splice(i,1); updateCartCount(); renderCart(); }
function removeCart(i){ cart.splice(i,1); updateCartCount(); renderCart(); }
function showCart(){ renderCart(); show('p-user-cart'); }

// ---------- ADDRESS / PAY / ORDER ----------
async function useMyLocation(){ if(!navigator.geolocation) return alert('Geolocation not supported'); navigator.geolocation.getCurrentPosition(p=>{ let a=document.getElementById('addrManual'); if(a) a.value=p.coords.latitude.toFixed(5)+', '+p.coords.longitude.toFixed(5); calcAddressFare(); },()=>alert('Allow location permission')); }
async function calcAddressFare(){ let addr=document.getElementById('addrManual').value||'Rayfield Jos'; try{ let r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(addr+', Jos, Nigeria')); let d=await r.json(); let km=3; if(d[0]){ let la=parseFloat(d[0].lat), lo=parseFloat(d[0].lon); let R=6371, dLa=(la-9.8965)*Math.PI/180, dLo=(lo-8.8583)*Math.PI/180; let x=Math.sin(dLa/2)**2+Math.cos(9.8965*Math.PI/180)*Math.cos(la*Math.PI/180)*Math.sin(dLo/2)**2; km=2*R*Math.asin(Math.sqrt(x)); if(km<1) km=1.5; } addressDist=km; addressFare=Math.round(500+km*150); document.getElementById('addrFare').innerText=fmt(addressFare); document.getElementById('addrDist').innerText=km.toFixed(1)+' km'; }catch(e){ addressFare=500; } }
function confirmAddress(){ let addr=document.getElementById('addrManual').value.trim(); if(!addr) return alert('Enter delivery address'); deliveryFee=addressFare||500; renderPay(); show('p-user-pay'); }
function togglePromo(){ let cb=document.getElementById('promoToggle'); document.getElementById('promoBox').style.display=cb.checked?'block':'none'; }
async function applyPromo(){ let code=document.getElementById('promoCode').value.trim().toUpperCase(); if(!code) return; let list=await fetchTable('promos'); let p=list.find(x=>String(x.code).toUpperCase()===code && x.is_active!==false); if(!p){ document.getElementById('promoMsg').innerText='Invalid promo'; return; } let sub=cart.reduce((a,i)=>a+(Number(i.price||0)*(i.qty||1)),0); if(Number(p.min_order||0)>sub){ document.getElementById('promoMsg').innerText='Min order '+fmt(p.min_order)+' needed'; return; } appliedPromo=p; promoDiscount=p.type==='percent'?Math.round(sub*Number(p.value)/100):Number(p.value); document.getElementById('promoMsg').innerText='✅ Promo applied: -'+fmt(promoDiscount); renderPay(); }
function renderPay(){
  let sub=cart.reduce((a,i)=>a+(Number(i.price||0)*(i.qty||1)),0); let total=sub+deliveryFee-promoDiscount; if(total<0) total=0;
  document.getElementById('paySummary').innerHTML=cart.map(i=>'<div class="row"><span>'+(i.item_name||i.name)+' x '+(i.qty||1)+'</span><b>'+fmt(Number(i.price||0)*(i.qty||1))+'</b></div>').join('');
  document.getElementById('payBreakdown').innerHTML='Subtotal '+fmt(sub)+'<br>Delivery '+fmt(deliveryFee)+(promoDiscount?'<br>Promo -'+fmt(promoDiscount):'');
  document.getElementById('payTotal').innerText='Total to Pay: '+fmt(total); document.getElementById('payBtnTotal').innerText=fmt(total);
}
function selPay(el,method){ selectedPay=method; document.querySelectorAll('.payOpt').forEach(e=>e.classList.remove('sel')); el.classList.add('sel'); document.getElementById('payMsg').innerText='Selected: '+method; }
async function payNow(){
  if(!cart.length) return alert('Cart is empty');
  let sub=cart.reduce((a,i)=>a+(Number(i.price||0)*(i.qty||1)),0); let total=sub+deliveryFee-promoDiscount; if(total<0) total=0;
  let addr=document.getElementById('addrManual')?document.getElementById('addrManual').value:'';
  let orderNum='MM-'+Math.floor(100000+Math.random()*900000);
  let body={order_number:orderNum,customer_name:currentUser?currentUser.full_name||currentUser.name:'Guest',customer_email:currentUser?currentUser.email:'',customer_phone:currentUser?currentUser.phone:'',customer_id:currentUser?currentUser.id:null,delivery_address:addr,total_amount:total,total:total,subtotal:sub,delivery_fee:deliveryFee,payment_method:selectedPay,payment_status:selectedPay==='Cash on Delivery'?'pending':'paid',order_status:'pending',status:'pending',items:cart.map(i=>(i.item_name||i.name)+' x '+(i.qty||1)).join(', '),vendor_id:cart[0]?cart[0].vendor_id:null,vendor_name:cart[0]?cart[0].vendor_name:''};
  let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders',{method:'POST',headers:{...headers,'Prefer':'return=representation'},body:JSON.stringify(body)});
  if(!r.ok) return alert('Order failed. Try again.');
  let d=await r.json(); activeOrder=d[0]||body; activeOrder.id=activeOrder.id||orderNum;
  for(let it of cart){ await fetch(SUPABASE_URL+'/rest/v1/mm_order_items',{method:'POST',headers,body:JSON.stringify({order_id:activeOrder.id,item_name:it.item_name||it.name,quantity:it.qty||1,price:it.price||0,vendor_id:it.vendor_id})}); }
  cart=[]; promoDiscount=0; appliedPromo=null; updateCartCount(); window._ratedForOrder=null;
  alert('✅ Order placed! Ref #'+orderNum); show('p-user-track');
}
function selectVehicle(v){ selectedVehicle=v; alert('Vehicle: '+v); }
function confirmDelivery(){ let p=document.getElementById('vehPickup').value||document.getElementById('pickupLoc').value||'Pickup'; let d=document.getElementById('vehDrop').value||document.getElementById('dropLoc').value||'Drop'; alert('Delivery requested: '+p+' → '+d+' ('+selectedVehicle+'). A rider will be assigned.'); show('p-user-track'); }
function cancelOrder(){ if(!activeOrder) return alert('No active order'); if(!confirm('Cancel this order?')) return; updateOrderStatus('cancelled'); }
async function updateOrderStatus(s){ if(!activeOrder||!activeOrder.id) return; await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:s,status:s})}); activeOrder.order_status=s; activeOrder.status=s; renderTrack(); }
function orderAgain(){ cart=[]; show('p-user-shop'); }
function renderTrack(){
  let empty=document.getElementById('trackEmpty'), live=document.getElementById('trackLiveBox'); if(!empty||!live) return;
  if(!activeOrder){ empty.classList.remove('hide'); live.classList.add('hide'); return; }
  empty.classList.add('hide'); live.classList.remove('hide');
  document.getElementById('trackOrderId').innerText='#'+(activeOrder.order_number||activeOrder.id);
  let st=String(activeOrder.order_status||activeOrder.status||'pending');
  document.getElementById('liveStatus').innerText=st.toUpperCase(); document.getElementById('liveSub').innerText='Order #'+(activeOrder.order_number||activeOrder.id);
  let isDel=st==='delivered'; document.getElementById('orderAgainBtn').style.display=isDel?'block':'none';
  document.getElementById('cancelOrderBtn').style.display=['pending','preparing','accepted'].includes(st)?'block':'none';
}
async function pollOrder(){ if(!activeOrder||!activeOrder.id||!currentUser) return; try{ let r=await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id)+'&select=*',{headers}); let d=await r.json(); if(d&&d[0]){ let old=String(activeOrder.order_status||''); activeOrder=d[0]; if(String(activeOrder.order_status)!==old) renderTrack(); if(String(activeOrder.order_status||'').toLowerCase()==='delivered' && role==='user' && currentUser && !window._ratedForOrder){ try{ if(localStorage.getItem('mm_rated_'+activeOrder.id)==='1'){ window._ratedForOrder=activeOrder.id; } }catch(e){} if(!window._ratedForOrder){ window._ratedForOrder=activeOrder.id; setTimeout(()=>showRatingPopup(activeOrder),800); } } } }catch(e){} }
setInterval(()=>{ if(activeOrder&&currentUser) pollOrder(); },3000);
function setOrderStatus(newStatus){ if(!activeOrder) return; activeOrder.order_status=newStatus; activeOrder.status=newStatus; renderTrack(); if(newStatus==='delivered'&&role==='user'&&currentUser&&!window._ratedForOrder){ try{ if(localStorage.getItem('mm_rated_'+activeOrder.id)==='1'){ window._ratedForOrder=activeOrder.id; } }catch(e){} if(!window._ratedForOrder){ window._ratedForOrder=activeOrder.id; setTimeout(()=>showRatingPopup(activeOrder),800); } } }

// ---------- RATING - FIX: ONCE ONLY ----------
function showRatingPopup(order){
  if(!currentUser) return;
  if(!order||!order.id) return;
  try{ if(localStorage.getItem('mm_rated_'+order.id)==='1') return; }catch(e){}
  pendingRatingOrder=order;
  let refEl=document.getElementById('rateOrderRef'); if(refEl) refEl.innerText=order.order_number||order.id||'—';
  show('p-user-rate');
}
function skipRating(){
  try{ if(pendingRatingOrder&&pendingRatingOrder.id) localStorage.setItem('mm_rated_'+pendingRatingOrder.id,'1'); }catch(e){}
  pendingRatingOrder=null;
  if(!currentUser){ show('p-login'); return; }
  show('p-user-home');
}
async function submitRating(){
  if(!pendingRatingOrder) return alert('No order to rate');
  let rr=Number(document.getElementById('rateRiderStars').value||5), vr=Number(document.getElementById('rateVendorStars').value||5), cm=document.getElementById('rateComment').value||'';
  await fetch(SUPABASE_URL+'/rest/v1/mm_ratings',{method:'POST',headers,body:JSON.stringify({order_number:pendingRatingOrder.order_number||pendingRatingOrder.id,customer_name:currentUser?currentUser.full_name||currentUser.name:'',rider_rating:rr,vendor_rating:vr,comment:cm})});
  try{ if(pendingRatingOrder.id) localStorage.setItem('mm_rated_'+pendingRatingOrder.id,'1'); }catch(e){}
  pendingRatingOrder=null; alert('✅ Thanks for rating!'); show('p-user-home');
}
async function submitUserReview(){ if(!currentMenuVendor) return; let stars=Number(document.getElementById('userReviewStars').value||5), txt=document.getElementById('userReviewText').value.trim(); if(!txt) return alert('Write a comment'); await fetch(SUPABASE_URL+'/rest/v1/mm_reviews',{method:'POST',headers,body:JSON.stringify({vendor_id:currentMenuVendor.vendor_id||currentMenuVendor.id,customer_name:currentUser?currentUser.full_name||currentUser.name:'Customer',rating:stars,comment:txt})}); document.getElementById('userReviewText').value=''; alert('✅ Review posted'); loadVendorReviewsForUser(currentMenuVendor); }
async function loadVendorReviewsForUser(v){ let el=document.getElementById('userVendorReviews'); if(!el) return; let list=await fetchTable('mm_reviews'); let my=list.filter(x=>String(x.vendor_id)===String(v.vendor_id||v.id)); el.innerHTML=my.length?my.map(x=>'<div class="row"><span><b>'+(x.customer_name||'Customer')+'</b><br><small>'+(x.comment||'')+'</small></span><b>'+'⭐'.repeat(Math.max(1,Math.min(5,x.rating||5)))+'</b></div>').join(''):'<div class="empty">No reviews yet — be the first!</div>'; }

// ---------- PROFILE / SUPPORT ----------
function renderProfile(){ if(!currentUser) return; document.getElementById('profileName').innerText=currentUser.full_name||currentUser.name||'—'; document.getElementById('profileEmail').innerText=currentUser.email||'—'; document.getElementById('profilePhone').innerText=currentUser.phone||'—'; document.getElementById('profileAddr').innerText=currentUser.address||'—'; loadUserHistory(); }
async function loadUserHistory(){ let el=document.getElementById('userOrderHistory'); if(!el) return; let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>o.customer_email===currentUser.email||o.customer_id===currentUser.id); el.innerHTML=my.length?my.slice(0,10).map(o=>'<div class="row"><span>#'+(o.order_number||o.id)+'<br><small>'+(o.order_status||o.status)+'</small></span><b>'+fmt(o.total_amount||o.total||0)+'</b></div>').join(''):'<div class="empty">No orders yet</div>'; }
function previewProfilePhoto(e){ let f=e.target.files[0]; if(!f) return; let r=new FileReader(); r.onload=function(ev){ profilePhotoData=ev.target.result; let p=document.getElementById('profilePreview'); if(p){ p.src=profilePhotoData; p.style.display='block'; } let pi=document.getElementById('profilePreviewIcon'); if(pi) pi.style.display='none'; }; r.readAsDataURL(f); }
async function saveProfile(){ let n=document.getElementById('eName').value.trim()||currentUser.full_name, em=document.getElementById('eEmail').value.trim()||currentUser.email, ph=document.getElementById('ePhone').value.trim()||currentUser.phone, ad=document.getElementById('eAddr').value.trim()||currentUser.address; let patch={full_name:n,name:n,email:em,phone:ph,address:ad}; if(profilePhotoData){ patch.photo_url=profilePhotoData; patch.photo=profilePhotoData; } await fetch(SUPABASE_URL+'/rest/v1/mm_customers?id=eq.'+encodeURIComponent(currentUser.id),{method:'PATCH',headers,body:JSON.stringify(patch)}); currentUser={...currentUser,...patch}; try{ localStorage.setItem('mm_user',JSON.stringify(currentUser)); }catch(e){} alert('✅ Profile saved'); show('p-user-profile'); }
function toggleFaq(id){ let el=document.getElementById(id); if(el) el.style.display=el.style.display==='block'?'none':'block'; }
function openLiveChat(){ document.getElementById('liveChatBox').classList.remove('hide'); }
function sendChat(){ let inp=document.getElementById('chatInput'); let t=inp.value.trim(); if(!t) return; let box=document.getElementById('chatMessages'); box.innerHTML+='<div><b>You:</b> '+t+'</div><div><small>Admin will reply soon.</small></div>'; inp.value=''; }

// ---------- RIDER ----------
async function loadRiderHome(){ if(!currentRider) return; document.getElementById('riderCardName').innerText=currentRider.full_name||currentRider.name||'Rider'; document.getElementById('riderStaffId').innerText=currentRider.staff_id||'—'; document.getElementById('riderProfileName').innerText=currentRider.full_name||currentRider.name||'Rider'; document.getElementById('riderProfileId').innerText=currentRider.staff_id||'—'; let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>o.rider_id===currentRider.staff_id||o.rider_id===currentRider.id); document.getElementById('riderTrips').innerText=my.filter(o=>String(o.order_status)==='delivered').length; document.getElementById('riderTotalTrips').innerText=my.filter(o=>String(o.order_status)==='delivered').length; let earn=my.filter(o=>String(o.order_status)==='delivered').reduce((a,o)=>a+(Number(o.total_amount||o.total||0)*0.1),0); document.getElementById('riderWalletBalance').innerText=fmt(earn); document.getElementById('riderTotalEarnings').innerText=fmt(earn); document.getElementById('riderOrderHistory').innerHTML=my.length?my.slice(0,10).map(o=>'<div class="row"><span>#'+(o.order_number||o.id)+'</span><b>'+fmt(o.total_amount||o.total||0)+' • '+(o.order_status||o.status)+'</b></div>').join(''):'<div class="empty">No orders yet</div>'; }
function toggleWallet(){ let el=document.getElementById('riderWalletBalance'); if(el) el.innerText=el.innerText.includes('₦')?'••••':'₦0'; }
async function refreshRiderRequest(){ let orders=await fetchTable('mm_orders'); let pend=orders.filter(o=>['pending','preparing','accepted'].includes(String(o.order_status||o.status||'').toLowerCase())); document.getElementById('riderNewCount').innerText=pend.length+' New'; let body=document.getElementById('riderReqBody'); if(!pend.length){ body.innerHTML='<div class="empty">No live requests yet</div>'; document.getElementById('riderReqDetails').style.display='none'; return; } let o=pend[0]; activeOrder=o; body.innerHTML='<b>New Order #'+(o.order_number||o.id)+'</b><br>'+(o.items||'')+'<br>Total '+fmt(o.total_amount||o.total||0); document.getElementById('riderReqPickup').innerText=o.vendor_name||'Vendor'; document.getElementById('riderReqDrop').innerText=o.delivery_address||'—'; document.getElementById('riderReqVendor').innerText=o.vendor_id||'—'; document.getElementById('riderReqTotal').innerText=fmt(o.total_amount||o.total||0); document.getElementById('riderReqDetails').style.display='block'; }
async function riderAccept(){ if(!activeOrder) return alert('No request'); await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:'rider_assigned',status:'rider_assigned',rider_id:currentRider.staff_id,rider_name:currentRider.full_name||currentRider.name})}); activeOrder.order_status='rider_assigned'; alert('✅ Accepted! Go to pickup'); show('p-rider-pickup'); }
function riderReject(){ activeOrder=null; alert('Request rejected'); show('p-rider-home'); }
function riderPickedUp(){ if(activeOrder){ updateOrderStatus('picked_up'); } show('p-rider-deliver'); }
function confirmRiderPayment(m){ alert('Payment confirmed: '+m); }
async function riderDelivered(){ if(!activeOrder) return; await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:'delivered',status:'delivered'})}); activeOrder.order_status='delivered'; alert('✅ Marked Delivered'); show('p-rider-home'); }

// ---------- VENDOR ----------
async function loadVendorHome(){ if(!currentVendor) return; document.getElementById('vendorHomeName').innerText=currentVendor.store_name||currentVendor.business_name||'Vendor'; document.getElementById('vendorProfileName').innerText=currentVendor.store_name||currentVendor.business_name||'—'; document.getElementById('vendorProfileId').innerText=currentVendor.vendor_id||'—'; document.getElementById('vendorProfileEmail').innerText=currentVendor.email||'—'; document.getElementById('vendorProfilePhone').innerText=currentVendor.phone||'—'; document.getElementById('vendorProfileAddr').innerText=currentVendor.address||'—'; let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>String(o.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); let today=my.filter(o=>String(o.created_at||'').slice(0,10)===new Date().toISOString().slice(0,10)); document.getElementById('vendorTodayOrders').innerText=today.length; document.getElementById('vendorTodayRev').innerText=fmt(today.reduce((a,o)=>a+(Number(o.total_amount||o.total||0)),0)); document.getElementById('vendorNewCount').innerText=my.filter(o=>['pending'].includes(String(o.order_status||'').toLowerCase())).length; let items=await fetchTable('mm_menu_items'); let mine=items.filter(it=>String(it.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); document.getElementById('vendorMenuCount').innerText=mine.length+' items'; document.getElementById('vendorMenuCount2').innerText=mine.length+' items'; renderVendorMenuPageList(mine); }
function toggleOpen(){ let now=currentVendor.is_open===false; currentVendor.is_open=!now; fetch(SUPABASE_URL+'/rest/v1/mm_vendors?vendor_id=eq.'+encodeURIComponent(currentVendor.vendor_id),{method:'PATCH',headers,body:JSON.stringify({is_open:currentVendor.is_open})}); document.getElementById('myStatus').innerText=currentVendor.is_open?'OPEN':'CLOSED'; document.getElementById('toggleBtn').innerText=currentVendor.is_open?'🔴 CLOSE STORE':'🟢 OPEN STORE'; }
let vendorItemPhotoData=null;
function previewVendorItemPhoto(e){ let f=e.target.files[0]; if(!f) return; let r=new FileReader(); r.onload=function(ev){ vendorItemPhotoData=ev.target.result; let p=document.getElementById('vItemPhotoPreview'); if(p){ p.src=vendorItemPhotoData; p.style.display='block'; } let ic=document.getElementById('vItemPhotoIcon'); if(ic) ic.style.display='none'; }; r.readAsDataURL(f); }
function openVendorAdd(){ document.getElementById('editIdx').value='-1'; document.getElementById('vSaveBtn').innerText='+ Add Item to Menu'; document.getElementById('vCancelBtn').style.display='none'; show('p-vendor-add'); }
async function addVendorItem(){ let n=document.getElementById('vName').value.trim(), d=document.getElementById('vDesc').value.trim(), pr=Number(document.getElementById('vPrice').value); if(!n||!pr) return alert('Enter Name + Price'); let body={vendor_id:currentVendor.vendor_id||currentVendor.id,item_name:n,name:n,description:d,price:pr,photo_url:vendorItemPhotoData||'',photo:vendorItemPhotoData||'',is_available:true}; let r=await fetch(SUPABASE_URL+'/rest/v1/mm_menu_items',{method:'POST',headers,body:JSON.stringify(body)}); if(!r.ok) return alert('Add failed'); alert('✅ Item added'); document.getElementById('vName').value=''; document.getElementById('vDesc').value=''; document.getElementById('vPrice').value=''; vendorItemPhotoData=null; loadVendorHome(); show('p-vendor-menu-page'); }
function cancelEdit(){ document.getElementById('vName').value=''; document.getElementById('vDesc').value=''; document.getElementById('vPrice').value=''; }
async function renderVendorMenuPage(){ let items=await fetchTable('mm_menu_items'); let mine=items.filter(it=>String(it.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); renderVendorMenuPageList(mine); }
function renderVendorMenuPageList(mine){ let el=document.getElementById('vendorMenuList'); if(!el) return; el.innerHTML=mine.length?mine.map(it=>'<div class="row"><span><b>'+(it.item_name||it.name)+'</b><br><small>'+fmt(it.price||0)+'</small></span><button type="button" class="badge" style="background:#e74c3c" onclick="deleteVendorItem(\''+it.id+'\')">Delete</button></div>').join(''):'<div class="empty">No items yet</div>'; }
async function deleteVendorItem(id){ if(!confirm('Delete item?')) return; await fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers}); renderVendorMenuPage(); }
async function loadVendorReviews(){ let el=document.getElementById('vendorReviewsList'); if(!el) return; let list=await fetchTable('mm_reviews'); let my=list.filter(x=>String(x.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); el.innerHTML=my.length?my.map(x=>'<div class="row"><span><b>'+(x.customer_name||'Customer')+'</b><br><small>'+(x.comment||'')+'</small></span><b>'+'⭐'.repeat(Math.max(1,Math.min(5,x.rating||5)))+'</b></div>').join(''):'<div class="empty">No reviews yet</div>'; document.getElementById('vendorReviewCount').innerText=my.length; }
async function filterVendorHistory(f){ let el=document.getElementById('vendorHistoryList'); if(!el) return; let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>String(o.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); if(f==='pending') my=my.filter(o=>['pending','preparing','accepted'].includes(String(o.order_status||'').toLowerCase())); if(f==='transit') my=my.filter(o=>['rider_assigned','picked_up','delivering','in_transit'].includes(String(o.order_status||'').toLowerCase())); if(f==='delivered') my=my.filter(o=>String(o.order_status||'').toLowerCase()==='delivered'); ['all','pending','transit','delivered'].forEach(x=>{let e=document.getElementById('htab-'+x); if(e) e.classList.toggle('on',x===f);}); el.innerHTML=my.length?my.map(o=>'<div class="row"><span>#'+(o.order_number||o.id)+'<br><small>'+(o.items||'')+'</small></span><b>'+fmt(o.total_amount||o.total||0)+' • '+(o.order_status||o.status)+'</b></div>').join(''):'<div class="empty">No Orders Yet</div>'; }
async function filterVendorOrders(f){ let el=document.getElementById('vendorOrdersList'); if(!el) return; let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>String(o.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); if(f==='pending') my=my.filter(o=>['pending','preparing','accepted'].includes(String(o.order_status||'').toLowerCase())); if(f==='transit') my=my.filter(o=>['rider_assigned','picked_up','delivering'].includes(String(o.order_status||'').toLowerCase())); if(f==='delivered') my=my.filter(o=>String(o.order_status||'').toLowerCase()==='delivered'); ['all','pending','transit','delivered'].forEach(x=>{let e=document.getElementById('vtab-'+x); if(e) e.classList.toggle('on',x===f);}); el.innerHTML=my.length?my.map(o=>'<div class="row"><span>#'+(o.order_number||o.id)+'<br><small>'+(o.items||'')+'</small></span><b>'+fmt(o.total_amount||o.total||0)+' • '+(o.order_status||o.status)+'</b></div>').join(''):'<div class="empty">No Orders Yet</div>'; if(my.length){ let o=my[0]; document.getElementById('vendorCurrentOrder').innerHTML='#'+(o.order_number||o.id)+' • '+(o.items||'')+' • '+fmt(o.total_amount||o.total||0); document.getElementById('vendorOrderStatus').innerText=o.order_status||o.status; activeOrder=o; document.getElementById('vendorAcceptBtn').style.display=String(o.order_status).toLowerCase()==='pending'?'block':'none'; document.getElementById('vendorRejectBtn').style.display=String(o.order_status).toLowerCase()==='pending'?'block':'none'; document.getElementById('vendorPreparedBtn').style.display=['accepted','preparing'].includes(String(o.order_status).toLowerCase())?'block':'none'; document.getElementById('vendorRequestRiderBtn').style.display=String(o.order_status).toLowerCase()==='prepared'?'block':'none'; } }
async function vendorAccept(){ if(!activeOrder) return; await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:'accepted',status:'accepted'})}); alert('✅ Order Accepted'); filterVendorOrders('all'); }
async function vendorReject(){ if(!activeOrder) return; await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:'cancelled',status:'cancelled'})}); alert('Order Rejected'); filterVendorOrders('all'); }
async function vendorPrepared(){ if(!activeOrder) return; await fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+encodeURIComponent(activeOrder.id),{method:'PATCH',headers,body:JSON.stringify({order_status:'prepared',status:'prepared'})}); alert('✅ Prepared - Ready for Rider'); filterVendorOrders('all'); }
function requestRiderForPickup(){ document.getElementById('searchRiderBox').classList.remove('hide'); alert('Searching for nearby riders...'); }
async function renderFinance(f){ let orders=await fetchTable('mm_orders'); let my=orders.filter(o=>String(o.vendor_id)===String(currentVendor.vendor_id||currentVendor.id)); let del=my.filter(o=>String(o.order_status)==='delivered'); let can=my.filter(o=>String(o.order_status)==='cancelled'); document.getElementById('finSales').innerText=fmt(del.reduce((a,o)=>a+(Number(o.total_amount||o.total||0)),0)); document.getElementById('finSalesCount').innerText=del.length+' delivered orders'; document.getElementById('finDelivered').innerText=del.length; document.getElementById('finCancelled').innerText=can.length; let list=f==='delivered'?del:f==='cancelled'?can:my; let el=document.getElementById('finList'); el.innerHTML=list.length?list.map(o=>'<div class="row"><span>#'+(o.order_number||o.id)+'<br><small>'+(o.order_status||o.status)+'</small></span><b>'+fmt(o.total_amount||o.total||0)+'</b></div>').join(''):'<div class="empty">No orders yet</div>'; }
function showFin(f){ ['del','can','all'].forEach(x=>{let e=document.getElementById('tab-'+x); if(e) e.classList.remove('on');}); if(f==='delivered') document.getElementById('tab-del').classList.add('on'); if(f==='cancelled') document.getElementById('tab-can').classList.add('on'); if(f==='all') document.getElementById('tab-all').classList.add('on'); renderFinance(f); }
function requestWithdrawal(){ let amt=prompt('Enter withdrawal amount (₦, min 5000):'); if(!amt||Number(amt)<5000) return alert('Min withdrawal is ₦5000'); alert('✅ Withdrawal request sent to Admin. Admin approves Mon & Thu.'); }
function previewVendorPhoto(e){ let f=e.target.files[0]; if(!f) return; let r=new FileReader(); r.onload=function(ev){ let p=document.getElementById('vendorProfileImg'); if(p){ p.src=ev.target.result; p.style.display='block'; } let ic=document.getElementById('vendorProfileIcon'); if(ic) ic.style.display='none'; }; r.readAsDataURL(f); }
async function saveVendorProfile(){ let em=document.getElementById('vEmail').value.trim()||currentVendor.email, ph=document.getElementById('vPhone').value.trim()||currentVendor.phone, ad=document.getElementById('vAddr').value.trim()||currentVendor.address; await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?vendor_id=eq.'+encodeURIComponent(currentVendor.vendor_id),{method:'PATCH',headers,body:JSON.stringify({email:em,phone:ph,address:ad})}); currentVendor={...currentVendor,email:em,phone:ph,address:ad}; alert('✅ Vendor profile saved'); show('p-vendor-home'); }
