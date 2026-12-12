const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const PAYSTACK_PUBLIC_KEY="PASTE_YOUR_PAYSTACK_pk_test_KEY";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
let role='user',mode='reg',hist=[],myOpen=true,cart=[],payMethod='Card',orderStatus='waiting',currentUser=null,currentRider=null,currentVendor=null,selectedVehicle='Bike';
let vendors=[];
let vendorOrders=[];
let settings={vendor_commission:10,rider_fee:800,rider_per_km:150,customer_delivery_fee:500,min_vendor_withdrawal:5000};
let riderWallet={earnings:0,trips:0,cashToRemit:0};
let vendorWallet={pending:0,available:0,totalSales:0};
let profilePhotoData="";
let activePromo=null, promoDiscount=0;
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
let ALL=['p-login','p-user-home','p-user-shop','p-user-menu','p-user-cart','p-user-support','p-user-profile','p-user-edit','p-user-track','p-user-pay','p-user-new','p-user-vehicle','p-rider-home','p-rider-request','p-rider-pickup','p-rider-deliver','p-rider-status','p-rider-nav','p-rider-earnings','p-rider-menu','p-rider-profile','p-vendor-home','p-vendor-orders','p-vendor-finance','p-vendor-profile'];
async function loadSettings(){
  try{
    const r=await fetch(SUPABASE_URL+'/rest/v1/app_settings?select=*&limit=1',{headers});
    const d=await r.json();
    if(d&&d[0]) settings={...settings,...d[0]};
  }catch(e){}
  let el=document.getElementById('vendorCommLabel');
  if(el) el.innerText=settings.vendor_commission+'% to MasMat';
}
async function loadRealData(){
  await loadSettings();
  try{
    const r=await fetch(SUPABASE_URL+'/rest/v1/vendors?select=*',{headers});
    if(r.ok){
      const d=await r.json();
      if(Array.isArray(d)&&d.length) vendors=d.map(v=>({name:v.name||v.business_name||'Vendor',type:v.type||'Restaurant',rate:v.rating? v.rating+' ★':'-',open:v.is_open!==false,menu:v.menu||[]}));
    }
  }catch(e){}
  try{
    const r2=await fetch(SUPABASE_URL+'/rest/v1/orders?select=*&order=created_at.desc',{headers});
    if(r2.ok){
      const d2=await r2.json();
      if(Array.isArray(d2)) vendorOrders=d2.map(o=>({id:o.id||'-',customer:o.customer_name||'-',items:o.items||'-',total:Number(o.total)||0,date:o.created_at||'-',status:o.status||'delivered',pay:o.payment_method||'-',addr:o.address||'-'}));
    }
  }catch(e){}
  renderFinance('delivered');
}
loadRealData();
function setMode(m){
  mode=m;
  document.getElementById('m-reg').classList.toggle('on',m==='reg');
  document.getElementById('m-log').classList.toggle('on',m==='log');
  document.getElementById('reg-fields').classList.toggle('hide',m!=='reg');
  document.getElementById('log-fields').classList.toggle('hide',m!=='log');
  updateTitle();
}
function setRole(r){
  role=r;
  ['user','rider','vendor'].forEach(x=>{document.getElementById('t-'+x).classList.toggle('on',x===r)});
  if(r==='user'){document.getElementById('modeTabs').style.display='flex';setMode(mode);}
  else{document.getElementById('modeTabs').style.display='none';document.getElementById('reg-fields').classList.add('hide');document.getElementById('log-fields').classList.remove('hide');mode='log';}
  ['log-user','log-rider','log-vendor'].forEach((id,i)=>{document.getElementById(id).classList.toggle('hide',['user','rider','vendor'][i]!==r)});
  updateTitle();
}
function updateTitle(){
  let label=role==='user'?'CUSTOMER':role==='rider'?'RIDER':'VENDOR';
  let m=role==='user'?(mode==='reg'?'REGISTER':'LOGIN'):'LOGIN ONLY - USE ADMIN ID';
  document.getElementById('roleTitle').innerText=label+' - '+m;
}
function show(id){
  let visible=ALL.find(x=>!document.getElementById(x).classList.contains('hide'));
  if(visible&&visible!=='p-login') hist.push(visible);
  ALL.forEach(x=>document.getElementById(x).classList.add('hide'));
  document.getElementById(id).classList.remove('hide');
  window.scrollTo(0,0);
  if(id==='p-user-shop') renderShops('');
  if(id==='p-user-cart') renderCart();
  if(id==='p-vendor-home') renderVendorMenu();
  if(id==='p-user-pay') renderPay();
  if(id==='p-vendor-finance') renderFinance(finFilter);
}
function goBack(){
  if(hist.length>0){
    let prev=hist.pop();
    ALL.forEach(x=>document.getElementById(x).classList.add('hide'));
    document.getElementById(prev).classList.remove('hide');
  } else { goHome(); }
}
async function syncCustomerToAdmin(name,email,phone){
  if(!email) return;
  try{
    const check=await fetch(SUPABASE_URL+'/rest/v1/customers?email=eq.'+encodeURIComponent(email)+'&select=id',{headers});
    const arr=await check.json();
    if(arr && arr.length>0){
      await fetch(SUPABASE_URL+'/rest/v1/customers?email=eq.'+encodeURIComponent(email),{method:'PATCH',headers,body:JSON.stringify({name:name,phone:phone||'',status:'active',is_active:true})});
    } else {
      await fetch(SUPABASE_URL+'/rest/v1/customers',{method:'POST',headers,body:JSON.stringify({name:name,email:email,phone:phone||'',status:'active',is_active:true})});
    }
  }catch(e){}
}
async function doRegister(){
  const name=document.getElementById('regName').value.trim();
  const email=document.getElementById('regEmail').value.trim();
  const pass=document.getElementById('regPass').value;
  const phoneVal=document.getElementById('regPhone').value.trim();
  if(!name||!email||!pass) return alert('Fill Full Name, Email and Password');
  try{
    const signupBody={email:email,password:pass,data:{full_name:name}};
    const res=await fetch(SUPABASE_URL+'/auth/v1/signup',{method:'POST',headers,body:JSON.stringify(signupBody)});
    const j=await res.json();
    if(!res.ok) return alert(j.msg||j.message||'Registration failed - email may already exist. Try Login.');
    await syncCustomerToAdmin(name,email,phoneVal);
    alert('Registered! Now Login with same email.');
    setMode('log');
  }catch(e){ alert('Registration failed - check internet'); }
}
async function login(){
  if(role==='user'){
    const email=document.getElementById('logEmail').value.trim();
    const pass=document.getElementById('logPass').value;
    if(!email||!pass) return alert('Enter Email + Password');
    try{
      const res=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers,body:JSON.stringify({email:email,password:pass})});
      const j=await res.json();
      if(!res.ok) return alert('Incorrect Email or Password. Please Register first.');
      const nm=(j.user&&j.user.user_metadata&&j.user.user_metadata.full_name)||email;
      currentUser={name:nm,email:email};
      await syncCustomerToAdmin(nm,email,'');
      document.getElementById('homeName').innerText=nm;
      document.getElementById('profileName').innerText=nm;
      document.getElementById('profileEmail').innerText=email;
      await loadRealData();
      document.getElementById('nav').style.display='flex';
      show('p-user-home');
      return;
    }catch(e){ return alert('Login failed - check internet'); }
  }
  if(role==='rider'){
    const id=document.getElementById('riderID').value.trim();
    const pass=document.getElementById('riderPass').value;
    if(!id||!pass) return alert('Enter Staff ID + Password from Admin');
    try{
      const r=await fetch(SUPABASE_URL+"/rest/v1/riders?staff_id=eq."+encodeURIComponent(id)+"&select=*",{headers});
      const arr=await r.json();
      if(!arr||!arr.length) return alert('Staff ID not found. Ask Admin to create you.');
      if(String(arr[0].password)!==pass) return alert('Incorrect Password for this Staff ID');
      if(arr[0].status==='suspended'||arr[0].is_active===false) return alert('Your account is Suspended / Disabled by Admin. Contact Admin.');
      currentRider=arr[0];
    }catch(e){ return alert('Login failed'); }
    const nm=currentRider.name||id;
    ['riderHomeName','riderCardName','riderProfileName'].forEach(x=>document.getElementById(x).innerText=nm);
    document.getElementById('riderStaffId').innerText=id;
    document.getElementById('riderProfileId').innerText=id;
    document.getElementById('nav').style.display='flex';
    show('p-rider-home');
    return;
  }
  if(role==='vendor'){
    const id=document.getElementById('vendorID').value.trim();
    const pass=document.getElementById('vendorPass').value;
    if(!id||!pass) return alert('Enter Vendor ID + Password from Admin');
    try{
      const r=await fetch(SUPABASE_URL+"/rest/v1/vendors?vendor_id=eq."+encodeURIComponent(id)+"&select=*",{headers});
      const arr=await r.json();
      if(!arr||!arr.length) return alert('Vendor ID not found. Ask Admin to create you.');
      if(String(arr[0].password)!==pass) return alert('Incorrect Password for this Vendor ID');
      if(arr[0].status==='suspended'||arr[0].is_active===false) return alert('Your account is Suspended / Disabled by Admin. Contact Admin.');
      currentVendor=arr[0];
    }catch(e){ return alert('Login failed'); }
    const nm=currentVendor.name||currentVendor.business_name||id;
    document.getElementById('vendorHomeName').innerText=nm;
    document.getElementById('vendorProfileName').innerText=nm;
    document.getElementById('vendorProfileId').innerText=id;
    await loadRealData();
    document.getElementById('nav').style.display='flex';
    show('p-vendor-home');
    return;
  }
}
async function forgotPass(){
  const email=prompt('Enter your registered email:');
  if(!email) return;
  try{
    const r=await fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers,body:JSON.stringify({email:email})});
    if(!r.ok) return alert('Could not send reset');
    alert('Reset link sent to '+email);
  }catch(e){ alert('Reset failed'); }
}
function logout(){document.getElementById('nav').style.display='none';hist=[];ALL.forEach(x=>document.getElementById(x).classList.add('hide'));document.getElementById('p-login').classList.remove('hide');}
function goHome(){hist=[];if(role==='user')show('p-user-home');if(role==='rider')show('p-rider-home');if(role==='vendor')show('p-vendor-home');hist=[];}
function goOrder(){if(role==='user')show('p-user-new');if(role==='rider')show('p-rider-request');if(role==='vendor')show('p-vendor-orders');}
function goProfile(){if(role==='user')show('p-user-profile');if(role==='rider')show('p-rider-profile');if(role==='vendor')show('p-vendor-profile');}
function renderShops(q){
  let list=document.getElementById('shopList');
  if(!vendors.length){list.innerHTML='<div class="empty">No vendors yet<br><small>Real vendors from Admin will appear here</small></div>';return;}
  let html='';
  vendors.forEach((v,i)=>{
    if(q&&!v.name.toLowerCase().includes(q.toLowerCase())&&!v.type.toLowerCase().includes(q.toLowerCase())) return;
    html+='<div class="row" onclick="openMenu('+i+')"><span>'+v.name+'<br><small>'+v.type+' • '+v.rate+'</small></span><span class="'+(v.open?'open':'closed')+'">'+(v.open?'🟢 Open':'🔴 Closed')+'</span></div>';
  });
  list.innerHTML=html||'<div class="empty">No results</div>';
}
function doSearch(){renderShops(document.getElementById('searchBox').value);}
function openMenu(i){
  let v=vendors[i];
  document.getElementById('menuTitle').innerText=v.name.toUpperCase()+' MENU';
  document.getElementById('menuStatus').innerHTML='<span class="'+(v.open?'open':'closed')+'">'+(v.open?'🟢 OPEN':'🔴 CLOSED')+'</span><br><br>';
  let h='';
  (v.menu||[]).forEach((m,idx)=>{h+='<div class="item"><div class="itemImg">'+(m.img||'🍽️')+'</div><div style="flex:1"><b>'+m.n+'</b><br><small>'+(m.d||'')+'</small><br><b>'+fmt(m.p)+'</b></div><button type="button" class="addBtn" onclick="addToCart('+i+','+idx+')">+ ADD</button></div>';});
  document.getElementById('menuItems').innerHTML=h||'<div class="empty">No items yet</div>';
  show('p-user-menu');
}
function addToCart(vi,mi){
  let item=vendors[vi].menu[mi];
  cart.push({name:item.n,price:Number(item.p)||0,img:item.img||'🍽️',desc:item.d||'',store:vendors[vi].name});
  updateCart();
  alert(item.n+' added to cart!');
}
function updateCart(){document.getElementById('cartCount').innerText=cart.length;document.querySelectorAll('.cartCount2').forEach(e=>e.innerText=cart.length);renderCart();}
function renderCart(){
  let el=document.getElementById('cartItems');
  if(!el) return;
  if(cart.length===0){el.innerHTML='<div class="empty">Your cart is empty.</div>';document.getElementById('cartTotal').innerText='';return;}
  let h='',total=0;
  cart.forEach((c,i)=>{total+=Number(c.price)||0;h+='<div class="item"><div class="itemImg">'+c.img+'</div><div style="flex:1"><b>'+c.name+'</b><br><small>'+c.store+' • '+c.desc+'</small><br><b>'+fmt(c.price)+'</b></div><button type="button" class="addBtn" style="background:#aaa" onclick="removeItem('+i+')">✕</button></div>';});
  el.innerHTML=h;
  document.getElementById('cartTotal').innerText='Total: '+fmt(total);
}
function removeItem(i){cart.splice(i,1);updateCart();}
function previewProfilePhoto(e){
  const f=e.target.files[0];
  if(!f) return;
  const r=new FileReader();
  r.onload=function(ev){
    profilePhotoData=ev.target.result;
    document.getElementById('profilePreview').src=profilePhotoData;
    document.getElementById('profilePreview').style.display='block';
    document.getElementById('profilePreviewIcon').style.display='none';
    document.getElementById('profileImg').src=profilePhotoData;
    document.getElementById('profileImg').style.display='block';
    document.getElementById('profileImgIcon').style.display='none';
    localStorage.setItem('masmat_profile_photo',profilePhotoData);
    alert('Photo selected! Click Save Changes.');
  };
  r.readAsDataURL(f);
}
function saveProfile(){
  let n=document.getElementById('eName').value||'-';
  let e=document.getElementById('eEmail').value||'-';
  let p=document.getElementById('ePhone').value||'-';
  let a=document.getElementById('eAddr').value||'-';
  document.getElementById('profileName').innerText=n;
  document.getElementById('homeName').innerText=n;
  document.getElementById('profileEmail').innerText=e;
  document.getElementById('profilePhone').innerText=p;
  document.getElementById('profileAddr').innerText=a;
  if(profilePhotoData) localStorage.setItem('masmat_profile_photo',profilePhotoData);
  alert('Profile Saved!');
  show('p-user-profile');
}
window.addEventListener('load',()=>{
  const s=localStorage.getItem('masmat_profile_photo');
  if(s){
    profilePhotoData=s;
    const pi=document.getElementById('profileImg');
    if(pi){ pi.src=s; pi.style.display='block'; document.getElementById('profileImgIcon').style.display='none'; }
  }
});
function initRealMap(){ alert('Add Google Maps Key to load real map'); }
function calcRealFare(){
  let pickup=document.getElementById('pickupLoc').value;
  let drop=document.getElementById('dropLoc').value;
  if(!pickup||!drop) return alert('Enter Pickup + Drop-off');
  document.getElementById('newFare').innerText=fmt(settings.customer_delivery_fee);
  document.getElementById('newDist').innerText='- (Add Maps Key for real distance)';
  document.getElementById('newTime').innerText='-';
}
function selectVehicle(v){selectedVehicle=v;alert(v+' Selected');}
function getCartTotal(){return cart.reduce((a,c)=>a+(Number(c.price)||0),0);}
function getFinalTotal(){return Math.max(0,getCartTotal()-promoDiscount);}
async function applyPromo(){
  let code=document.getElementById('promoCodeInput').value.trim().toUpperCase();
  if(!code) return alert('Enter Promo Code');
  try{
    const r=await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+encodeURIComponent(code)+'&is_active=eq.true&select=*',{headers});
    const arr=await r.json();
    if(!arr||!arr.length) return alert('Invalid / Expired / Disabled Promo Code');
    activePromo=arr[0];
    let total=getCartTotal();
    if(Number(activePromo.min_order||0)>0 && total<Number(activePromo.min_order)) return alert('This promo needs min order '+fmt(activePromo.min_order));
    promoDiscount=activePromo.type==='percent'?Math.round(total*Number(activePromo.value)/100):Number(activePromo.value);
    let newTotal=getFinalTotal();
    document.getElementById('promoMsg').innerText='Promo Applied: -'+fmt(promoDiscount)+' | New Total: '+fmt(newTotal);
    document.getElementById('payTotal').innerText='Total to Pay: '+fmt(newTotal)+' (Discount '+fmt(promoDiscount)+')';
    document.getElementById('payBtnTotal').innerText=fmt(newTotal);
    alert('Promo Applied! You saved '+fmt(promoDiscount));
  }catch(e){ alert('Promo check failed - create promos table in Supabase'); }
}
async function submitComplaint(){
  let msg=document.getElementById('complaintText').value.trim();
  if(!msg) return alert('Type your complaint first');
  try{
    await fetch(SUPABASE_URL+'/rest/v1/complaints',{method:'POST',headers,body:JSON.stringify({customer_name:document.getElementById('homeName').innerText||'User',email:document.getElementById('profileEmail').innerText||'',message:msg,status:'open'})});
    alert('Complaint Sent to Admin! Admin will reply.');
    document.getElementById('complaintText').value='';
  }catch(e){ alert('Complaint failed - create complaints table in Supabase'); }
}
function renderPay(){
  let el=document.getElementById('paySummary');
  let total=getCartTotal();
  activePromo=null; promoDiscount=0;
  let msgEl=document.getElementById('promoMsg'); if(msgEl) msgEl.innerText='';
  let inp=document.getElementById('promoCodeInput'); if(inp) inp.value='';
  if(cart.length===0){el.innerHTML='<div class="empty">No items in cart.</div>';}
  else{
    let h='';
    cart.forEach(c=>{h+='<div class="row"><span>'+c.img+' '+c.name+'</span><b>'+fmt(c.price)+'</b></div>';});
    el.innerHTML=h;
  }
  document.getElementById('payTotal').innerText='Total to Pay: '+fmt(total);
  document.getElementById('payBtnTotal').innerText=fmt(total);
}
function selPay(el,m){payMethod=m;document.querySelectorAll('.payOpt').forEach(x=>x.classList.remove('sel'));el.classList.add('sel');document.getElementById('payMsg').innerText='Selected: '+m;}
function payNow(){
  let total=getFinalTotal();
  if(cart.length===0) return alert('Cart is empty');
  if(payMethod==='Cash on Delivery'){alert('Order placed - Pay '+fmt(total)+' cash to rider'+(promoDiscount>0?' (Promo -'+fmt(promoDiscount)+')':''));finishOrder('Cash on Delivery',total);return;}
  if(typeof PaystackPop==='undefined') return alert('Add Paystack Public Key to use Card payment');
  let h=PaystackPop.setup({key:PAYSTACK_PUBLIC_KEY,email:document.getElementById('logEmail').value||'customer@masmat.ng',amount:total*100,currency:'NGN',ref:'MASMAT-'+Date.now(),callback:function(res){alert('Payment Successful! Ref: '+res.reference);finishOrder('Paystack - '+res.reference,total);},onClose:function(){alert('Payment cancelled');}});
  h.openIframe();
}
async function finishOrder(pay,total){
  try{
    await fetch(SUPABASE_URL+'/rest/v1/orders',{method:'POST',headers,body:JSON.stringify({customer_name:document.getElementById('homeName').innerText,items:cart.map(c=>c.name).join(', '),total:total,status:'waiting',payment_method:pay+(activePromo?' | Promo:'+activePromo.code:'')+(promoDiscount>0?' | Discount:'+promoDiscount:''),address:document.getElementById('dropLoc')?document.getElementById('dropLoc').value:''})});
  }catch(e){}
  cart=[];activePromo=null;promoDiscount=0;updateCart();orderStatus='waiting';syncUserStatus();show('p-user-track');
}
function confirmDelivery(){alert('Delivery Confirmed! Rider will be assigned by Admin.');orderStatus='accepted';syncUserStatus();show('p-user-track');}
function addVendorItem(){
  let n=document.getElementById('vName').value;
  let d=document.getElementById('vDesc').value;
  let pr=document.getElementById('vPrice').value;
  let idx=document.getElementById('editIdx').value;
  if(!n||!pr) return alert('Enter Item Name and Price in Naira');
  if(!vendors.length) vendors.push({name:currentVendor? (currentVendor.name||currentVendor.business_name||'My Store'):'My Store',type:'Restaurant',rate:'-',open:true,menu:[]});
  if(idx!=='-1'){vendors[0].menu[Number(idx)]={img:'🍽️',n:n,d:d||'Fresh and tasty',p:Number(pr)};alert(n+' updated!');}
  else{vendors[0].menu.push({img:'🍽️',n:n,d:d||'Fresh and tasty',p:Number(pr)});alert(n+' added!');}
  cancelEdit();renderVendorMenu();
}
function editVendorItem(i){
  let m=vendors[0].menu[i];
  document.getElementById('vName').value=m.n;
  document.getElementById('vDesc').value=m.d;
  document.getElementById('vPrice').value=m.p;
  document.getElementById('editIdx').value=i;
  document.getElementById('vSaveBtn').innerText='Save Changes';
  document.getElementById('vCancelBtn').style.display='block';
}
function cancelEdit(){document.getElementById('vName').value='';document.getElementById('vDesc').value='';document.getElementById('vPrice').value='';document.getElementById('editIdx').value='-1';document.getElementById('vSaveBtn').innerText='+ Add Item to Menu';document.getElementById('vCancelBtn').style.display='none';}
function deleteVendorItem(i){if(!confirm('Delete '+vendors[0].menu[i].n+'?'))return;vendors[0].menu.splice(i,1);renderVendorMenu();}
function renderVendorMenu(){
  let el=document.getElementById('vendorMenuList');
  if(!el) return;
  if(!vendors.length||!vendors[0].menu.length){el.innerHTML='<div class="empty">No items yet - add your first real item above</div>';return;}
  let h='';
  vendors[0].menu.forEach((m,i)=>{h+='<div class="item"><div class="itemImg">'+m.img+'</div><div style="flex:1"><b>'+m.n+'</b><br><small>'+m.d+'</small><br><b>'+fmt(m.p)+'</b></div><div><button type="button" class="badge" onclick="editVendorItem('+i+')">Edit</button> <button type="button" class="badge" style="background:#e74c3c" onclick="deleteVendorItem('+i+')">Delete</button></div></div>';});
  el.innerHTML=h;
}
function toggleOpen(){myOpen=!myOpen;document.getElementById('myStatus').innerText=myOpen?'🟢 OPEN':'🔴 CLOSED';document.getElementById('myStatus').className=myOpen?'open':'closed';document.getElementById('toggleBtn').innerText=myOpen?'Close Store':'Open Store';}
function syncUserStatus(){
  let s=document.getElementById('liveStatus');
  let sub=document.getElementById('liveSub');
  let home=document.getElementById('homeOrderStatus');
  if(s){
    if(orderStatus==='waiting') s.innerText='⏳ Waiting for Vendor to Accept';
    if(orderStatus==='accepted') s.innerText='✅ Vendor Accepted - Preparing soon';
    if(orderStatus==='preparing') s.innerText='🍳 Preparing - Looking for Rider...';
    if(orderStatus==='lookingForRider') s.innerText='🔍 Looking for Rider...';
    if(orderStatus==='pickedUp') s.innerText='🟢 Picked Up - Rider on the way to you';
    if(orderStatus==='delivering') s.innerText='🟡 Delivering - Rider coming to you';
    if(orderStatus==='delivered') s.innerText='✅ Delivered - Enjoy!';
  }
  if(sub){
    if(orderStatus==='preparing') sub.innerText='Vendor is preparing. We are finding a rider for you.';
    if(orderStatus==='lookingForRider') sub.innerText='Your food is ready. Rider on the way to pickup.';
    if(orderStatus==='pickedUp') sub.innerText='Assigned rider picked up your order.';
    if(orderStatus==='delivering') sub.innerText='Rider is on live map to your location.';
    if(orderStatus==='delivered') sub.innerText='Your order has arrived.';
  }
  if(home&&s) home.innerText=s.innerText;
}
function vendorAccept(){orderStatus='accepted';document.getElementById('vendorOrderStatus').innerText='Accepted - Tap Preparing';document.getElementById('prepBtn').style.display='block';syncUserStatus();}
function vendorPreparing(){orderStatus='preparing';document.getElementById('vendorOrderStatus').innerText='Preparing - User sees: Looking for Rider';document.getElementById('readyBtn').style.display='block';syncUserStatus();}
function vendorReady(){orderStatus='lookingForRider';document.getElementById('vendorOrderStatus').innerText='Ready for Pickup - Rider notified';syncUserStatus();}
function riderAccept(){alert('Accepted! Go to Pickup Map.');show('p-rider-pickup');}
function riderPickedUp(){orderStatus='pickedUp';syncUserStatus();alert('Picked Up! Now go to Delivery Map.');show('p-rider-deliver');}
function confirmRiderPayment(method){
  let amt=prompt('How much did customer pay? Enter amount in Naira e.g. 5000');
  if(!amt) return;
  if(method==='Cash'||method==='Transfer'){riderWallet.cashToRemit+=Number(amt)||0;document.getElementById('riderCashToRemit').innerText=fmt(riderWallet.cashToRemit);alert(method+' of '+fmt(amt)+' confirmed. You owe MasMat this cash to remit.');}
  else{alert('Online payment confirmed - no cash to remit');}
}
function riderDelivered(){
  orderStatus='delivered';syncUserStatus();
  let earn=settings.rider_fee||800;
  riderWallet.earnings+=earn;riderWallet.trips+=1;
  document.getElementById('riderEarningsToday').innerText=fmt(riderWallet.earnings);
  document.getElementById('riderTrips').innerText=riderWallet.trips;
  document.getElementById('riderTotalEarnings').innerText=fmt(riderWallet.earnings);
  document.getElementById('riderTotalTrips').innerText=riderWallet.trips;
  alert('Delivered! Earning '+fmt(earn)+' added to wallet (Admin pays Monday).');
  show('p-rider-earnings');
}
async function requestWithdrawal(){
  let amt=vendorWallet.available;
  if(amt<settings.min_vendor_withdrawal) return alert('Minimum withdrawal is '+fmt(settings.min_vendor_withdrawal)+'. Your available is '+fmt(amt));
  if(!confirm('Request withdrawal of '+fmt(amt)+'? Admin will approve Mon/Thu.')) return;
  try{await fetch(SUPABASE_URL+'/rest/v1/withdrawals',{method:'POST',headers,body:JSON.stringify({vendor_id:currentVendor?currentVendor.vendor_id:'',amount:amt,status:'pending'})});}catch(e){}
  alert('Withdrawal Request Sent to Admin: '+fmt(amt));
  vendorWallet.available=0;
  document.getElementById('vendorAvailable').innerText=fmt(0);
}
let finFilter='delivered';
function showFin(f){
  finFilter=f;
  ['tab-del','tab-can','tab-all'].forEach(id=>document.getElementById(id).classList.remove('on'));
  if(f==='delivered') document.getElementById('tab-del').classList.add('on');
  if(f==='cancelled') document.getElementById('tab-can').classList.add('on');
  if(f==='all') document.getElementById('tab-all').classList.add('on');
  renderFinance(f);
}
function renderFinance(f){
  finFilter=f||finFilter;
  let del=vendorOrders.filter(o=>o.status==='delivered');
  let can=vendorOrders.filter(o=>o.status==='cancelled');
  let totalSales=del.reduce((a,o)=>a+(Number(o.total)||0),0);
  document.getElementById('finSales').innerText=fmt(totalSales);
  document.getElementById('finSalesCount').innerText=del.length+' delivered orders';
  document.getElementById('finDelivered').innerText=del.length;
  document.getElementById('finCancelled').innerText=can.length;
  let list=finFilter==='all'?vendorOrders:finFilter==='delivered'?del:can;
  let h='';
  list.forEach((o)=>{
    let idx=vendorOrders.indexOf(o);
    h+='<div class="row" onclick="showOrderDetail('+idx+')"><span><b>#'+o.id+' - '+o.customer+'</b><br><small>'+o.items+' • '+o.date+'</small></span><span style="text-align:right"><b>'+fmt(o.total)+'</b><br><small style="color:'+(o.status==='delivered'?'green':'red')+'">'+(o.status==='delivered'?'✅ Delivered':'❌ Cancelled')+'</small></span></div>';
  });
  document.getElementById('finList').innerHTML=h||'<div class="empty">No orders yet - real orders will appear here</div>';
  document.getElementById('finDetail').style.display='none';
}
function showOrderDetail(idx){
  let o=vendorOrders[idx];
  document.getElementById('finDetail').style.display='block';
  document.getElementById('finDetailBody').innerHTML='<div class="row"><span>Order ID</span><b>#'+o.id+'</b></div><div class="row"><span>Customer</span><b>'+o.customer+'</b></div><div class="row"><span>Items</span><b>'+o.items+'</b></div><div class="row"><span>Total</span><b>'+fmt(o.total)+'</b></div><div class="row"><span>Date</span><b>'+o.date+'</b></div><div class="row"><span>Payment</span><b>'+o.pay+'</b></div><div class="row"><span>Address</span><b>'+o.addr+'</b></div><div class="row"><span>Status</span><b style="color:'+(o.status==='delivered'?'green':'red')+'">'+o.status.toUpperCase()+'</b></div>';
}
