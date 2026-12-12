const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
let riders=[],vendors=[],customers=[],orders=[],promos=[],complaints=[],withdrawals=[],settings={vendor_commission:10,rider_fee:800,rider_per_km:150,customer_delivery_fee:500,min_vendor_withdrawal:5000};
let currentAdmin=null;
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
function tab(name){
  if(!currentAdmin && name!=='login'){alert('Login first');return;}
  ['orders','riders','vendors','customers','finance','promos','complaints','settings'].forEach(t=>{let el=document.getElementById('p-'+t);if(el)el.classList.toggle('hide',t!==name);let b=document.getElementById('tb-'+t);if(b)b.classList.toggle('on',t===name);});
}
function adminLogin(){
  let u=document.getElementById('aUser').value.trim();
  let p=document.getElementById('aPass').value;
  if(u==='admin'&&p==='admin123'){currentAdmin={name:u};document.getElementById('adminNameLabel').innerText=u;document.getElementById('p-login').classList.add('hide');tab('orders');loadAll();alert('Welcome Admin!');}
  else alert('Wrong Admin login. Default: admin / admin123');
}
function adminLogout(){currentAdmin=null;document.getElementById('p-login').classList.remove('hide');['orders','riders','vendors','customers','finance','promos','complaints','settings'].forEach(t=>document.getElementById('p-'+t).classList.add('hide'));}
async function loadAll(){
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/app_settings?select=*&limit=1',{headers});
    let d=await r.json(); if(d&&d[0]) settings={...settings,...d[0]};
    document.getElementById('setComm').value=settings.vendor_commission;
    document.getElementById('setCustFee').value=settings.customer_delivery_fee;
    document.getElementById('setRiderFee').value=settings.rider_fee;
    document.getElementById('setPerKm').value=settings.rider_per_km;
    document.getElementById('setMinW').value=settings.min_vendor_withdrawal;
  }catch(e){}
  await syncOrders(); await loadRiders(); await loadVendors(); await loadCustomers(); await loadPromos(); await loadComplaints(); await loadWithdrawals(); renderFinanceAdmin();
}
async function syncOrders(){
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/orders?select=*&order=created_at.desc',{headers});
    let d=await r.json(); if(Array.isArray(d)) orders=d.map(o=>({id:o.id,items:o.items||'-',total:Number(o.total)||0,status:o.status||'-',pay:o.payment_method||'-',customer:o.customer_name||'-',addr:o.address||'-',date:o.created_at||'-'}));
  }catch(e){}
  renderOrders(); renderFinanceAdmin();
}
function renderOrders(){
  let el=document.getElementById('ordersList');
  if(!orders.length){el.innerHTML='<div class="empty">No orders yet - Real orders from Mobile App will appear here</div>';return;}
  let h='';
  orders.forEach(o=>{h+='<div class="row"><span><b>#'+o.id+' - '+o.customer+'</b><br><small>'+o.items+' • '+o.date+'</small><br><small>'+o.pay+' • '+o.addr+'</small></span><span style="text-align:right"><b>'+fmt(o.total)+'</b><br><small>'+o.status+'</small><br><button onclick="updateOrderStatus('+o.id+',\'cancelled\')">Cancel</button></span></div>';});
  el.innerHTML=h;
}
async function updateOrderStatus(id,status){
  if(!confirm('Change order #'+id+' to '+status+'?')) return;
  try{await fetch(SUPABASE_URL+'/rest/v1/orders?id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:status})});}catch(e){}
  await syncOrders(); alert('Order updated');
}
function trackOrderAdmin(){
  let q=document.getElementById('trackInput').value.trim();
  if(!q) return alert('Enter Order ID');
  let o=orders.find(x=>String(x.id)===q||String(x.id).includes(q));
  let el=document.getElementById('trackResult');
  if(!o){el.innerHTML='Order #'+q+' not found';return;}
  el.innerHTML='<b>#'+o.id+' - '+o.customer+'</b><br>Items: '+o.items+'<br>Total: '+fmt(o.total)+'<br>Status: <b>'+o.status+'</b><br>Payment: '+o.pay;
}
function assignRiderToOrder(){alert('Pick a rider from Riders tab and tell him the Order ID. Rider will Accept in his app.');tab('riders');}
function showMapDetails(){alert('Paste Google Maps Key in Settings to load live map.');}
async function loadRiders(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/riders?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))riders=d;}catch(e){}
  renderRiders();
}
function renderRiders(){
  let el=document.getElementById('ridersList');
  if(!riders.length){el.innerHTML='<div class="empty">No riders yet - Add your first real rider above</div>';return;}
  let h='';
  riders.forEach(r=>{h+='<div class="row"><span><b>'+r.name+' - '+r.staff_id+'</b><br><small>'+(r.phone||'')+' • '+(r.vehicle||'')+' • '+(r.plate||'')+' • '+(r.status||'active')+'</small></span><span><button onclick="toggleRider(\''+r.staff_id+'\','+(r.is_active===false)+')">'+(r.is_active===false?'Enable':'Suspend')+'</button> <button onclick="deleteRider(\''+r.staff_id+'\')">Delete</button></span></div>';});
  el.innerHTML=h;
  let eh=document.getElementById('riderEarningsList');
  if(eh) eh.innerHTML=riders.length?riders.map(r=>'<div class="row"><span>'+r.name+' ('+r.staff_id+')</span><b>'+fmt(r.total_earnings||0)+'</b></div>').join(''):'<div class="empty">No earnings yet</div>';
}
async function addRider(){
  let name=document.getElementById('rName').value.trim();
  let phone=document.getElementById('rPhone').value.trim();
  let pass=document.getElementById('rPass').value;
  let vehicle=document.getElementById('rVehicle').value.trim();
  let plate=document.getElementById('rPlate').value.trim();
  let license=document.getElementById('rLicense').value.trim();
  let photo=document.getElementById('rPhotoURL').value.trim();
  if(!name||!pass) return alert('Enter Name + Password');
  let staffId='R-'+Math.floor(1000+Math.random()*9000);
  try{
    let res=await fetch(SUPABASE_URL+'/rest/v1/riders',{method:'POST',headers,body:JSON.stringify({staff_id:staffId,name:name,phone:phone,password:pass,vehicle:vehicle,plate:plate,license:license,photo_url:photo,status:'active',is_active:true})});
    if(!res.ok) throw new Error('Supabase error - check riders table');
    alert('Rider Created!\\nStaff ID: '+staffId+'\\nGive this ID + Password to rider. Rider logs in on Mobile App.');
    ['rName','rPhone','rPass','rVehicle','rPlate','rLicense','rPhotoURL'].forEach(id=>document.getElementById(id).value='');
    await loadRiders();
  }catch(e){alert('Failed - create riders table in Supabase');}
}
async function toggleRider(staffId,enable){
  try{await fetch(SUPABASE_URL+'/rest/v1/riders?staff_id=eq.'+staffId,{method:'PATCH',headers,body:JSON.stringify({is_active:enable,status:enable?'active':'suspended'})});}catch(e){}
  await loadRiders();
}
async function deleteRider(staffId){if(!confirm('Delete rider '+staffId+'?'))return;try{await fetch(SUPABASE_URL+'/rest/v1/riders?staff_id=eq.'+staffId,{method:'DELETE',headers});}catch(e){}await loadRiders();}
async function loadVendors(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/vendors?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))vendors=d;}catch(e){}
  renderVendors();
}
function renderVendors(){
  let el=document.getElementById('vendorsList');
  if(!vendors.length){el.innerHTML='<div class="empty">No vendors yet - Add your first real vendor above</div>';return;}
  let h='';
  vendors.forEach(v=>{h+='<div class="row"><span><b>'+(v.name||v.business_name)+' - '+v.vendor_id+'</b><br><small>'+(v.type||'')+' • '+(v.phone||'')+' • '+(v.status||'active')+'</small></span><span><button onclick="toggleVendor(\''+v.vendor_id+'\','+(v.is_active===false)+')">'+(v.is_active===false?'Enable':'Suspend')+'</button> <button onclick="deleteVendor(\''+v.vendor_id+'\')">Delete</button></span></div>';});
  el.innerHTML=h;
}
async function addVendor(){
  let name=document.getElementById('vNameA').value.trim();
  let type=document.getElementById('vTypeA').value.trim();
  let phone=document.getElementById('vPhoneA').value.trim();
  let pass=document.getElementById('vPassA').value;
  if(!name||!pass) return alert('Enter Name + Password');
  let vid='V-'+Math.floor(1000+Math.random()*9000);
  try{
    let res=await fetch(SUPABASE_URL+'/rest/v1/vendors',{method:'POST',headers,body:JSON.stringify({vendor_id:vid,name:name,business_name:name,type:type||'Restaurant',phone:phone,password:pass,status:'active',is_active:true,is_open:true})});
    if(!res.ok) throw new Error('Supabase error');
    alert('Vendor Created!\\nVendor ID: '+vid+'\\nGive this ID + Password to vendor.');
    ['vNameA','vTypeA','vPhoneA','vPassA'].forEach(id=>document.getElementById(id).value='');
    await loadVendors();
  }catch(e){alert('Failed - create vendors table in Supabase');}
}
async function toggleVendor(vid,enable){try{await fetch(SUPABASE_URL+'/rest/v1/vendors?vendor_id=eq.'+vid,{method:'PATCH',headers,body:JSON.stringify({is_active:enable,status:enable?'active':'suspended'})});}catch(e){}await loadVendors();}
async function deleteVendor(vid){if(!confirm('Delete vendor '+vid+'?'))return;try{await fetch(SUPABASE_URL+'/rest/v1/vendors?vendor_id=eq.'+vid,{method:'DELETE',headers});}catch(e){}await loadVendors();}
async function loadCustomers(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/customers?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))customers=d;}catch(e){}
  renderCustomers();
}
function renderCustomers(){
  let el=document.getElementById('customersList');
  if(!customers.length){el.innerHTML='<div class="empty">No customers yet - Real registered customers will appear here</div>';return;}
  let h='';
  customers.forEach(c=>{h+='<div class="row"><span><b>'+c.name+'</b><br><small>'+(c.email||'')+' • '+(c.phone||'')+'</small></span><span><small>'+(c.status||'active')+'</small> <button onclick="toggleCustomer(\''+c.email+'\','+(c.is_active===false)+')">'+(c.is_active===false?'Enable':'Suspend')+'</button></span></div>';});
  el.innerHTML=h;
}
async function addCustomer(){
  let name=document.getElementById('cNameA').value.trim();
  let phone=document.getElementById('cPhoneA').value.trim();
  let email=document.getElementById('cEmailA').value.trim();
  if(!name||!email) return alert('Enter Name + Email');
  try{await fetch(SUPABASE_URL+'/rest/v1/customers',{method:'POST',headers,body:JSON.stringify({name:name,phone:phone,email:email,status:'active',is_active:true})});alert('Customer Added');await loadCustomers();}catch(e){alert('Failed - create customers table');}
}
async function toggleCustomer(email,enable){try{await fetch(SUPABASE_URL+'/rest/v1/customers?email=eq.'+encodeURIComponent(email),{method:'PATCH',headers,body:JSON.stringify({is_active:enable,status:enable?'active':'suspended'})});}catch(e){}await loadCustomers();}
async function loadPromos(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/promos?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))promos=d;}catch(e){}
  renderPromos();
}
function renderPromos(){
  let el=document.getElementById('promoList');
  if(!promos.length){el.innerHTML='<div class="empty">No promos yet - Create your first real promo above</div>';return;}
  let h='';
  promos.forEach(p=>{h+='<div class="row"><span><b>'+p.code+'</b><br><small>'+p.type+' - '+p.value+(p.type==='percent'?'%':'₦')+' • Min '+fmt(p.min_order||0)+'</small></span><span><small>'+(p.is_active?'🟢 Active':'🔴 Disabled')+'</small> <button onclick="togglePromo(\''+p.code+'\','+(!p.is_active)+')">'+(p.is_active?'Disable':'Enable')+'</button> <button onclick="deletePromo(\''+p.code+'\')">Delete</button></span></div>';});
  el.innerHTML=h;
}
async function addPromo(){
  let code=document.getElementById('prCode').value.trim().toUpperCase();
  let value=document.getElementById('prValue').value;
  let min=document.getElementById('prMin').value||0;
  let type=document.getElementById('prType').value;
  let active=document.getElementById('prActive').checked;
  if(!code||!value) return alert('Enter Code + Value');
  try{let res=await fetch(SUPABASE_URL+'/rest/v1/promos',{method:'POST',headers,body:JSON.stringify({code:code,value:Number(value),type:type,min_order:Number(min),is_active:active})});if(!res.ok)throw new Error('fail');alert('Promo Created: '+code);await loadPromos();}catch(e){alert('Failed - create promos table in Supabase');}
}
async function togglePromo(code,enable){try{await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+code,{method:'PATCH',headers,body:JSON.stringify({is_active:enable})});}catch(e){}await loadPromos();}
async function deletePromo(code){if(!confirm('Delete promo '+code+'?'))return;try{await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+code,{method:'DELETE',headers});}catch(e){}await loadPromos();}
async function loadComplaints(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/complaints?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))complaints=d;}catch(e){}
  renderComplaints();
}
function renderComplaints(){
  let q=(document.getElementById('complaintSearch')?document.getElementById('complaintSearch').value:'').toLowerCase();
  let el=document.getElementById('complaintsList');
  let list=complaints.filter(c=>(c.message||'').toLowerCase().includes(q)||(c.customer_name||'').toLowerCase().includes(q));
  if(!list.length){el.innerHTML='<div class="empty">No complaints yet</div>';return;}
  let h='';
  list.forEach(c=>{h+='<div class="card"><b>'+c.customer_name+' - '+c.status+'</b><br><small>'+(c.created_at||'')+'</small><br>'+c.message+'<br><br><button onclick="resolveComplaint('+c.id+')">✅ Mark Resolved</button></div>';});
  el.innerHTML=h;
}
async function resolveComplaint(id){try{await fetch(SUPABASE_URL+'/rest/v1/complaints?id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'resolved'})});}catch(e){}await loadComplaints();alert('Complaint resolved');}
async function loadWithdrawals(){
  try{let r=await fetch(SUPABASE_URL+'/rest/v1/withdrawals?select=*&order=created_at.desc',{headers});let d=await r.json();if(Array.isArray(d))withdrawals=d;}catch(e){}
  renderWithdrawals();
}
function renderWithdrawals(){
  let el=document.getElementById('withdrawalList');
  if(!withdrawals.length){el.innerHTML='<div class="empty">No withdrawal requests yet</div>';return;}
  let h='';
  withdrawals.forEach(w=>{h+='<div class="row"><span><b>'+w.vendor_id+'</b><br><small>'+(w.created_at||'')+'</small></span><span><b>'+fmt(w.amount)+'</b> - '+w.status+' '+(w.status==='pending'?'<button onclick="approveWithdrawal('+w.id+')">Approve</button> <button onclick="rejectWithdrawal('+w.id+')">Reject</button>':'')+'</span></div>';});
  el.innerHTML=h;
}
async function approveWithdrawal(id){try{await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'approved'})});}catch(e){}await loadWithdrawals();alert('Withdrawal Approved - Pay vendor manually');}
async function rejectWithdrawal(id){try{await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'rejected'})});}catch(e){}await loadWithdrawals();}
function renderFinanceAdmin(){
  let del=orders.filter(o=>o.status==='delivered');
  let total=orders.reduce((a,o)=>a+(Number(o.total)||0),0);
  let comm=del.reduce((a,o)=>a+((Number(o.total)||0)*settings.vendor_commission/100),0);
  let riderPay=del.length*settings.rider_fee;
  document.getElementById('finTotal').innerText=fmt(total);
  document.getElementById('finCount').innerText=orders.length+' orders';
  document.getElementById('finComm').innerText=fmt(comm);
  document.getElementById('finRiderPay').innerText=fmt(riderPay);
  let vendorAvail=del.reduce((a,o)=>a+((Number(o.total)||0)*(100-settings.vendor_commission)/100),0);
  document.getElementById('finVendorAvail').innerText=fmt(vendorAvail);
  document.getElementById('finVendorPending').innerText=fmt(orders.filter(o=>o.status!=='delivered'&&o.status!=='cancelled').reduce((a,o)=>a+(Number(o.total)||0),0));
  let tx=document.getElementById('txList');
  if(tx) tx.innerHTML=orders.length?orders.map(o=>'<div class="row"><span>#'+o.id+' - '+o.customer+'<br><small>'+o.items+'</small></span><b>'+fmt(o.total)+' • '+o.status+'</b></div>').join(''):'<div class="empty">No transactions yet</div>';
}
async function saveSettings(){
  let newSettings={vendor_commission:Number(document.getElementById('setComm').value)||10,customer_delivery_fee:Number(document.getElementById('setCustFee').value)||500,rider_fee:Number(document.getElementById('setRiderFee').value)||800,rider_per_km:Number(document.getElementById('setPerKm').value)||150,min_vendor_withdrawal:Number(document.getElementById('setMinW').value)||5000};
  try{
    let check=await fetch(SUPABASE_URL+'/rest/v1/app_settings?select=id&limit=1',{headers});
    let arr=await check.json();
    if(arr&&arr.length>0){await fetch(SUPABASE_URL+'/rest/v1/app_settings?id=eq.'+arr[0].id,{method:'PATCH',headers,body:JSON.stringify(newSettings)});}
    else{await fetch(SUPABASE_URL+'/rest/v1/app_settings',{method:'POST',headers,body:JSON.stringify(newSettings)});}
    settings=newSettings;document.getElementById('settingsMsg').innerText='Saved! Mobile App will use these fees instantly.';
  }catch(e){alert('Failed - create app_settings table');}
}
function saveKeys(){
  localStorage.setItem('masmat_paystack',document.getElementById('setPaystack').value);
  localStorage.setItem('masmat_maps',document.getElementById('setMaps').value);
  alert('Keys saved in browser. Also paste Paystack key in mobile/script.js');
}
