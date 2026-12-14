const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
let hist=[],accType='users',addType='rider',compFilter='open',currentDetail=null,currentDetailType='',currentComplaint=null;
let allUsers=[],allRiders=[],allVendors=[],allOrders=[],allPromos=[],allComplaints=[],allWithdrawals=[];
let ALL=['p-login','p-dash','p-accounts','p-detail','p-add','p-verify','p-orders','p-dispute','p-finance','p-fare','p-profile','p-promos','p-complaints','p-livemap'];
let _adminMap=null;
function adminLogin(){
  let u=document.getElementById('adminUser').value.trim();
  let p=document.getElementById('adminPass').value;
  if(!u||!p) return alert('Enter Username and Password');
  if(u!=='Admin' || p!=='Masmat'){ return alert('⛔ Access Denied. Incorrect Username or Password.'); }
  document.getElementById('nav').style.display='flex';
  hist=[]; show('p-dash'); loadDashboard();
}
async function forgotAdminPass(){
  let email=prompt('Enter Admin email for reset:');
  if(!email) return;
  if(email.toLowerCase()!=='iammasmat@gmail.com' && email.toLowerCase()!=='masmatlogistics@gmail.com'){
    return alert('This email is not the Admin email. Contact Super Admin.');
  }
  try{
    let r=await fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers,body:JSON.stringify({email:email})});
    if(r.ok) alert('Reset link sent to '+email);
    else alert('Could not send reset link. Contact Super Admin.');
  }catch(e){ alert('Could not send reset. Contact Super Admin.'); }
}
function logout(){document.getElementById('nav').style.display='none';hist=[];ALL.forEach(x=>document.getElementById(x).classList.add('hide'));document.getElementById('p-login').classList.remove('hide');}
function show(id){
  let vis=ALL.find(x=>!document.getElementById(x).classList.contains('hide'));
  if(vis&&vis!=='p-login'&&vis!=='p-dash') hist.push(vis);
  ALL.forEach(x=>document.getElementById(x).classList.add('hide'));
  document.getElementById(id).classList.remove('hide');
  window.scrollTo(0,0);
  if(id==='p-accounts') loadAccounts();
  if(id==='p-orders') loadOrders();
  if(id==='p-finance') loadFinance();
  if(id==='p-verify') loadVerify();
  if(id==='p-dash') loadDashboard();
  if(id==='p-promos') loadPromos();
  if(id==='p-complaints') loadComplaints();
  if(id==='p-fare') loadFare();
  if(id==='p-livemap') setTimeout(loadLiveMap,300);
}
function goBack(){
  if(hist.length>0){let prev=hist.pop();ALL.forEach(x=>document.getElementById(x).classList.add('hide'));document.getElementById(prev).classList.remove('hide');}
  else{ALL.forEach(x=>document.getElementById(x).classList.add('hide'));document.getElementById('p-dash').classList.remove('hide');}
}
async function fetchTable(t){
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?select=*&order=created_at.desc',{headers});
    if(r.ok){let d=await r.json();return Array.isArray(d)?d:[];}
    let r2=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?select=*',{headers});
    if(r2.ok){let d2=await r2.json();return Array.isArray(d2)?d2:[];}
    let txt=await r.text().catch(()=> '');
    console.log('fetchTable failed '+t, txt);
    return [];
  }catch(e){console.log('fetchTable error '+t, e);return [];}
}
async function loadDashboard(){
  allRiders=await fetchTable('mm_riders');
  allVendors=await fetchTable('mm_vendors');
  allOrders=await fetchTable('mm_orders');
  allUsers=await fetchTable('mm_customers');
  allComplaints=await fetchTable('complaints');
  allWithdrawals=await fetchTable('withdrawals');
  document.getElementById('statRiders').innerText=allRiders.length;
  document.getElementById('statVendors').innerText=allVendors.length;
  document.getElementById('statUsers').innerText=allUsers.length;
  document.getElementById('statOrders').innerText=allOrders.length;
  let rev=allOrders.reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);
  document.getElementById('statRevenue').innerText=fmt(rev);
  document.getElementById('statWithdraw').innerText=allWithdrawals.filter(w=>w.status==='pending').length;
  let openComp=allComplaints.filter(c=>c.status!=='resolved').length;
  document.getElementById('statComplaints').innerText=openComp;
  let badge=document.getElementById('complaintBadge'); if(badge) badge.innerText=openComp+' New';
}
async function loadLiveMap(){
  if(!allRiders.length) allRiders=await fetchTable('mm_riders');
  let el=document.getElementById('adminMap'); if(!el) return;
  if(!_adminMap){
    _adminMap=L.map('adminMap').setView([9.8965,8.8583],12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(_adminMap);
  } else { _adminMap.invalidateSize(); }
  _adminMap.eachLayer(l=>{ if(l instanceof L.Marker) _adminMap.removeLayer(l); });
  let online=allRiders.filter(r=>r.is_active!==false && r.status!=='suspended' && (r.order_status||r.status)!=='suspended');
  document.getElementById('onlineRiderCount').innerText=online.length;
  let h='';
  if(!online.length){ h='<div class="empty">No riders online yet. Riders turn Online in Mobile App.</div>'; }
  online.forEach((r,i)=>{
    let lat=9.8965 + (i*0.015) - 0.03;
    let lng=8.8583 + (i*0.015) - 0.03;
    L.marker([lat,lng]).addTo(_adminMap).bindPopup('<b>'+(r.full_name||r.name||'Rider')+'</b><br>ID: '+(r.staff_id||r.id)+'<br>🟢 Online<br>'+(r.vehicle||'Motorcycle')+'<br>'+(r.phone||''));
    h+='<div class="row"><span><b>🟢 '+(r.full_name||r.name||'Rider')+'</b><br><small>'+(r.staff_id||r.id)+' • '+(r.vehicle||'Motorcycle')+' • '+(r.phone||'')+'</small></span><span>Online</span></div>';
  });
  document.getElementById('onlineRiderList').innerHTML=h;
}
function setAcc(t){accType=t;['users','riders','vendors'].forEach(x=>document.getElementById('tab-'+x).classList.toggle('on',x===t));renderAcc('');}
async function loadAccounts(){
  document.getElementById('accList').innerHTML='Loading...';
  allUsers=await fetchTable('mm_customers');
  allRiders=await fetchTable('mm_riders');
  allVendors=await fetchTable('mm_vendors');
  console.log('Loaded accounts:', allUsers.length, allRiders.length, allVendors.length, allUsers);
  renderAcc('');
}
function renderAcc(q){
  let el=document.getElementById('accList'); if(!el) return;
  let list=accType==='users'?allUsers:accType==='riders'?allRiders:allVendors;
  let h='';
  list.forEach((item,i)=>{
    let name=accType==='vendors'?(item.store_name||item.business_name||item.owner_name||item.name||'Vendor'):accType==='riders'?(item.full_name||item.name||'Rider'):(item.full_name||item.name||item.email||'User');
    let email=item.email||item.phone||'';
    let idVal=item.staff_id||item.vendor_id||item.id||'-';
    let status=item.order_status||item.status||'active';
    let isActive=item.is_active!==false;
    if(q && !String(name).toLowerCase().includes(q.toLowerCase()) && !String(email).toLowerCase().includes(q.toLowerCase()) && !String(idVal).toLowerCase().includes(q.toLowerCase())) return;
    let color=status==='suspended'?'#e74c3c':!isActive?'#aaa':'green';
    let label=status==='suspended'?'⛔ Suspended':!isActive?'🚫 Disabled':'● Active';
    h+='<div class="row" onclick="openDetail(\''+accType+'\','+i+')"><span><b>'+name+'</b><br><small>'+email+' • ID: '+idVal+'</small></span><span style="color:'+color+';font-weight:800">'+label+'</span></div>';
  });
  el.innerHTML=h||'No '+accType+' yet. Users who Register in Mobile App will appear here under USERS. (Loaded: '+list.length+' '+accType+')';
}
function doSearch(){renderAcc(document.getElementById('searchBox').value);}
function openDetail(type,i){
  let item=type==='users'?allUsers[i]:type==='riders'?allRiders[i]:allVendors[i];
  currentDetail=item; currentDetailType=type;
  let name=type==='vendors'?(item.store_name||item.business_name||item.owner_name||item.name):type==='riders'?(item.full_name||item.name):(item.full_name||item.name||item.email);
  document.getElementById('detailTitle').innerText=type==='users'?'MANAGE USER ACCOUNT':type==='riders'?'MANAGE RIDER ACCOUNT':'MANAGE VENDOR ACCOUNT';
  document.getElementById('detailName').innerText=name||'-';
  document.getElementById('detailEmail').innerText=item.email||item.phone||'-';
  document.getElementById('detailID').innerText='ID: '+(item.staff_id||item.vendor_id||item.id||'-');
  let st=item.order_status||item.status||'active';
  document.getElementById('detailStatus').innerText='Status: '+st+(item.is_active===false?' • Disabled':'');
  document.getElementById('detailStatus2').innerText=st+(item.is_active===false?' • Disabled':' • Enabled');
  document.getElementById('detailCanLogin').innerText=(st==='suspended'||item.is_active===false)?'NO - Blocked':'YES';
  document.getElementById('detailHistory').innerHTML='<div class="row"><span>Created</span><b>'+(item.created_at||'-')+'</b></div><div class="row"><span>Status</span><b>'+st+'</b></div><div class="row"><span>Email</span><b>'+(item.email||'-')+'</b></div>';
  document.getElementById('issuePromoCode').value=''; document.getElementById('issuePromoValue').value=''; document.getElementById('issuePromoResult').innerText='';
  show('p-detail');
}
async function updateCurrent(patch){
  if(!currentDetail) return false;
  let table=currentDetailType==='users'?'mm_customers':currentDetailType==='riders'?'mm_riders':'mm_vendors';
  let key=currentDetailType==='riders'?'staff_id':currentDetailType==='vendors'?'vendor_id':'id';
  let val=currentDetailType==='riders'?currentDetail.staff_id:currentDetailType==='vendors'?currentDetail.vendor_id:currentDetail.id;
  let url=SUPABASE_URL+'/rest/v1/'+table+'?'+key+'=eq.'+encodeURIComponent(val);
  const r=await fetch(url,{method:'PATCH',headers,body:JSON.stringify(patch)});
  return r.ok;
}
async function suspendAccount(){
  if(!currentDetail) return;
  if(!confirm('Suspend '+(currentDetail.full_name||currentDetail.name||currentDetail.business_name)+'? They will NOT be able to login.')) return;
  let ok=await updateCurrent({status:'suspended'});
  if(ok){alert('⛔ Account Suspended in Supabase');currentDetail.status='suspended';await loadDashboard();await loadAccounts();}
  else alert('Suspend failed - check Supabase table has status column');
}
async function unsuspendAccount(){
  if(!currentDetail) return;
  let ok=await updateCurrent({status:'active',is_active:true});
  if(ok){alert('✅ Account Unsuspended');currentDetail.status='active';await loadDashboard();await loadAccounts();}
  else alert('Failed');
}
async function resetPassword(){
  if(!currentDetail) return;
  let np=prompt('Enter NEW password for '+(currentDetail.full_name||currentDetail.name||currentDetail.business_name||'user')+' (min 6 chars):');
  if(!np||np.length<6) return alert('Password must be 6+ chars');
  if(currentDetailType==='users'){
    try{await fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers,body:JSON.stringify({email:currentDetail.email})});alert('Reset link sent to '+currentDetail.email);}catch(e){alert('Send reset from Supabase Dashboard > Auth');}
    return;
  }
  let ok=await updateCurrent({password:np});
  if(ok) alert('🔑 Password Reset! New Password: '+np+'\nGive this to the member.');
  else alert('Reset failed - check password column');
}
async function toggleDisable(){
  if(!currentDetail) return;
  let newVal=currentDetail.is_active===false?true:false;
  if(!confirm((newVal?'ENABLE':'DISABLE')+' this account?')) return;
  let patch={is_active:newVal};
  if(currentDetailType==='vendors') patch.is_open=newVal;
  let ok=await updateCurrent(patch);
  if(ok){alert(newVal?'✅ Account Enabled':'🚫 Account Disabled');currentDetail.is_active=newVal;await loadDashboard();await loadAccounts();}
  else alert('Disable failed');
}
async function issuePromoToUser(){
  if(!currentDetail) return alert('Select a user first');
  let code=document.getElementById('issuePromoCode').value.trim().toUpperCase();
  let val=Number(document.getElementById('issuePromoValue').value);
  let type=document.getElementById('issuePromoType').value;
  if(!code||!val) return alert('Enter Promo Code + Value');
  let res=await fetch(SUPABASE_URL+'/rest/v1/promos',{method:'POST',headers,body:JSON.stringify({code:code,description:'Personal promo for '+(currentDetail.full_name||currentDetail.name||currentDetail.email),value:val,type:type,min_order:0,is_active:true,status:'active'})});
  if(res.ok){ document.getElementById('issuePromoResult').innerText='✅ Promo '+code+' issued to '+(currentDetail.full_name||currentDetail.name||currentDetail.email)+'! Tell them to use it at Checkout.'; alert('Promo '+code+' issued to user!'); }
  else alert('Issue failed - create promos table in Supabase');
}
function setAddType(t){addType=t;document.getElementById('add-rider-btn').classList.toggle('on',t==='rider');document.getElementById('add-vendor-btn').classList.toggle('on',t==='vendor');document.getElementById('addName').placeholder=t==='rider'?'👤 Rider Full Name':'🏪 Business Name';document.getElementById('addID').value=''; document.getElementById('addPass').value='';}
function generateID(){let prefix=addType==='rider'?'R-':'V-';document.getElementById('addID').value=prefix+Math.floor(1000+Math.random()*9000);}
function generatePass(){let chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';let pass='MasMat'; for(let i=0;i<4;i++) pass+=chars[Math.floor(Math.random()*chars.length)];document.getElementById('addPass').value=pass;}
async function addMember(){
  let name=document.getElementById('addName').value.trim();let email=document.getElementById('addEmail').value.trim();let phone=document.getElementById('addPhone').value.trim();let photo=document.getElementById('addPhoto').value.trim();let vehicle=document.getElementById('addVehicle').value.trim();let newId=document.getElementById('addID').value.trim();let pass=document.getElementById('addPass').value;
  if(!name) return alert('Enter Name');if(!phone) return alert('Enter Phone');if(!newId) return alert('Tap GENERATE ID first');if(!pass) return alert('Tap GENERATE PASSWORD first');
  let table=addType==='rider'?'mm_riders':'mm_vendors';
  let body=addType==='rider'?{staff_id:newId,name:name,full_name:name,email:email,phone:phone,photo:photo,vehicle:vehicle||'Motorcycle',status:'active',is_active:true,password:pass}:{vendor_id:newId,business_name:name,store_name:name,owner_name:name,name:name,email:email,phone:phone,photo:photo,status:'active',is_active:true,is_open:true,password:pass};
  let res=await fetch(SUPABASE_URL+'/rest/v1/'+table,{method:'POST',headers:{...headers,'Prefer':'return=representation'},body:JSON.stringify(body)});
  if(res.ok){document.getElementById('addResult').innerText='✅ Created! '+name+' - ID: '+newId+' - Password: '+pass;alert('Created!\nID: '+newId+'\nPassword: '+pass+'\nGive BOTH to the member');await loadDashboard();await loadAccounts();}
  else alert('Error: '+await res.text());
}
async function loadPromos(){allPromos=await fetchTable('promos');let el=document.getElementById('promoList'); if(!el) return;let h='';allPromos.forEach((p,i)=>{let disc=p.type==='percent'?p.value+'% OFF':fmt(p.value)+' OFF';h+='<div class="row"><span><b>'+p.code+'</b><br><small>'+(p.description||'')+' • Min '+fmt(p.min_order||0)+' • Exp '+ (p.expiry||'-')+'</small></span><span><b>'+disc+'</b><br><button class="badge" style="background:'+(p.is_active?'#27ae60':'#aaa')+'" onclick="togglePromo('+i+')">'+(p.is_active?'ON':'OFF')+'</button> <button class="badge" style="background:#e74c3c" onclick="deletePromo('+i+')">Delete</button></span></div>';});el.innerHTML=h||'<div class="empty">No promos yet. Create one above.</div>';}
async function createPromo(){let code=document.getElementById('promoCode').value.trim().toUpperCase();let desc=document.getElementById('promoDesc').value.trim();let val=Number(document.getElementById('promoValue').value);let type=document.getElementById('promoType').value;let min=Number(document.getElementById('promoMin').value||0);let exp=document.getElementById('promoExpiry').value;if(!code||!val) return alert('Enter Promo Code + Discount Value');let res=await fetch(SUPABASE_URL+'/rest/v1/promos',{method:'POST',headers,body:JSON.stringify({code:code,description:desc,value:val,type:type,min_order:min,expiry:exp||null,is_active:true,status:'active'})});if(res.ok){document.getElementById('promoResult').innerText='✅ Promo '+code+' Created! Users can now use it at Checkout.';loadPromos();}else alert('Promo failed - create promos table in Supabase');}
async function togglePromo(i){let p=allPromos[i];let r=await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+encodeURIComponent(p.code),{method:'PATCH',headers,body:JSON.stringify({is_active:!p.is_active})});if(r.ok) loadPromos();}
async function deletePromo(i){let p=allPromos[i];if(!confirm('Delete '+p.code+'?')) return;await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+encodeURIComponent(p.code),{method:'DELETE',headers});loadPromos();}
function setCompFilter(f){compFilter=f;['open','res','all'].forEach(x=>document.getElementById('comp-'+x+'-btn').classList.remove('on'));if(f==='open') document.getElementById('comp-open-btn').classList.add('on');if(f==='resolved') document.getElementById('comp-res-btn').classList.add('on');if(f==='all') document.getElementById('comp-all-btn').classList.add('on');renderComplaints();}
async function loadComplaints(){allComplaints=await fetchTable('complaints');renderComplaints();}
function renderComplaints(){let el=document.getElementById('complaintList'); if(!el) return;let list=compFilter==='all'?allComplaints:compFilter==='resolved'?allComplaints.filter(c=>c.status==='resolved'):allComplaints.filter(c=>c.status!=='resolved');let h='';list.forEach((c,i)=>{let idx=allComplaints.indexOf(c);h+='<div class="row" onclick="openComplaint('+idx+')"><span><b>#'+c.id+' - '+(c.customer_name||c.name||'User')+'</b><br><small>'+(c.message||c.subject||'').slice(0,60)+' • Order '+(c.order_id||'-')+' • '+(c.created_at||'')+'</small></span><span style="color:'+(c.status==='resolved'?'green':'#e74c3c')+'"><b>'+(c.status||'open').toUpperCase()+'</b><br>› View</span></div>';});el.innerHTML=h||'<div class="empty">No complaints. Users send from Mobile App > Support > Report Issue.</div>';}
function openComplaint(idx){currentComplaint=allComplaints[idx];document.getElementById('compDetail').style.display='block';document.getElementById('compDetailBody').innerHTML='<div class="row"><span>From</span><b>'+(currentComplaint.customer_name||currentComplaint.name||'-')+'</b></div><div class="row"><span>Email</span><b>'+(currentComplaint.email||'-')+'</b></div><div class="row"><span>Order</span><b>#'+(currentComplaint.order_id||'-')+'</b></div><div class="row"><span>Message</span><b>'+(currentComplaint.message||currentComplaint.subject||'-')+'</b></div><div class="row"><span>Status</span><b>'+(currentComplaint.status||'open')+'</b></div><div class="row"><span>Admin Reply</span><b>'+(currentComplaint.admin_reply||'No reply yet')+'</b></div>';}
async function replyComplaint(){if(!currentComplaint) return;let txt=document.getElementById('compReply').value.trim();if(!txt) return alert('Type reply');let r=await fetch(SUPABASE_URL+'/rest/v1/complaints?id=eq.'+currentComplaint.id,{method:'PATCH',headers,body:JSON.stringify({admin_reply:txt,status:'replied'})});if(r.ok){alert('Reply sent');loadComplaints();}}
async function resolveComplaint(){if(!currentComplaint) return;let r=await fetch(SUPABASE_URL+'/rest/v1/complaints?id=eq.'+currentComplaint.id,{method:'PATCH',headers,body:JSON.stringify({status:'resolved'})});if(r.ok){alert('✅ Complaint Resolved');loadComplaints();}}
async function loadOrders(){let el=document.getElementById('orderList'); if(!el) return;allOrders=await fetchTable('mm_orders');document.getElementById('activeOrders').innerText=allOrders.filter(o=>(o.order_status||o.status)!=='delivered'&&(o.order_status||o.status)!=='cancelled').length;document.getElementById('transitOrders').innerText=allOrders.filter(o=>['delivering','pickedUp','picked_up','in_transit'].includes(o.order_status||o.status)).length;let h='';allOrders.forEach(o=>{h+='<div class="row"><span><b>Order #'+(o.order_number||o.id)+' • '+(o.customer_name||'-')+'</b><br><small>'+(o.items||'-')+' • '+(o.payment_method||o.payment_status||'-')+' • '+(o.order_status||o.status||'-')+'</small></span><b>'+fmt(o.total_amount||o.total||0)+'</b></div>';});el.innerHTML=h||'No orders yet';}
async function loadVerify(){let el=document.getElementById('verifyList'); if(!el) return;await loadDashboard();let h='';allRiders.forEach(r=>{if((r.order_status||r.status)!=='active') h+='<div class="row"><span><b>'+(r.full_name||r.name)+'</b><br><small>'+(r.staff_id||r.id)+' • '+r.phone+'</small></span><button class="badge" onclick="approveRider(\''+r.staff_id+'\')">APPROVE</button></div>';});allVendors.forEach(v=>{if((v.order_status||v.status)!=='active') h+='<div class="row"><span><b>'+(v.store_name||v.business_name||v.name)+'</b><br><small>'+(v.vendor_id||v.id)+' • '+v.phone+'</small></span><button class="badge" onclick="approveVendor(\''+v.vendor_id+'\')">APPROVE</button></div>';});el.innerHTML=h||'<div class="empty">All riders & vendors approved ✅</div>';}
async function approveRider(id){await fetch(SUPABASE_URL+'/rest/v1/mm_riders?staff_id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'active',is_active:true})});alert('Rider Approved');loadVerify();}
async function approveVendor(id){await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?vendor_id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'active',is_active:true,is_open:true})});alert('Vendor Approved');loadVerify();}
async function loadFinance(){await loadDashboard();let rev=allOrders.reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let paystackTotal=allOrders.filter(o=>String(o.payment_method||o.payment_status||'').includes('Paystack')).reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let cashTotal=allOrders.filter(o=>String(o.payment_method||'').includes('Cash')).reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let comm=Math.round(rev*0.10);document.getElementById('finRev').innerText=fmt(rev);document.getElementById('finComm').innerText=fmt(comm);document.getElementById('finPaystack').innerText=fmt(paystackTotal);document.getElementById('finCash').innerText=fmt(cashTotal);document.getElementById('finPay').innerText=fmt(allWithdrawals.filter(w=>w.status==='pending').reduce((a,w)=>a+(Number(w.amount)||0),0));let el=document.getElementById('payList'); if(el){let h=''; allOrders.slice(0,10).forEach(o=>{h+='<div class="row"><span>Order #'+(o.order_number||o.id)+' • '+(o.payment_method||o.payment_status||'-')+'<br><small>'+(o.customer_name||'-')+' • '+(o.order_status||o.status)+'</small></span><b style="color:green">'+fmt(o.total_amount||o.total||0)+'</b></div>';});el.innerHTML=h||'No payments yet';}let wEl=document.getElementById('withdrawList'); if(wEl){let h=''; allWithdrawals.forEach((w,i)=>{h+='<div class="row"><span><b>Vendor '+w.vendor_id+' • '+fmt(w.amount)+'</b><br><small>'+(w.created_at||'')+' • '+w.status+'</small></span><span>'+(w.status==='pending'?'<button class="badge" style="background:#27ae60" onclick="approveWithdraw('+i+')">Approve</button> <button class="badge" style="background:#e74c3c" onclick="rejectWithdraw('+i+')">Reject</button>':'<b>'+w.status+'</b>')+'</span></div>';});wEl.innerHTML=h||'No withdrawal requests';}let rEl=document.getElementById('riderPayoutList'); if(rEl){let h=''; allRiders.forEach((r,i)=>{h+='<div class="row"><span><b>'+(r.full_name||r.name)+' • '+(r.staff_id||r.id)+'</b><br><small>Earnings in Mobile App wallet</small></span><button class="badge" onclick="markRiderPaid('+i+')">Mark Paid Monday</button></div>';});rEl.innerHTML=h||'No riders';}}
async function approveWithdraw(i){let w=allWithdrawals[i];await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+w.id,{method:'PATCH',headers,body:JSON.stringify({status:'approved'})});alert('Withdrawal Approved: '+fmt(w.amount));loadFinance();}
async function rejectWithdraw(i){let w=allWithdrawals[i];await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+w.id,{method:'PATCH',headers,body:JSON.stringify({status:'rejected'})});alert('Withdrawal Rejected');loadFinance();}
function markRiderPaid(i){alert('Rider '+(allRiders[i].full_name||allRiders[i].name)+' marked as PAID for Monday payout. Pay via bank transfer.');}
async function loadFare(){try{const r=await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings?select=*&limit=1',{headers});const d=await r.json();if(d&&d[0]){document.getElementById('fareBase').value=d[0].customer_delivery_fee||500;document.getElementById('fareRider').value=d[0].rider_fee||800;document.getElementById('fareKm').value=d[0].rider_per_km||150;document.getElementById('fareComm').value=d[0].vendor_commission||10;document.getElementById('fareMinW').value=d[0].min_vendor_withdrawal||5000;}}catch(e){}}
async function saveFare(){let body={customer_delivery_fee:Number(document.getElementById('fareBase').value),rider_fee:Number(document.getElementById('fareRider').value),rider_per_km:Number(document.getElementById('fareKm').value),vendor_commission:Number(document.getElementById('fareComm').value),min_vendor_withdrawal:Number(document.getElementById('fareMinW').value)};let r=await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings?id=eq.1',{method:'PATCH',headers,body:JSON.stringify(body)});if(!r.ok) await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings',{method:'POST',headers,body:JSON.stringify({id:1,...body})});document.getElementById('fareResult').innerText='✅ Fare Rules Saved in ₦ — Mobile App will use same values!';}
