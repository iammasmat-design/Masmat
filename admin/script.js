const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
let hist=[],accType='users',addType='rider',compFilter='open',currentDetail=null,currentDetailType='',currentComplaint=null;
let allUsers=[],allRiders=[],allVendors=[],allOrders=[],allPromos=[],allComplaints=[],allWithdrawals=[];
let allHomePromos=[], homePromoIdx=0, homePromoTimer=null, adminOrderFilter='all', allRatings=[], allReviews=[];
let homePromoImageData=null, addPhotoData=null;
let homePromoOrigImg=null, homePromoZoom=1, homePromoPos={x:0,y:0}, homePromoDragging=false, homePromoLast={x:0,y:0};
let ALL=['p-login','p-dash','p-accounts','p-detail','p-add','p-verify','p-orders','p-dispute','p-finance','p-fare','p-profile','p-promos','p-complaints','p-livemap','p-home-promos','p-ratings','p-cod-blocked'];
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
function logout(){document.getElementById('nav').style.display='none';hist=[];ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});document.getElementById('p-login').classList.remove('hide');}
function show(id){
  let vis=ALL.find(x=>{let e=document.getElementById(x); return e && !e.classList.contains('hide');});
  if(vis&&vis!=='p-login'&&vis!=='p-dash'&&vis!==id) hist.push(vis);
  ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});
  let el=document.getElementById(id); if(!el) return; el.classList.remove('hide');
  window.scrollTo(0,0);
  let nav=document.getElementById('nav'); if(nav && id!=='p-login') nav.style.display='flex';
  if(id==='p-accounts') loadAccounts();
  if(id==='p-orders') loadOrders();
  if(id==='p-finance') loadFinance();
  if(id==='p-verify') loadVerify();
  if(id==='p-dash') loadDashboard();
  if(id==='p-promos') loadPromos();
  if(id==='p-home-promos') loadHomePromos();
  if(id==='p-ratings'){ loadRatings(); loadReviews(); }
  if(id==='p-complaints') loadComplaints();
  if(id==='p-fare') loadFare(); if(id==='p-cod-blocked') loadCodBlockedList();
  if(id==='p-livemap') setTimeout(loadLiveMap,300);
}
function showCodBlocked(){
  show('p-cod-blocked');
}
function goBack(){
  if(hist.length>0){let prev=hist.pop();ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});document.getElementById(prev).classList.remove('hide');}
  else{ALL.forEach(x=>{let e=document.getElementById(x); if(e) e.classList.add('hide');});document.getElementById('p-dash').classList.remove('hide');}
}
async function fetchTable(t){
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?select=*&order=created_at.desc',{headers});
    if(r.ok){let d=await r.json();return Array.isArray(d)?d:[];}
    let r2=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?select=*',{headers});
    if(r2.ok){let d2=await r2.json();return Array.isArray(d2)?d2:[];}
    return [];
  }catch(e){console.log('fetchTable error '+t, e);return [];}
}
async function loadDashboard(){
  allRiders=await fetchTable('mm_riders');
  allVendors=await fetchTable('mm_vendors');
  allOrders=await fetchTable('mm_orders');
  allUsers=await fetchTable('mm_customers');
  allWithdrawals=await fetchTable('withdrawals');
  allRatings=await fetchTable('mm_ratings');
  allComplaints=[]; for(let t of ['complaints','mm_complaints','mm_reports','mm_support']){ let d=await fetchTable(t); if(d.length) allComplaints=allComplaints.concat(d.map(c=>({...c,_table:t}))); }
  document.getElementById('statRiders').innerText=allRiders.length;
  document.getElementById('statVendors').innerText=allVendors.length;
  document.getElementById('statUsers').innerText=allUsers.length;
  document.getElementById('statOrders').innerText=allOrders.length;
  let rev=allOrders.reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);
  document.getElementById('statRevenue').innerText=fmt(rev);
  document.getElementById('statWithdraw').innerText=allWithdrawals.filter(w=>w.status==='pending').length;
  let openComp=allComplaints.filter(c=>c.status!=='resolved'&&c.status!=='closed').length;
  document.getElementById('statComplaints').innerText=openComp;
  let badge=document.getElementById('complaintBadge'); if(badge) badge.innerText=openComp+' New';
  let sr=document.getElementById('statRatings'); if(sr) sr.innerText=allRatings.length;
  let rb=document.getElementById('ratingBadge'); if(rb) rb.innerText=allRatings.length+' New';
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
    let thumb=item.photo_url||item.photo||item.avatar||item.profile_photo||item.image_url||'';
    let thumbHtml=thumb?'<img src="'+thumb+'" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0">':'<span style="font-size:22px">👤</span>';
    h+='<div class="row" onclick="openDetail(\''+accType+'\','+i+')" style="align-items:center;cursor:pointer">'+thumbHtml+'<span style="flex:1"><b>'+name+'</b><br><small>'+email+' • ID: '+idVal+'</small></span><span style="color:'+color+';font-weight:800">'+label+'</span></div>';
  });
  el.innerHTML=h||'No '+accType+' yet. Users who Register in Mobile App will appear here under USERS. (Loaded: '+list.length+' '+accType+')';
}
function doSearch(){renderAcc(document.getElementById('searchBox').value);}
async function openDetail(type,i){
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
  let photo=item.photo_url||item.photo||item.avatar||item.profile_photo||item.image_url||'';
  let imgEl=document.getElementById('detailPhoto'); let fbEl=document.getElementById('detailPhotoFallback');
  if(photo && imgEl){ imgEl.src=photo; imgEl.style.display='block'; if(fbEl) fbEl.style.display='none'; }
  else if(imgEl){ imgEl.style.display='none'; if(fbEl) fbEl.style.display='flex'; }
  let promoCard=document.getElementById('issuePromoCard');
  if(promoCard) promoCard.style.display=(type==='users')?'block':'none';
  document.getElementById('issuePromoCode').value=''; document.getElementById('issuePromoValue').value=''; document.getElementById('issuePromoResult').innerText='';
  show('p-detail');
  let histEl=document.getElementById('detailHistory');
  histEl.innerHTML='<div class="empty">Loading history...</div>';
  try{
    let orders=await fetchTable('mm_orders');
    let items=await fetchTable('mm_order_items');
    let byOrder={}; (items||[]).forEach(it=>{ if(!byOrder[it.order_id]) byOrder[it.order_id]=[]; byOrder[it.order_id].push(it.item_name+' x'+(it.quantity||1)); });
    let myOrders=[];
    if(type==='users'){
      myOrders=orders.filter(o=> (item.email && (o.customer_email===item.email || o.email===item.email)) || (item.phone && o.customer_phone===item.phone) || (item.id && o.customer_id===item.id) || ((item.full_name||item.name) && o.customer_name===(item.full_name||item.name)));
    } else if(type==='riders'){
      myOrders=orders.filter(o=> o.rider_id===item.staff_id || o.rider_id===item.id || o.rider_name===(item.full_name||item.name) || o.rider_email===item.email);
    } else {
      myOrders=orders.filter(o=> o.vendor_id===item.vendor_id || o.vendor_id===item.id || o.vendor_name===(item.store_name||item.business_name||item.name) || o.vendor_email===item.email);
    }
    if(!myOrders.length){ histEl.innerHTML='<div class="row"><span>Created</span><b>'+(item.created_at||'-')+'</b></div><div class="row"><span>Status</span><b>'+st+'</b></div><div class="empty">No orders yet for this account</div>'; return; }
    histEl.innerHTML=myOrders.slice(0,20).map(o=>{
      let isDel=(o.order_status||o.status)==='delivered';
      return '<div class="card '+(isDel?'delivered':'')+'" style="margin:8px 0"><div class="row"><span>Ref</span><b>#'+(o.order_number||o.id)+'</b></div><div class="row"><span>Items</span><b style="text-align:right;white-space:normal">'+((byOrder[o.id]||[]).join(', ')||o.items||'-')+'</b></div><div class="row"><span>Total</span><b>'+fmt(o.total_amount||o.total||0)+'</b></div><div class="row"><span>Status</span><b style="color:'+(isDel?'#00aa55':'#1a2f4a')+'">'+String(o.order_status||o.status||'').toUpperCase()+'</b></div></div>';
    }).join('') + '<small>Total orders: '+myOrders.length+'</small>';
  }catch(e){ histEl.innerHTML='<div class="empty">Could not load history</div>'; }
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
function previewAddPhoto(e){
  let f=e.target.files[0]; if(!f) return;
  let r=new FileReader(); r.onload=function(ev){ addPhotoData=ev.target.result; let im=document.getElementById('addPhotoPreview'); if(im){ im.src=addPhotoData; im.style.display='block'; } }; r.readAsDataURL(f);
}
async function addMember(){
  let name=document.getElementById('addName').value.trim();let email=document.getElementById('addEmail').value.trim();let phone=document.getElementById('addPhone').value.trim();let photo=addPhotoData||'';let vehicle=document.getElementById('addVehicle').value.trim();let newId=document.getElementById('addID').value.trim();let pass=document.getElementById('addPass').value;
  if(!name) return alert('Enter Name');if(!phone) return alert('Enter Phone');if(!newId) return alert('Tap GENERATE ID first');if(!pass) return alert('Tap GENERATE PASSWORD first');
  let table=addType==='rider'?'mm_riders':'mm_vendors';
  let body=addType==='rider'?{staff_id:newId,name:name,full_name:name,email:email,phone:phone,photo:photo,photo_url:photo,vehicle:vehicle||'Motorcycle',status:'active',is_active:true,password:pass}:{vendor_id:newId,business_name:name,store_name:name,owner_name:name,name:name,email:email,phone:phone,category:document.getElementById('addCategory')?document.getElementById('addCategory').value:'food',,address:document.getElementById('addAddress')?document.getElementById('addAddress').value.trim():'',lat:vendorLat,lng:vendorLng,photo:photo,photo_url:photo,status:'active',is_active:true,is_open:true,password:pass};
  let res=await fetch(SUPABASE_URL+'/rest/v1/'+table,{method:'POST',headers:{...headers,'Prefer':'return=representation'},body:JSON.stringify(body)});
  if(res.ok){document.getElementById('addResult').innerText='✅ Created! '+name+' - ID: '+newId+' - Password: '+pass;alert('Created!\nID: '+newId+'\nPassword: '+pass+'\nGive BOTH to the member');addPhotoData=null; let pf=document.getElementById('addPhotoFile'); if(pf) pf.value=''; let pv=document.getElementById('addPhotoPreview'); if(pv) pv.style.display='none'; await loadDashboard();await loadAccounts();}
  else alert('Error: '+await res.text());
}
async function loadPromos(){allPromos=await fetchTable('promos');let el=document.getElementById('promoList'); if(!el) return;let h='';allPromos.forEach((p,i)=>{let disc=p.type==='percent'?p.value+'% OFF':fmt(p.value)+' OFF';h+='<div class="row"><span><b>'+p.code+'</b><br><small>'+(p.description||'')+' • Min '+fmt(p.min_order||0)+' • Exp '+ (p.expiry||'-')+'</small></span><span><b>'+disc+'</b><br><button class="badge" style="background:'+(p.is_active?'#27ae60':'#aaa')+'" onclick="togglePromo('+i+')">'+(p.is_active?'ON':'OFF')+'</button> <button class="badge" style="background:#e74c3c" onclick="deletePromo('+i+')">Delete</button></span></div>';});el.innerHTML=h||'<div class="empty">No promos yet. Create one above.</div>';}
async function createPromo(){let code=document.getElementById('promoCode').value.trim().toUpperCase();let desc=document.getElementById('promoDesc').value.trim();let val=Number(document.getElementById('promoValue').value);let type=document.getElementById('promoType').value;let min=Number(document.getElementById('promoMin').value||0);let exp=document.getElementById('promoExpiry').value;if(!code||!val) return alert('Enter Promo Code + Discount Value');let res=await fetch(SUPABASE_URL+'/rest/v1/promos',{method:'POST',headers,body:JSON.stringify({code:code,description:desc,value:val,type:type,min_order:min,expiry:exp||null,is_active:true,status:'active'})});if(res.ok){document.getElementById('promoResult').innerText='✅ Promo '+code+' Created! Users can now use it at Checkout.';loadPromos();}else alert('Promo failed - create promos table in Supabase');}
async function togglePromo(i){let p=allPromos[i];let r=await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+encodeURIComponent(p.code),{method:'PATCH',headers,body:JSON.stringify({is_active:!p.is_active})});if(r.ok) loadPromos();}
async function deletePromo(i){let p=allPromos[i];if(!confirm('Delete '+p.code+'?')) return;await fetch(SUPABASE_URL+'/rest/v1/promos?code=eq.'+encodeURIComponent(p.code),{method:'DELETE',headers});loadPromos();}
function renderHomePromoPreview(){
  let el=document.getElementById('homePromoPreview'); if(!el) return;
  if(!allHomePromos.length){ el.innerHTML='<div class="empty">No home promos yet</div>'; return; }
  let p=allHomePromos[homePromoIdx % allHomePromos.length];
  let img=(p.image_url && String(p.image_url).trim()) ? '<img src="'+p.image_url+'" onerror="this.style.display=\'none\'" alt="">' : '<div style="padding:10px;color:#888;font-size:12px">— Blank —</div>';
  let txt=(p.title||p.subtitle) ? '<div class="promoText">'+(p.title?'<b>'+p.title+'</b><br>':'')+'<small>'+(p.subtitle||'')+'</small></div>' : '';
  let btn=p.cta ? '<div style="padding:12px"><button class="btn btnO">'+p.cta+'</button></div>' : '';
  el.innerHTML='<div class="card promoCard">'+txt+img+btn+'</div><small>Showing '+(homePromoIdx+1)+' of '+allHomePromos.length+' — slides every 5s</small>';
}
async function loadHomePromos(){
  let listEl=document.getElementById('homePromoList'); if(!listEl) return;
  try{ let r=await fetch(SUPABASE_URL+'/rest/v1/mm_promos?order=created_at.desc&limit=20',{headers}); let d=await r.json(); allHomePromos=(d||[]).filter(p=>p.is_active!==false); }catch(e){ allHomePromos=[]; }
  homePromoIdx=0; renderHomePromoPreview();
  if(homePromoTimer) clearInterval(homePromoTimer);
  if(allHomePromos.length>1) homePromoTimer=setInterval(()=>{ homePromoIdx=(homePromoIdx+1)%allHomePromos.length; renderHomePromoPreview(); },5000);
  if(!allHomePromos.length){ listEl.innerHTML='<div class="empty">No home promos yet</div>'; return; }
  listEl.innerHTML=allHomePromos.map(p=>'<div class="row"><span><b>'+(p.title||'(Photo only)')+'</b><br><small>'+(p.subtitle||'')+'<br>'+(p.image_url?'🖼️ Image set':'⬜ Blank - no image')+'</small></span><span><button class="badge" onclick="toggleHomePromo(\''+p.id+'\','+p.is_active+')">'+(p.is_active?'Deactivate':'Activate')+'</button> <button class="badge" style="background:#e74c3c" onclick="deleteHomePromo(\''+p.id+'\')">Delete</button></span></div>').join('');
}
function previewHomePromoFile(e){
  let f=e.target.files[0]; if(!f) return;
  let r=new FileReader();
  r.onload=function(ev){
    homePromoOrigImg=new Image();
    homePromoOrigImg.onload=function(){
      homePromoZoom=1; homePromoPos={x:0,y:0};
      let box=document.getElementById('homePromoCropBox');
      let img=document.getElementById('homePromoEditorImg');
      img.src=ev.target.result;
      let w=box.clientWidth;
      let scale=w / homePromoOrigImg.naturalWidth;
      img.style.width=(homePromoOrigImg.naturalWidth*scale)+'px';
      img.style.height=(homePromoOrigImg.naturalHeight*scale)+'px';
      img.style.left='0px'; img.style.top='0px';
      let ed=document.getElementById('homePromoEditor'); if(ed) ed.style.display='block';
      let pv=document.getElementById('homePromoPreviewImg'); if(pv) pv.style.display='none';
      homePromoImageData=null;
      setupHomePromoDrag();
    };
    homePromoOrigImg.src=ev.target.result;
  };
  r.readAsDataURL(f);
}
function updateHomePromoEditor(){
  let img=document.getElementById('homePromoEditorImg'); if(!img||!homePromoOrigImg) return;
  homePromoZoom=parseFloat(document.getElementById('homePromoZoom').value);
  let box=document.getElementById('homePromoCropBox');
  let baseScale=box.clientWidth / homePromoOrigImg.naturalWidth;
  let w=homePromoOrigImg.naturalWidth*baseScale*homePromoZoom;
  let h=homePromoOrigImg.naturalHeight*baseScale*homePromoZoom;
  img.style.width=w+'px'; img.style.height=h+'px';
  let maxX=0, maxY=0, minX=box.clientWidth-w, minY=box.clientHeight-h;
  homePromoPos.x=Math.min(maxX,Math.max(minX,homePromoPos.x));
  homePromoPos.y=Math.min(maxY,Math.max(minY,homePromoPos.y));
  img.style.left=homePromoPos.x+'px'; img.style.top=homePromoPos.y+'px';
}
function setupHomePromoDrag(){
  let box=document.getElementById('homePromoCropBox'); if(!box||box._dragBound) return; box._dragBound=true;
  let start=(e)=>{ homePromoDragging=true; let p=e.touches?e.touches[0]:e; homePromoLast={x:p.clientX,y:p.clientY}; box.style.cursor='grabbing'; };
  let move=(e)=>{ if(!homePromoDragging) return; e.preventDefault(); let p=e.touches?e.touches[0]:e; homePromoPos.x+=p.clientX-homePromoLast.x; homePromoPos.y+=p.clientY-homePromoLast.y; homePromoLast={x:p.clientX,y:p.clientY}; updateHomePromoEditor(); };
  let end=()=>{ homePromoDragging=false; box.style.cursor='grab'; };
  box.addEventListener('mousedown',start); window.addEventListener('mousemove',move); window.addEventListener('mouseup',end);
  box.addEventListener('touchstart',start,{passive:true}); box.addEventListener('touchmove',move,{passive:false}); box.addEventListener('touchend',end);
}
function applyHomePromoCrop(){
  if(!homePromoOrigImg) return;
  let box=document.getElementById('homePromoCropBox');
  let img=document.getElementById('homePromoEditorImg');
  let canvas=document.createElement('canvas'); canvas.width=1200; canvas.height=675;
  let ctx=canvas.getContext('2d');
  let scale=homePromoOrigImg.naturalWidth / parseFloat(img.style.width);
  let sx=(-homePromoPos.x)*scale;
  let sy=(-homePromoPos.y)*scale;
  let sw=box.clientWidth*scale;
  let sh=box.clientHeight*scale;
  ctx.drawImage(homePromoOrigImg, sx, sy, sw, sh, 0, 0, 1200, 675);
  homePromoImageData=canvas.toDataURL('image/jpeg',0.85);
  let prev=document.getElementById('homePromoPreviewImg');
  if(prev){ prev.src=homePromoImageData; prev.style.display='block'; }
  let ed=document.getElementById('homePromoEditor'); if(ed) ed.style.display='none';
  alert('✅ Photo cropped! Now tap Add Home Promo.');
}
function cancelHomePromoCrop(){
  let ed=document.getElementById('homePromoEditor'); if(ed) ed.style.display='none';
  homePromoImageData=null; homePromoOrigImg=null;
  let fi=document.getElementById('homePromoImageFile'); if(fi) fi.value='';
}
async function addHomePromo(){
  let title=document.getElementById('homePromoTitle').value.trim()||'';
  let subtitle=document.getElementById('homePromoSubtitle').value.trim()||'';
  let image_url=homePromoImageData || null;
  let cta=document.getElementById('homePromoCta').value.trim()||'';
  let cta_type=document.getElementById('homePromoCtaType').value;
  let cta_target='shopping';
  if(cta_type==='vendor'){ cta_target=document.getElementById('homePromoVendor').value; }
  if(cta_type==='page'){ cta_target=document.getElementById('homePromoCtaTarget').value.trim()||'shopping'; }
  if(cta_type==='shopping'){ cta_target='shopping'; }
  if(!image_url && !title){ return alert('Upload a photo OR enter a title'); }
  let r=await fetch(SUPABASE_URL+'/rest/v1/mm_promos',{method:'POST',headers,body:JSON.stringify({title:title||null,subtitle:subtitle||null,image_url,cta:cta||null,cta_type,cta_target,is_active:true})});
  if(!r.ok){ alert('Add failed - check mm_promos table exists'); return; }
  document.getElementById('homePromoResult').innerText='✅ Home Promo added — now live on ALL Users Home';
  document.getElementById('homePromoTitle').value='';
  document.getElementById('homePromoSubtitle').value='';
  document.getElementById('homePromoCta').value='';
  loadHomePromos();
}

function togglePromoTarget(){
  let t=document.getElementById('homePromoCtaType').value;
  document.getElementById('homePromoVendor').style.display = t==='vendor' ? 'block':'none';
  document.getElementById('homePromoCtaTarget').style.display = t==='page' ? 'block':'none';
  if(t==='vendor') loadPromoVendors();
}

async function loadPromoVendors(){
  let sel=document.getElementById('homePromoVendor');
  sel.innerHTML='<option value="">Loading vendors...</option>';
  try{
    let r=await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?select=*',{headers});
    let list=await r.json();
    if(!Array.isArray(list) || !list.length){
      sel.innerHTML='<option value="">No vendors in mm_vendors</option>';
      return;
    }
    sel.innerHTML='<option value="">Select Vendor...</option>' + list.map(v=>{
      let 
name=v.store_name||v.business_name||v.name||v.owner_name||v.email||'Vendor';
      let id=v.id||v.uuid;
      return '<option value="'+id+'">'+name+'</option>';
    }).join('');
  }catch(e){
    sel.innerHTML='<option value="">Failed to load vendors</option>';
  }
}
async function toggleHomePromo(id,cur){ await fetch(SUPABASE_URL+'/rest/v1/mm_promos?id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({is_active:!cur})}); loadHomePromos(); }
async function deleteHomePromo(id){ if(!confirm('Delete this home promo?')) return; await fetch(SUPABASE_URL+'/rest/v1/mm_promos?id=eq.'+id,{method:'DELETE',headers}); loadHomePromos(); }
async function loadRatings(){
  let el=document.getElementById('ratingList'); if(!el) return;
  allRatings=await fetchTable('mm_ratings');
  if(!allRatings.length){ el.innerHTML='<div class="empty">No ratings yet — ratings appear after Delivered</div>'; return; }
  el.innerHTML=allRatings.map(x=>'<div class="card"><div class="row"><span>Order Ref</span><b>#'+(x.order_number||'-')+'</b></div><div class="row"><span>Customer</span><b>'+(x.customer_name||'-')+'</b></div><div class="row"><span>Rider Rating</span><b>'+'⭐'.repeat(Math.max(1,Math.min(5,x.rider_rating||5)))+' ('+(x.rider_rating||5)+'/5)</b></div><div class="row"><span>Vendor Rating</span><b>'+'⭐'.repeat(Math.max(1,Math.min(5,x.vendor_rating||5)))+' ('+(x.vendor_rating||5)+'/5)</b></div><div class="row"><span>Comment</span><b style="text-align:right;white-space:normal">'+(x.comment||'-')+'</b></div></div>').join('');
}
async function loadReviews(){
  let el=document.getElementById('reviewList'); if(!el) return;
  allReviews=await fetchTable('mm_reviews');
  if(!allReviews.length){ el.innerHTML='<div class="empty">No reviews yet</div>'; return; }
  el.innerHTML=allReviews.map(x=>'<div class="row"><span><b>'+(x.customer_name||'Customer')+'</b><br><small>'+(x.comment||'')+'</small></span><b>'+'⭐'.repeat(Math.max(1,Math.min(5,x.rating||5)))+'</b></div>').join('');
}
function setCompFilter(f){compFilter=f;['open','res','all'].forEach(x=>{let e=document.getElementById('comp-'+x+'-btn'); if(e) e.classList.remove('on');});if(f==='open'){let e=document.getElementById('comp-open-btn'); if(e) e.classList.add('on');}if(f==='resolved'){let e=document.getElementById('comp-res-btn'); if(e) e.classList.add('on');}if(f==='all'){let e=document.getElementById('comp-all-btn'); if(e) e.classList.add('on');}renderComplaints();}
async function loadComplaints(){
  let all=[]; for(let t of ['complaints','mm_complaints','mm_reports','mm_support']){ let d=await fetchTable(t); if(d.length) all=all.concat(d.map(c=>({...c,_table:t}))); }
  allComplaints=all; renderComplaints();
  let open=all.filter(c=>c.status!=='resolved'&&c.status!=='closed').length;
  let badge=document.getElementById('complaintBadge'); if(badge) badge.innerText=open+' New';
  let sc=document.getElementById('statComplaints'); if(sc) sc.innerText=open;
}
function renderComplaints(){let el=document.getElementById('complaintList'); if(!el) return;let list=compFilter==='all'?allComplaints:compFilter==='resolved'?allComplaints.filter(c=>['resolved','closed'].includes(c.status)):allComplaints.filter(c=>!['resolved','closed'].includes(c.status));let h='';list.forEach((c,i)=>{let idx=allComplaints.indexOf(c);let msg=c.message||c.complaint||c.description||c.subject||'';let orderRef=c.order_number||c.order_id||c.order_ref||'-';h+='<div class="row" onclick="openComplaint('+idx+')"><span><b>#'+(c.id||idx+1)+' - '+(c.customer_name||c.name||c.user_name||'User')+'</b><br><small>'+String(msg).slice(0,60)+' • Order #'+orderRef+' • '+(c.created_at||'')+'</small></span><span style="color:'+((c.status==='resolved')?'green':'#e74c3c')+'"><b>'+(c.status||'open').toUpperCase()+'</b><br>› View</span></div>';});el.innerHTML=h||'<div class="empty">No complaints. Users send from Mobile App > Support > Report Issue.</div>';}
function openComplaint(idx){currentComplaint=allComplaints[idx];document.getElementById('compDetail').style.display='block';let msg=currentComplaint.message||currentComplaint.complaint||currentComplaint.description||currentComplaint.subject||'-';document.getElementById('compDetailBody').innerHTML='<div class="row"><span>From</span><b>'+(currentComplaint.customer_name||currentComplaint.name||'-')+'</b></div><div class="row"><span>Email</span><b>'+(currentComplaint.email||'-')+'</b></div><div class="row"><span>Order</span><b>#'+(currentComplaint.order_number||currentComplaint.order_id||'-')+'</b></div><div class="row"><span>Message</span><b style="white-space:normal;text-align:right">'+msg+'</b></div><div class="row"><span>Status</span><b>'+(currentComplaint.status||'open')+'</b></div><div class="row"><span>Admin Reply</span><b>'+(currentComplaint.admin_reply||currentComplaint.reply||'No reply yet')+'</b></div>';}
async function replyComplaint(){if(!currentComplaint) return;let txt=document.getElementById('compReply').value.trim();if(!txt) return alert('Type reply');let t=currentComplaint._table||'complaints';let r=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?id=eq.'+currentComplaint.id,{method:'PATCH',headers,body:JSON.stringify({admin_reply:txt,status:'replied'})});if(r.ok){alert('Reply sent');loadComplaints();}}
async function resolveComplaint(){if(!currentComplaint) return;let t=currentComplaint._table||'complaints';let r=await fetch(SUPABASE_URL+'/rest/v1/'+t+'?id=eq.'+currentComplaint.id,{method:'PATCH',headers,body:JSON.stringify({status:'resolved'})});if(r.ok){alert('✅ Complaint Resolved');loadComplaints();}}
function filterAdminOrders(f){
  if(f) adminOrderFilter=f;
  ['all','pending','transit','delivered'].forEach(x=>{ let e=document.getElementById('otab-'+x); if(e) e.classList.toggle('on',x===adminOrderFilter); });
  renderAdminOrders();
}
function renderAdminOrders(){
  let el=document.getElementById('orderList'); if(!el) return;
  let q=(document.getElementById('orderSearch')?document.getElementById('orderSearch').value.trim().toLowerCase():'');
  let list=allOrders.filter(o=>{
    let st=(o.order_status||o.status||'').toLowerCase();
    if(adminOrderFilter==='pending' && !['pending','preparing','prepared','ready','accepted'].includes(st)) return false;
    if(adminOrderFilter==='transit' && !['searching_rider','rider_assigned','picked_up','pickedup','delivering','in_transit'].includes(st)) return false;
    if(adminOrderFilter==='delivered' && st!=='delivered') return false;
    if(q && !(String(o.order_number||o.id||'').toLowerCase().includes(q) || String(o.customer_name||'').toLowerCase().includes(q) || String(o._items||'').toLowerCase().includes(q))) return false;
    return true;
  });
  if(!list.length){ el.innerHTML='<div class="empty">No orders for this filter</div>'; return; }
  el.innerHTML=list.map(o=>{
    let st=(o.order_status||o.status||'-');
    let isDel=st==='delivered';
    return '<div class="card '+(isDel?'delivered':'')+'" style="margin:8px 0"><div class="row"><span>Ref</span><b>#'+(o.order_number||o.id)+'</b></div><div class="row"><span>Customer</span><b>'+(o.customer_name||'-')+'</b></div><div class="row"><span>Items</span><b style="text-align:right;white-space:normal">'+(o._items||o.items||'-')+'</b></div><div class="row addrRow"><span>Delivery To</span><b class="addrVal">'+(o.delivery_address||'-')+'</b></div><div class="row"><span>Total</span><b>'+fmt(o.total_amount||o.total||0)+'</b></div><div class="row"><span>Status</span><b style="color:'+(isDel?'#00aa55':'#1a2f4a')+'">'+String(st).toUpperCase()+(isDel?' ✅':'')+'</b></div></div>';
  }).join('');
}
async function loadOrders(){
  let el=document.getElementById('orderList'); if(!el) return;
  el.innerHTML='Loading...';
  allOrders=await fetchTable('mm_orders');
  try{
    let items=await fetchTable('mm_order_items');
    let byOrder={}; (items||[]).forEach(it=>{ if(!byOrder[it.order_id]) byOrder[it.order_id]=[]; byOrder[it.order_id].push(it.item_name+' x'+(it.quantity||1)); });
    allOrders.forEach(o=>{ o._items=(byOrder[o.id]||[]).join(', ')||o.items||'-'; });
  }catch(e){}
  let activeEl=document.getElementById('activeOrders'); if(activeEl) activeEl.innerText=allOrders.filter(o=>!['delivered','cancelled'].includes((o.order_status||o.status||'').toLowerCase())).length;
  let trEl=document.getElementById('transitOrders'); if(trEl) trEl.innerText=allOrders.filter(o=>['delivering','picked_up','pickedup','in_transit','rider_assigned','searching_rider'].includes((o.order_status||o.status||'').toLowerCase())).length;
  renderAdminOrders();
}
async function loadVerify(){let el=document.getElementById('verifyList'); if(!el) return;await loadDashboard();let h='';allRiders.forEach(r=>{if((r.order_status||r.status)!=='active') h+='<div class="row"><span><b>'+(r.full_name||r.name)+'</b><br><small>'+(r.staff_id||r.id)+' • '+r.phone+'</small></span><button class="badge" onclick="approveRider(\''+r.staff_id+'\')">APPROVE</button></div>';});allVendors.forEach(v=>{if((v.order_status||v.status)!=='active') h+='<div class="row"><span><b>'+(v.store_name||v.business_name||v.name)+'</b><br><small>'+(v.vendor_id||v.id)+' • '+v.phone+'</small></span><button class="badge" onclick="approveVendor(\''+v.vendor_id+'\')">APPROVE</button></div>';});el.innerHTML=h||'<div class="empty">All riders & vendors approved ✅</div>';}
async function approveRider(id){await fetch(SUPABASE_URL+'/rest/v1/mm_riders?staff_id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'active',is_active:true})});alert('Rider Approved');loadVerify();}
async function approveVendor(id){await fetch(SUPABASE_URL+'/rest/v1/mm_vendors?vendor_id=eq.'+id,{method:'PATCH',headers,body:JSON.stringify({status:'active',is_active:true,is_open:true})});alert('Vendor Approved');loadVerify();}
async function loadFinance(){await loadDashboard();let rev=allOrders.reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let paystackTotal=allOrders.filter(o=>String(o.payment_method||o.payment_status||'').includes('Paystack')).reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let cashTotal=allOrders.filter(o=>String(o.payment_method||'').includes('Cash')).reduce((a,o)=>a+(Number(o.total_amount||o.total)||0),0);let comm=Math.round(rev*0.10);document.getElementById('finRev').innerText=fmt(rev);document.getElementById('finComm').innerText=fmt(comm);document.getElementById('finPaystack').innerText=fmt(paystackTotal);document.getElementById('finCash').innerText=fmt(cashTotal);document.getElementById('finPay').innerText=fmt(allWithdrawals.filter(w=>w.status==='pending').reduce((a,w)=>a+(Number(w.amount)||0),0));let el=document.getElementById('payList'); if(el){let h=''; allOrders.slice(0,10).forEach(o=>{h+='<div class="row"><span>Order #'+(o.order_number||o.id)+' • '+(o.payment_method||o.payment_status||'-')+'<br><small>'+(o.customer_name||'-')+' • '+(o.order_status||o.status)+'</small></span><b style="color:green">'+fmt(o.total_amount||o.total||0)+'</b></div>';});el.innerHTML=h||'No payments yet';}let wEl=document.getElementById('withdrawList'); if(wEl){let h=''; allWithdrawals.forEach((w,i)=>{h+='<div class="row"><span><b>Vendor '+w.vendor_id+' • '+fmt(w.amount)+'</b><br><small>'+(w.created_at||'')+' • '+w.status+'</small></span><span>'+(w.status==='pending'?'<button class="badge" style="background:#27ae60" onclick="approveWithdraw('+i+')">Approve</button> <button class="badge" style="background:#e74c3c" onclick="rejectWithdraw('+i+')">Reject</button>':'<b>'+w.status+'</b>')+'</span></div>';});wEl.innerHTML=h||'No withdrawal requests';}let rEl=document.getElementById('riderPayoutList'); if(rEl){let h=''; allRiders.forEach((r,i)=>{h+='<div class="row"><span><b>'+(r.full_name||r.name)+' • '+(r.staff_id||r.id)+'</b><br><small>Earnings in Mobile App wallet</small></span><button class="badge" onclick="markRiderPaid('+i+')">Mark Paid Monday</button></div>';});rEl.innerHTML=h||'No riders';}}
async function approveWithdraw(i){let w=allWithdrawals[i];await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+w.id,{method:'PATCH',headers,body:JSON.stringify({status:'approved'})});alert('Withdrawal Approved: '+fmt(w.amount));loadFinance();}
async function rejectWithdraw(i){let w=allWithdrawals[i];await fetch(SUPABASE_URL+'/rest/v1/withdrawals?id=eq.'+w.id,{method:'PATCH',headers,body:JSON.stringify({status:'rejected'})});alert('Withdrawal Rejected');loadFinance();}
function markRiderPaid(i){alert('Rider '+(allRiders[i].full_name||allRiders[i].name)+' marked as PAID for Monday payout. Pay via bank transfer.');}
async function loadFare(){try{const r=await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings?select=*&limit=1',{headers});const d=await r.json();if(d&&d[0]){document.getElementById('fareBase').value=d[0].customer_delivery_fee||500;document.getElementById('fareRider').value=d[0].rider_fee||800;document.getElementById('fareKm').value=d[0].rider_per_km||150;document.getElementById('fareComm').value=d[0].vendor_commission||10;document.getElementById('fareMinW').value=d[0].min_vendor_withdrawal||5000;}}catch(e){}}
async function saveFare(){let body={customer_delivery_fee:Number(document.getElementById('fareBase').value),rider_fee:Number(document.getElementById('fareRider').value),rider_per_km:Number(document.getElementById('fareKm').value),vendor_commission:Number(document.getElementById('fareComm').value),min_vendor_withdrawal:Number(document.getElementById('fareMinW').value)};let r=await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings?id=eq.1',{method:'PATCH',headers,body:JSON.stringify(body)});if(!r.ok) await fetch(SUPABASE_URL+'/rest/v1/mm_app_settings',{method:'POST',headers,body:JSON.stringify({id:1,...body})});document.getElementById('fareResult').innerText='✅ Fare Rules Saved in ₦ — Mobile App will use same values!';}
var vendorLat=null, vendorLng=null, _vendorMap=null, _vendorMarker=null;
function initVendorMap(lat,lng){
  var el=document.getElementById('vendorMap'); if(!el) return;
  if(!_vendorMap){ _vendorMap=L.map('vendorMap').setView([lat,lng],14); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(_vendorMap); }
  else { _vendorMap.invalidateSize(); _vendorMap.setView([lat,lng],14); }
  if(_vendorMarker) _vendorMap.removeLayer(_vendorMarker);
  _vendorMarker=L.marker([lat,lng],{draggable:true}).addTo(_vendorMap);
  _vendorMarker.on('dragend',function(){ var p=_vendorMarker.getLatLng(); vendorLat=p.lat; vendorLng=p.lng; document.getElementById('addLat').value=p.lat; document.getElementById('addLng').value=p.lng; document.getElementById('vendorLocLabel').innerText='📍 Pinned: '+p.lat.toFixed(5)+', '+p.lng.toFixed(5); });
  vendorLat=lat; vendorLng=lng; document.getElementById('addLat').value=lat; document.getElementById('addLng').value=lng;
}
var _addrTimer=null;
function onVendorAddrChange(){ clearTimeout(_addrTimer); _addrTimer=setTimeout(async function(){ var q=document.getElementById('addAddress').value.trim(); if(q.length<3) return; try{ var r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q+', Nigeria')); var d=await r.json(); if(d[0]) initVendorMap(parseFloat(d[0].lat),parseFloat(d[0].lon)); }catch(e){} },800); }
function useVendorGPS(){ if(!navigator.geolocation) return alert('GPS not available'); navigator.geolocation.getCurrentPosition(function(p){ initVendorMap(p.coords.latitude,p.coords.longitude); },function(){ alert('Could not get location'); }); }
var _origSetAddType2=window.setAddType;
window.setAddType=function(t){ if(_origSetAddType2) _origSetAddType2(t); var b=document.getElementById('vendorLocBlock'); if(b) b.style.display=(t==='vendor')?'block':'none'; if(t==='vendor') setTimeout(function(){ initVendorMap(11.8311,13.1518); },300); };
