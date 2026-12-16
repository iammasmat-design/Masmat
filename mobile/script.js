const SUPABASE_URL="https://honkbyeqzbevrkpznhku.supabase.co";
const SUPABASE_KEY="sb_publishable_uss1PjtWjW47yhwwsGSiew_ERbeZ5KX";
const PAYSTACK_PUBLIC_KEY="pk_test_310fb9ad13657c63a8b415fb7b3849345854eb96";
const headers={'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Content-
Type':'application/json','Prefer':'return=representation'};
let
role='user',mode='reg',hist=[],myOpen=true,cart=[],payMethod='Card',orderStatus=null,acti
veOrder=null,liveRequest=null,riderOnline=true,currentUser=null,currentRider=null,current
Vendor=null,selectedVehicle='Bike';
let vendors=[];let vendorOrders=[];let
settings={vendor_commission:10,rider_fee:800,rider_per_km:150,customer_delivery_fee:5
00,min_vendor_withdrawal:5000};
let riderWallet={earnings:0,trips:0,cashToRemit:0};let
vendorWallet={pending:0,available:0,totalSales:0};let profilePhotoData="";let
vendorPhotoData="";let trackedRider=null;
let lastOrder=null;let _gpsWatch=null;
let
l,deliveryFare=0;
promoDiscount=0,promoCodeApplied='',deliveryAddress='',deliveryLat=null,deliveryLng=nul
let vendorItemPhotoData="";
let currentMenuVendor=null;
let pendingRatingOrder=null;
let promoSlideTimer=null, promoSlides=[], promoSlideIdx=0;
function genOrderRef(){return 'MM-'+Math.floor(100000+Math.random()*900000);}
function getGroupedCart(){let map={};cart.forEach(c=>{let
k=c.name+'|'+c.price+'|'+(c.vendor_uuid||'');if(!map[k])map[k]={name:c.name,price:Numbe
r(c.price)||0,qty:0,store:c.store,vendor_uuid:c.vendor_uuid};map[k].qty++;});return
Object.values(map);}
const
DB_STATUS={pending:'pending',accepted:'accepted',preparing:'preparing',prepared:'ready',l
ookingForRider:'searching_rider',riderAssigned:'rider_assigned',pickedUp:'picked_up',delive
ring:'picked_up',delivered:'delivered',cancelled:'cancelled',vendor_rejected:'cancelled'};
const
UI_STATUS={pending:'pending',accepted:'accepted',preparing:'preparing',ready:'prepared',s
earching_rider:'lookingForRider',rider_assigned:'riderAssigned',picked_up:'pickedUp',deliver
ed:'delivered',cancelled:'cancelled'};
function
toUIStatus(raw,rejectedBy,rejectionReason,delivering){if(raw==='cancelled'&&(rejectedBy==
='vendor'||(rejectionReason||'').indexOf('vendor_rejected')!==-1))return
'vendor_rejected';if(raw==='picked_up'&&delivering)return 'delivering';return
UI_STATUS[raw]||raw;}
const CANCELLABLE=['pending','preparing','prepared','lookingForRider','riderAssigned'];
const fmt=n=>'₦'+Number(n||0).toLocaleString('en-NG');
let ALL=['p-login','p-user-home','p-user-shop','p-user-menu','p-user-cart','p-user-support','p-
user-profile','p-user-edit','p-user-track','p-user-address','p-user-pay','p-user-new','p-user-
vehicle','p-user-rate','p-rider-home','p-rider-request','p-rider-pickup','p-rider-deliver','p-
rider-earnings','p-rider-profile','p-vendor-home','p-vendor-add','p-vendor-menu-page','p-
vendor-reviews','p-vendor-history','p-vendor-orders','p-vendor-finance','p-vendor-profile'];
function
saveActive(){try{if(activeOrder&&activeOrder.uuid)localStorage.setItem('masmat_active_ord
er',JSON.stringify(activeOrder));else
localStorage.removeItem('masmat_active_order');}catch(e){}try{if(lastOrder)localStorage.set
Item('masmat_last_order',JSON.stringify(lastOrder));}catch(e){}}
function restoreActive(){try{let
s=localStorage.getItem('masmat_active_order');if(s){activeOrder=JSON.parse(s);orderStatus
=activeOrder.status;}}catch(e){}try{let
l=localStorage.getItem('masmat_last_order');if(l)lastOrder=JSON.parse(l);}catch(e){}}
restoreActive();
function setPortal(p){let c=document.getElementById('portal-
customer');if(c)c.classList.toggle('hide',p!=='customer');let
d=document.getElementById('portal-
partner');if(d)d.classList.toggle('hide',p!=='partner');if(p==='partner'&&role==='user')setRole
('rider');if(p==='customer')role='user';}
function togglePass(id){let
el=document.getElementById(id);if(el)el.type=el.type==='password'?'text':'password';}
function setMode(m){mode=m;document.getElementById('m-
reg').classList.toggle('on',m==='reg');document.getElementById('m-
log').classList.toggle('on',m==='log');document.getElementById('reg-
fields').classList.toggle('hide',m!=='reg');document.getElementById('log-
fields').classList.toggle('hide',m!=='log');}
function setRole(r){role=r;['rider','vendor'].forEach(x=>{let el=document.getElementById('t-
'+x);if(el)el.classList.toggle('on',x===r)});['log-rider','log-vendor'].forEach((id,i)=>{let
el=document.getElementById(id);if(el)el.classList.toggle('hide',['rider','vendor'][i]!==r)});}
function show(id){let
visible=ALL.find(x=>!document.getElementById(x).classList.contains('hide'));if(visible&&visib
le!=='p-
login')hist.push(visible);ALL.forEach(x=>document.getElementById(x).classList.add('hide'));d
ocument.getElementById(id).classList.remove('hide');window.scrollTo(0,0);if(id==='p-user-
home')loadPromos();if(id==='p-user-shop')renderShops('');if(id==='p-user-
cart')renderCart();if(id==='p-vendor-
home'){renderVendorMenuPage();renderVendorHome();}if(id==='p-vendor-menu-
page')renderVendorMenuPage();if(id==='p-vendor-reviews')loadVendorReviews();if(id==='p-
vendor-history')filterVendorHistory('all');if(id==='p-user-pay')renderPay();if(id==='p-vendor-
finance')renderFinance(finFilter);if(id==='p-vendor-
orders'){loadRealData().then(()=>{filterVendorOrders('all');renderVendorCurrent();});}if(id===
'p-rider-request')refreshRiderRequest();if(id==='p-user-track')syncAll();}
function goBack(){if(hist.length>0){let
prev=hist.pop();ALL.forEach(x=>document.getElementById(x).classList.add('hide'));documen
t.getElementById(prev).classList.remove('hide');}else{goHome();}}
function goHome(){hist=[];if(role==='user')show('p-user-home');if(role==='rider')show('p-
rider-home');if(role==='vendor')show('p-vendor-home');hist=[];}
function goOrder(){if(role==='user')show('p-user-new');if(role==='rider')show('p-rider-
request');if(role==='vendor')show('p-vendor-orders');}
function goProfile(){if(role==='user')show('p-user-profile');if(role==='rider')show('p-rider-
profile');if(role==='vendor')show('p-vendor-profile');}
function
logout(){stopGps();document.getElementById('nav').style.display='none';hist=[];ALL.forEach(
x=>document.getElementById(x).classList.add('hide'));document.getElementById('p-
login').classList.remove('hide');setPortal('customer');}
function
startGps(){if(!navigator.geolocation)return;if(_gpsWatch)return;_gpsWatch=navigator.geoloc
ation.watchPosition(async pos=>{if(!activeOrder||!activeOrder.uuid)return;try{await
fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+activeOrder.uuid,{method:'PATCH',head
ers,body:JSON.stringify({rider_lat:pos.coords.latitude,rider_lng:pos.coords.longitude})});}cat
ch(e){}},()=>{},{enableHighAccuracy:true,maximumAge:10000,timeout:10000});}
function
stopGps(){if(_gpsWatch!==null&&navigator.geolocation){try{navigator.geolocation.clearWatc
h(_gpsWatch);}catch(e){}} _gpsWatch=null;}
function
orderAgain(){activeOrder=null;orderStatus=null;trackedRider=null;saveActive();syncUserStat
us();show('p-user-shop');}
function togglePromo(){let t=document.getElementById('promoToggle');let
b=document.getElementById('promoBox');if(b)b.style.display=(t&&t.checked)?'block':'none';
if(t&&!t.checked){promoDiscount=0;promoCodeApplied='';let
m=document.getElementById('promoMsg');if(m)m.innerText='';renderPay();}}
async function useMyLocation(){if(!navigator.geolocation)return alert('GPS not available,
type address');navigator.geolocation.getCurrentPosition(async
p=>{deliveryLat=p.coords.latitude;deliveryLng=p.coords.longitude;try{let r=await
fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat='+deliveryLat+'&lon=
'+deliveryLng);let j=await r.json();let
inp=document.getElementById('addrManual');if(inp)inp.value=j.display_name||'';}catch(e){}
calcAddressFare();},()=>alert('Could not get location, type address')); }
async function calcAddressFare(){let addrEl=document.getElementById('addrManual');let
addr=addrEl?addrEl.value.trim():'';let
a=null;if(deliveryLat&&deliveryLng)a=[deliveryLat,deliveryLng];else if(addr&&typeof
geoSearch==='function'){try{a=await geoSearch(addr);}catch(e){}}if(!a)a=[9.93,8.89];let
hub=[9.8965,8.8583];let km=(typeof
distKm==='function')?distKm(hub,a):3;if(km<1)km=1.5;deliveryFare=Math.round(500+km*1
50);let
f=document.getElementById('addrFare');if(f)f.innerText='₦'+deliveryFare.toLocaleString();let
d=document.getElementById('addrDist');if(d)d.innerText=km.toFixed(1)+' km';if(typeof
makeMap==='function'){let
m=makeMap('addrMap',a[0],a[1]);if(m){try{L.marker(a).addTo(m).bindPopup('Delivery:
'+(addr||'You'));}catch(e){}}}renderPay();}
function confirmAddress(){let
addr=document.getElementById('addrManual').value.trim();if(!addr)return alert('Enter
delivery address or use
GPS');deliveryAddress=addr+(document.getElementById('addrLandmark').value?'
('+document.getElementById('addrLandmark').value+')':'');calcAddressFare();show('p-user-
pay');}
async function applyPromo(){let codeEl=document.getElementById('promoCode');let
code=(codeEl?codeEl.value:'').trim().toUpperCase();if(!code)return alert('Enter promo
code');let found=null;try{let r=await
fetch(SUPABASE_URL+"/rest/v1/mm_promo_codes?code=eq."+encodeURIComponent(code
)+"&is_active=eq.true&select=*",{headers});let d=await
r.json();if(d&&d[0])found=d[0];}catch(e){}if(!found){if(code==='MASMAT10')found={discount
_percent:10};else if(code==='MASMAT500')found={discount_amount:500};else
if(code==='FREEDEL')found={free_delivery:true};}let
msg=document.getElementById('promoMsg');if(!found){if(msg){msg.style.color='red';msg.in
nerText=' Invalid promo code';}return;}let itemsTotal=getCartTotal();let
fee=deliveryFare||settings.customer_delivery_fee;if(found.discount_percent)promoDiscoun
t=Math.round(itemsTotal*found.discount_percent/100);else
if(found.discount_amount)promoDiscount=Number(found.discount_amount);else
if(found.free_delivery)promoDiscount=fee;else
promoDiscount=0;promoCodeApplied=code;if(msg){msg.style.color='green';msg.innerText='
'+code+' applied: -'+fmt(promoDiscount);}renderPay();}
async function loadSettings(){try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_app_settings?select=*',{headers});let d=await
r.json();if(d&&d.length){d.forEach(s=>{if(s.setting_name==='vendor_commission')settings.ve
ndor_commission=Number(s.setting_value);if(s.setting_name==='min_vendor_withdrawal')
settings.min_vendor_withdrawal=Number(s.setting_value);if(s.setting_name==='customer_
delivery_fee')settings.customer_delivery_fee=Number(s.setting_value);if(s.setting_name===
'rider_fee')settings.rider_fee=Number(s.setting_value);});}}catch(e){}}
async function loadRealData(){await loadSettings();try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_vendors?select=*',{headers});if(r.ok){let d=await
r.json();if(Array.isArray(d))vendors=d.map(v=>({uuid:v.id,vendor_id:v.vendor_id,name:v.store
_name||v.owner_name||v.name||'Vendor',type:'Restaurant',rate:'-
',open:v.is_open!==false,menu:[]}));}}catch(e){}try{let rm=await
fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?select=*',{headers});if(rm.ok){let
dm=await rm.json();if(Array.isArray(dm)){dm.forEach(m=>{let
v=vendors.find(x=>x.uuid===m.vendor_id);if(v)v.menu.push({img:m.photo_url||' ',n:m.ite
m_name,d:m.description||'',p:Number(m.price||0),uuid:m.id,photo_url:m.photo_url||'',av
ailable:m.is_available!==false});});}}}catch(e){}try{let r2=await
fetch(SUPABASE_URL+'/rest/v1/mm_orders?select=*&order=created_at.desc&limit=100',{h
eaders});if(r2.ok){let d2=await r2.json();let itemsByOrder={};try{let ri=await
fetch(SUPABASE_URL+'/rest/v1/mm_order_items?select=*&limit=500',{headers});if(ri.ok){le
t di=await
ri.json();(di||[]).forEach(it=>{if(!itemsByOrder[it.order_id])itemsByOrder[it.order_id]=[];item
sByOrder[it.order_id].push(it.item_name+'
x'+(it.quantity||1));});}}catch(e){}if(Array.isArray(d2))vendorOrders=d2.map(o=>({id:o.order_
number||o.id,customer:o.customer_name||o.customer_email||'-
',items:(itemsByOrder[o.id]||[]).join(', ')||'-
',total:Number(o.total_amount||o.total||0),date:o.created_at||'-
',status:toUIStatus(o.order_status,o.rejected_by,o.rejection_reason,o.delivering),pay:o.paym
ent_status||'-',addr:o.delivery_address||'-',pickup:o.pickup_address||'-
',uuid:o.id,vendor_uuid:o.vendor_id,customer_id:o.customer_id,rider_id:o.rider_id,rider_lat
:o.rider_lat,rider_lng:o.rider_lng,pickup_lat:o.pickup_lat,pickup_lng:o.pickup_lng,delivery_l
at:o.delivery_lat,delivery_lng:o.delivery_lng,vendor_id_text:o.vendor_id,delivering:o.deliver
ing}));}}catch(e){}renderFinance('delivered');renderVendorHome();renderHistories();}
function renderHistories(){try{let
uh=document.getElementById('userOrderHistory');if(uh){let
list=vendorOrders.filter(o=>['delivered','cancelled','vendor_rejected'].includes(o.status)).slic
e(0,10);if(list.length)uh.innerHTML=list.map(o=>'<div
class="row"><span><b>#'+o.id+'</b><br><small>'+o.items+'</small></span><b>'+o.status.t
oUpperCase()+'</b></div>').join('');}let
rh=document.getElementById('riderOrderHistory');if(rh&&currentRider){let
list=vendorOrders.filter(o=>o.rider_id===currentRider.id&&['delivered','cancelled','vendor_r
ejected'].includes(o.status));rh.innerHTML=list.length?list.map(o=>'<div
class="row"><span><b>#'+o.id+'</b></span><b>'+o.status.toUpperCase()+'</b></div>').join
(''):'<div class="empty">No orders yet</div>';}}catch(e){}}
loadRealData();syncUserStatus();
async function patchOrder(uuid,patch,extraFilter){try{let
url=SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+uuid+(extraFilter||'');let r=await
fetch(url,{method:'PATCH',headers,body:JSON.stringify(patch)});if(!r.ok)return null;let
j=await r.json().catch(()=>[]);return j;}catch(e){return null;}}
async function setOrderStatus(newStatus,extra){if(!activeOrder||!activeOrder.uuid)return
false;let dbStatus=DB_STATUS[newStatus]||newStatus;let
patch=Object.assign({order_status:dbStatus},extra||{});if(newStatus==='preparing')patch.ac
cepted_at=new Date().toISOString();if(newStatus==='prepared')patch.prepared_at=new
Date().toISOString();if(newStatus==='pickedUp')patch.picked_up_at=new
Date().toISOString();if(newStatus==='delivered')patch.delivered_at=new
Date().toISOString();if(newStatus==='vendor_rejected'){patch.rejection_reason=(extra&&ext
ra.rejection_reason)||'vendor_rejected';patch.rejected_by='vendor';}if(newStatus==='delive
ring'){patch.delivering=true;}if(newStatus==='cancelled'&&!(extra&&extra.rejection_reason)
){patch.rejected_by=null;}let res=await
patchOrder(activeOrder.uuid,patch);if(!res||!res.length)return
false;orderStatus=newStatus;activeOrder.status=newStatus;if(newStatus==='delivering')activ
eOrder.delivering=true;if(['vendor_rejected','cancelled','delivered'].includes(newStatus))last
Order=Object.assign({},activeOrder);saveActive();let
v=vendorOrders.find(o=>o.uuid===activeOrder.uuid);if(v){v.status=newStatus;if(patch.rider_l
at)v.rider_lat=patch.rider_lat;}syncUserStatus();renderVendorCurrent();renderVendorHome(
);renderHistories();if(newStatus==='delivered'&&role==='user'&&!window._ratedForOrder){
window._ratedForOrder=activeOrder.id;setTimeout(()=>showRatingPopup(activeOrder),800)
;}return true;}
async function pollOrder(){if(!activeOrder||!activeOrder.uuid)return;try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_orders?id=eq.'+activeOrder.uuid+'&select=*',{headers})
;let d=await r.json();if(d&&d[0]){let
ui=toUIStatus(d[0].order_status,d[0].rejected_by,d[0].rejection_reason,d[0].delivering);orde
rStatus=ui;activeOrder.status=ui;activeOrder.delivering=d[0].delivering;activeOrder.rider_lat
=d[0].rider_lat;activeOrder.rider_lng=d[0].rider_lng;activeOrder.pickup_lat=d[0].pickup_lat;a
ctiveOrder.pickup_lng=d[0].pickup_lng;activeOrder.delivery_lat=d[0].delivery_lat;activeOrde
r.delivery_lng=d[0].delivery_lng;activeOrder.pickup=d[0].pickup_address;activeOrder.addr=d
[0].delivery_address;if(d[0].rider_id){activeOrder.rider_id=d[0].rider_id;if(!trackedRider||tra
ckedRider.id!==d[0].rider_id){try{let rr=await
fetch(SUPABASE_URL+'/rest/v1/mm_riders?id=eq.'+d[0].rider_id+'&select=*',{headers});let
rd=await
rr.json();if(rd&&rd[0])trackedRider={id:rd[0].id,full_name:rd[0].full_name||rd[0].name,staff_
id:rd[0].staff_id,profile_picture:rd[0].profile_picture||rd[0].photo_url||'',vehicle:rd[0].vehicl
e||''};}catch(e){}}}else{activeOrder.rider_id=null;if(orderStatus==='lookingForRider')trackedR
ider=null;}if(['vendor_rejected','cancelled','delivered'].includes(orderStatus))lastOrder=Obje
ct.assign({},activeOrder);saveActive();syncUserStatus();renderVendorCurrent();renderHistori
es();if(orderStatus==='delivered'&&role==='user'&&!window._ratedForOrder){window._rate
dForOrder=activeOrder.id;setTimeout(()=>showRatingPopup(activeOrder),800);}}}catch(e){}}
async function syncAll(){if(activeOrder&&activeOrder.uuid)await
pollOrder();if(role==='vendor'&&currentVendor)await loadRealData();if(role==='rider')await
refreshRiderRequestSilent();updateSyncDot();}
function updateSyncDot(){let
els=document.querySelectorAll('.syncDot');els.forEach(e=>{e.innerText='● Live • synced
'+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});});}
setInterval(syncAll,3000);
async function doRegister(){const
name=document.getElementById('regName').value.trim();const
email=document.getElementById('regEmail').value.trim();const
pass=document.getElementById('regPass').value;const
phoneVal=document.getElementById('regPhone').value.trim();if(!name||!email||!pass)retu
rn alert('Fill Full Name, Email and Password');try{const res=await
fetch(SUPABASE_URL+'/auth/v1/signup',{method:'POST',headers:headers,body:JSON.stringif
y({email:email,password:pass})});const j=await res.json();if(!res.ok)return
alert(j.msg||j.message||'Registration failed - email may already exist. Try Login.');let
authId=j.user&&j.user.id?j.user.id:null;try{await
fetch(SUPABASE_URL+'/rest/v1/mm_customers',{method:'POST',headers:headers,body:JSO
N.stringify({auth_user_id:authId,full_name:name,name:name,email:email,phone:phoneVal,
status:'active',is_active:true})});}catch(e){}alert('Registered! Now Login with same
email.');setMode('log');}catch(e){alert('Registration failed - check internet');}}
async function login(){if(role==='user'){const
email=document.getElementById('logEmail').value.trim();const
pass=document.getElementById('logPass').value;if(!email||!pass)return alert('Enter Email +
Password');try{const res=await
fetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers,body
:JSON.stringify({email:email,password:pass})});const j=await res.json();if(!res.ok)return
alert('Incorrect Email or Password. Please Register first.');const
nm=(j.user&&j.user.user_metadata&&j.user.user_metadata.full_name)||email;currentUser
={name:nm,email:email,auth_id:j.user.id};document.getElementById('homeName').innerTex
t=nm;document.getElementById('profileName').innerText=nm;document.getElementById('p
rofileEmail').innerText=email;try{let chk=await
fetch(SUPABASE_URL+'/rest/v1/mm_customers?auth_user_id=eq.'+currentUser.auth_id+'&s
elect=id',{headers});let arr=await chk.json();if(!arr||!arr.length){await
fetch(SUPABASE_URL+'/rest/v1/mm_customers',{method:'POST',headers,body:JSON.stringif
y({auth_user_id:currentUser.auth_id,full_name:nm,name:nm,email:email,status:'active',is_a
ctive:true})});}}catch(e){}await loadRealData();if(activeOrder&&activeOrder.uuid)await
pollOrder();document.getElementById('nav').style.display='flex';show('p-user-
home');return;}catch(e){return alert('Login failed - check internet');}}if(role==='rider'){const
id=document.getElementById('riderID').value.trim();const
pass=document.getElementById('riderPass').value;if(!id||!pass)return alert('Enter Staff ID +
Password from Admin');try{const r=await
fetch(SUPABASE_URL+"/rest/v1/mm_riders?staff_id=eq."+encodeURIComponent(id)+"&sele
ct=*",{headers});const arr=await r.json();if(!arr||!arr.length)return alert('Staff ID not found.
Ask Admin to create you.');currentRider=arr[0];}catch(e){return alert('Login failed');}const
nm=currentRider.full_name||currentRider.name||id;['riderCardName','riderProfileName'].f
orEach(x=>document.getElementById(x).innerText=nm);document.getElementById('riderSta
ffId').innerText=id;document.getElementById('riderProfileId').innerText=id;await
loadRiderRealData();await
refreshRiderRequest();document.getElementById('nav').style.display='flex';show('p-rider-
home');return;}if(role==='vendor'){const
id=document.getElementById('vendorID').value.trim();const
pass=document.getElementById('vendorPass').value;if(!id||!pass)return alert('Enter Vendor
ID + Password from Admin');try{const r=await
fetch(SUPABASE_URL+"/rest/v1/mm_vendors?vendor_id=eq."+encodeURIComponent(id)+"
&select=*",{headers});const arr=await r.json();if(!arr||!arr.length)return alert('Vendor ID not
found. Ask Admin to create you.');currentVendor=arr[0];}catch(e){return alert('Login
failed');}const
nm=currentVendor.store_name||currentVendor.owner_name||currentVendor.name||id;do
cument.getElementById('vendorHomeName').innerText=nm;document.getElementById('ven
dorProfileName').innerText=nm;document.getElementById('vendorProfileId').innerText=id;if
(document.getElementById('vEmail'))document.getElementById('vEmail').value=currentVen
dor.email||'';if(document.getElementById('vPhone'))document.getElementById('vPhone').va
lue=currentVendor.phone||'';if(document.getElementById('vAddr'))document.getElementBy
Id('vAddr').value=currentVendor.address||'';myOpen=currentVendor.is_open!==false;await
loadRealData();document.getElementById('nav').style.display='flex';show('p-vendor-
home');return;}}
async function forgotPass(){const email=prompt('Enter your registered
email:');if(!email)return;try{const r=await
fetch(SUPABASE_URL+'/auth/v1/recover',{method:'POST',headers,body:JSON.stringify({emai
l:email})});if(!r.ok)return alert('Could not send reset');alert('Reset link sent to
'+email);}catch(e){alert('Reset failed');}}
function renderShops(q){let
list=document.getElementById('shopList');if(!vendors.length){list.innerHTML='<div
class="empty">No vendors yet<br><small>Real vendors from Admin will appear
here</small></div>';return;}let
html='';vendors.forEach((v,i)=>{if(q&&!v.name.toLowerCase().includes(q.toLowerCase()))retu
rn;html+='<div class="row"
onclick="openMenu('+i+')"><span>'+v.name+'<br><small>'+v.type+'</small></span><span
class="'+(v.open?'open':'closed')+'">'+(v.open?' Open':'
Closed')+'</span></div>';});list.innerHTML=html||'<div class="empty">No results</div>';}
function doSearch(){renderShops(document.getElementById('searchBox').value);}
function openMenu(i){let
v=vendors[i];currentMenuVendor=v;document.getElementById('menuTitle').innerText=v.na
me.toUpperCase()+' MENU';document.getElementById('menuStatus').innerHTML='<span
class="'+(v.open?'open':'closed')+'">'+(v.open?' OPEN':'
CLOSED')+'</span><br><br>';let
h='';(v.menu||[]).forEach((m,idx)=>{if(m.available===false)return;let
imgHtml=m.photo_url?'<img src="'+m.photo_url+'" style="width:55px;height:55px;border-
radius:10px;object-fit:cover" onerror="this.style.display=\'none\'">':'<div
class="itemImg">'+(m.img||' ')+'</div>';h+='<div
class="item"><div>'+imgHtml+'</div><div
style="flex:1"><b>'+m.n+'</b><br><small>'+(m.d||'')+'</small><br><b>'+fmt(m.p)+'</b></d
iv><button type="button" class="addBtn" onclick="addToCart('+i+','+idx+')">+
ADD</button></div>';});document.getElementById('menuItems').innerHTML=h||'<div
class="empty">No items yet</div>';loadUserVendorReviews(v.uuid);show('p-user-menu');}
async function loadUserVendorReviews(vendorUuid){let
el=document.getElementById('userVendorReviews');if(!el)return;let list=[];try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_reviews?vendor_id=eq.'+vendorUuid+'&order=created
_at.desc&limit=20',{headers});if(r.ok)list=await
r.json();}catch(e){}if(!list.length)el.innerHTML='<div class="empty">No reviews yet — be the
first!</div>';else el.innerHTML=list.map(x=>'<div
class="row"><span><b>'+(x.customer_name||'Customer')+'</b><br><small>'+(x.comment|
|'')+'</small></span><b>'+' '.repeat(Math.max(1,Math.min(5,x.rating||5)))+'</b></div>').
join('');}
async function submitUserReview(){if(!currentMenuVendor)return alert('Open a vendor
shop first');let txt=document.getElementById('userReviewText').value.trim();if(!txt)return
alert('Write a comment first');let
stars=Number(document.getElementById('userReviewStars').value||5);let
name=currentUser?currentUser.name:'Customer';let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_reviews',{method:'POST',headers,body:JSON.stringify({
vendor_id:currentMenuVendor.uuid,customer_name:name,rating:stars,comment:txt})});if(!r.
ok)return alert('Could not post review — check mm_reviews table
exists');document.getElementById('userReviewText').value='';alert('Review posted! Thank
you ');loadUserVendorReviews(currentMenuVendor.uuid);loadVendorReviews();}
function addToCart(vi,mi){let item=vendors[vi].menu[mi];if(item.available===false)return
alert('This item is currently
unavailable');cart.push({name:item.n,price:Number(item.p)||0,img:item.photo_url||item.i
mg||' ',desc:item.d||'',store:vendors[vi].name,vendor_uuid:vendors[vi].uuid,photo_url:it
em.photo_url||''});updateCart();alert(item.n+' added to cart!');}
function
updateCart(){document.getElementById('cartCount').innerText=cart.length;document.query
SelectorAll('.cartCount2').forEach(e=>e.innerText=cart.length);renderCart();}
function renderCart(){let
el=document.getElementById('cartItems');if(!el)return;if(cart.length===0){el.innerHTML='<di
v class="empty">Your cart is
empty.</div>';document.getElementById('cartTotal').innerText='';}else{let
h='',total=0;cart.forEach((c,i)=>{total+=Number(c.price)||0;let
imgHtml=(c.photo_url&&c.photo_url.indexOf('data:')===0)?'<img src="'+c.photo_url+'"
style="width:50px;height:50px;border-radius:10px;object-fit:cover">':'<div
class="itemImg">'+c.img+'</div>';h+='<div class="item"><div>'+imgHtml+'</div><div
style="flex:1"><b>'+c.name+'</b><br><small>'+c.store+' •
'+c.desc+'</small><br><b>'+fmt(c.price)+'</b></div><button type="button" class="addBtn"
style="background:#aaa"
onclick="removeItem('+i+')">✕</button></div>';});el.innerHTML=h;document.getElementBy
Id('cartTotal').innerText='Total: '+fmt(total);}let
btn=document.getElementById('checkoutBtn');if(btn){btn.disabled=cart.length===0;btn.styl
e.opacity=cart.length===0?'0.4':'1';btn.innerText=cart.length===0?'Cart is empty - Add items
first':' Checkout → Address';}let
msg=document.getElementById('cartEmptyMsg');if(msg)msg.innerText=cart.length===0?'Yo
ur cart is empty. Add items to checkout.':'';}
function removeItem(i){cart.splice(i,1);updateCart();}
function compressImageFile(file,cb){let r=new FileReader();r.onload=function(ev){let
img=new Image();img.onload=function(){let max=800;let
w=img.width,h=img.height;if(w>max){h=h*max/w;w=max;}let
c=document.createElement('canvas');c.width=w;c.height=h;let
ctx=c.getContext('2d');ctx.drawImage(img,0,0,w,h);cb(c.toDataURL('image/jpeg',0.7));};img.s
rc=ev.target.result;};r.readAsDataURL(file);}
function previewProfilePhoto(e){let
f=e.target.files[0];if(!f)return;compressImageFile(f,function(data){profilePhotoData=data;doc
ument.getElementById('profilePreview').src=data;document.getElementById('profilePreview
').style.display='block';document.getElementById('profilePreviewIcon').style.display='none';d
ocument.getElementById('profileImg').src=data;document.getElementById('profileImg').styl
e.display='block';document.getElementById('profileImgIcon').style.display='none';localStora
ge.setItem('masmat_profile_photo',data);});}
async function saveProfile(){let n=document.getElementById('eName').value||'-';let
e=document.getElementById('eEmail').value||'-';let
p=document.getElementById('ePhone').value||'-';let
a=document.getElementById('eAddr').value||'-
';document.getElementById('profileName').innerText=n;document.getElementById('homeNa
me').innerText=n;document.getElementById('profileEmail').innerText=e;document.getEleme
ntById('profilePhone').innerText=p;document.getElementById('profileAddr').innerText=a;if(c
urrentUser&&currentUser.auth_id){try{await
fetch(SUPABASE_URL+'/rest/v1/mm_customers?auth_user_id=eq.'+currentUser.auth_id,{m
ethod:'PATCH',headers,body:JSON.stringify({full_name:n,phone:p,address:a,profile_picture:
profilePhotoData||null})});}catch(err){}}alert('Profile Saved!');show('p-user-profile');}
window.addEventListener('load',()=>{const
s=localStorage.getItem('masmat_profile_photo');if(s){profilePhotoData=s;const
pi=document.getElementById('profileImg');if(pi){pi.src=s;pi.style.display='block';document.g
etElementById('profileImgIcon').style.display='none';}}if(activeOrder&&activeOrder.uuid)syn
cAll();});
function toggleFaq(id){let
el=document.getElementById(id);if(!el)return;el.style.display=el.style.display==='block'?'non
e':'block';}
function
openLiveChat(){document.getElementById('liveChatBox').classList.remove('hide');alert('Live
Chat Started - Admin will join.');}
function sendChat(){let inp=document.getElementById('chatInput');let
msg=inp.value.trim();if(!msg)return;let
box=document.getElementById('chatMessages');box.innerHTML+='<div><b>You:</b>
'+msg+'</div>';inp.value='';setTimeout(()=>{box.innerHTML+='<div
style="color:#1a2f4a"><b>Admin:</b> Thanks, we received your message.</div>';},1200);}
function selectVehicle(v){selectedVehicle=v;alert(v+' Selected');}
function getCartTotal(){return cart.reduce((a,c)=>a+(Number(c.price)||0),0);}
function getFinalTotal(){let itemsTotal=getCartTotal();let
fee=deliveryFare||settings.customer_delivery_fee;let total=itemsTotal+fee-
promoDiscount;if(total<0)total=0;return {itemsTotal,fee,total};}
function renderPay(){let el=document.getElementById('paySummary');if(!el)return;let
{itemsTotal,fee,total}=getFinalTotal();let
ref=window._pendingOrderRef||genOrderRef();window._pendingOrderRef=ref;if(cart.length
===0){el.innerHTML='<div class="empty">No items in cart.</div>';}else{let
grouped=getGroupedCart();let h='<div class="row"><span>Order
Ref</span><b>'+ref+'</b></div>';grouped.forEach(g=>{h+='<div
class="row"><span>'+g.name+'
<b>x'+g.qty+'</b></span><b>'+fmt(g.price*g.qty)+'</b></div>';});el.innerHTML=h;}let
pt=document.getElementById('payTotal');if(pt)pt.innerText='Total to Pay: '+fmt(total);let
pb=document.getElementById('payBtnTotal');if(pb)pb.innerText=fmt(total);let
bd=document.getElementById('payBreakdown');if(bd)bd.innerHTML='<div
class="row"><span>Items Fee</span><b>'+fmt(itemsTotal)+'</b></div><div
class="row"><span>Delivery Fee</span><b>'+fmt(fee)+'</b></div>'+(promoDiscount?'<div
class="row"><span>Promo ('+promoCodeApplied+')</span><b style="color:green">-
'+fmt(promoDiscount)+'</b></div>':'')+'<div class="row addrRow"><span>Delivery
To</span><b class="addrVal">'+(deliveryAddress||'-
')+'</b></div>';window._payTotal=total;window._payFee=fee;}
function
selPay(el,m){payMethod=m;document.querySelectorAll('.payOpt').forEach(x=>x.classList.re
move('sel'));el.classList.add('sel');document.getElementById('payMsg').innerText='Selected:
'+m;}
async function payNow(){let {total}=getFinalTotal();if(cart.length===0)return alert('Cart is
empty');if(!deliveryAddress)return alert('Select delivery address first');if(payMethod==='Cash
on Delivery'){alert('Order placed - Pay '+fmt(total)+' cash to rider');finishOrder('Cash on
Delivery',total);return;}if(typeof PaystackPop==='undefined')return alert('Add Paystack
Public Key');let
h=PaystackPop.setup({key:PAYSTACK_PUBLIC_KEY,email:document.getElementById('logEmail
').value||'customer@masmat.ng',amount:total*100,currency:'NGN',ref:'MASMAT-
'+Date.now(),callback:function(res){alert('Payment Successful! Ref:
'+res.reference);finishOrder('Paystack -
'+res.reference,total);},onClose:function(){alert('Payment cancelled');}});h.openIframe();}
async function finishOrder(pay,total){let vendorUuid=cart[0]?cart[0].vendor_uuid:null;let
orderNum=window._pendingOrderRef||genOrderRef();window._pendingOrderRef=orderNu
m;try{let custId=null;if(currentUser&&currentUser.auth_id){let rc=await
fetch(SUPABASE_URL+'/rest/v1/mm_customers?auth_user_id=eq.'+currentUser.auth_id+'&s
elect=id',{headers});let arr=await rc.json();if(arr&&arr[0])custId=arr[0].id;}if(!custId){let
rc2=await
fetch(SUPABASE_URL+'/rest/v1/mm_customers',{method:'POST',headers,body:JSON.stringif
y({full_name:currentUser?currentUser.name:'Customer',email:currentUser?currentUser.ema
il:'',phone:''})});let j2=await rc2.json();if(j2&&j2.id)custId=j2.id;}if(custId&&vendorUuid){let
pickupAddr='';let v=vendors.find(x=>x.uuid===vendorUuid);if(v)pickupAddr=v.name;let
dropAddr=deliveryAddress||(document.getElementById('dropLoc')?document.getElementB
yId('dropLoc').value:'');let
pLat=null,pLng=null,dLat=deliveryLat,dLng=deliveryLng;try{if(typeof
geoSearch==='function'){let a=await
geoSearch(pickupAddr);if(a){pLat=a[0];pLng=a[1];}if(!dLat&&dropAddr){let b=await
geoSearch(dropAddr);if(b){dLat=b[0];dLng=b[1];}}}}catch(e){}let
fee=window._payFee||deliveryFare||settings.customer_delivery_fee;let
grouped=getGroupedCart();let ores=await
fetch(SUPABASE_URL+'/rest/v1/mm_orders',{method:'POST',headers,body:JSON.stringify({o
rder_number:orderNum,customer_id:custId,customer_name:currentUser?currentUser.nam
e:'Customer',customer_email:currentUser?currentUser.email:'',vendor_id:vendorUuid,delive
ry_address:dropAddr,pickup_address:pickupAddr,pickup_lat:pLat,pickup_lng:pLng,delivery_l
at:dLat,delivery_lng:dLng,subtotal:getCartTotal(),delivery_fee:fee,total_amount:total,promo
_code:promoCodeApplied||null,promo_discount:promoDiscount||0,order_status:'pending'
,payment_status:payMethod==='Cash on Delivery'?'pending':'paid'})});let oj=await
ores.json();let
orderId=oj&&oj.id?oj.id:(Array.isArray(oj)&&oj[0]?oj[0].id:null);if(orderId){for(let g of
grouped){await
fetch(SUPABASE_URL+'/rest/v1/mm_order_items',{method:'POST',headers,body:JSON.string
ify({order_id:orderId,item_name:g.name,quantity:g.qty,unit_price:g.price,line_total:g.price*
g.qty})});}activeOrder={status:'pending',id:orderNum,uuid:orderId,vendor_uuid:vendorUuid,
pickup:pickupAddr,addr:dropAddr,pickup_lat:pLat,pickup_lng:pLng,delivery_lat:dLat,delivery
_lng:dLng};orderStatus='pending';lastOrder=null;saveActive();}}}catch(e){console.error(e);}ca
rt=[];promoDiscount=0;promoCodeApplied='';window._pendingOrderRef=null;updateCart();i
f(!activeOrder||activeOrder.id!==orderNum)activeOrder={status:'pending',id:orderNum};ord
erStatus='pending';saveActive();syncUserStatus();await loadRealData();show('p-user-track');}
function confirmDelivery(){if(!activeOrder||!activeOrder.uuid){alert('Please complete
checkout first - no real order yet.');show('p-user-cart');return;}syncUserStatus();show('p-
user-track');}
function renderPromoSlide(){let
el=document.getElementById('homePromos');if(!el)return;if(!promoSlides.length){el.innerH
TML='<div class="card"><b>YOU SHOP. WE DELIVER.</b><br><small>From Stores &
Restaurants Straight To Your Door</small><br><br><button type="button" class="btn btnO"
onclick="show(\'p-user-shop\')">Order Your Delivery Today →</button></div>';return;}let
p=promoSlides[promoSlideIdx%promoSlides.length];let
imgHtml=(p.image_url&&p.image_url.trim())?'<img src="'+p.image_url+'"
onerror="this.style.display=\'none\'" alt="">':'';el.innerHTML='<div class="card
promoCard"><div class="promoText"><b>'+(p.title||'YOU SHOP. WE
DELIVER.')+'</b><br><small>'+(p.subtitle||'')+'</small></div>'+imgHtml+'<div
style="padding:12px"><button type="button" class="btn btnO" onclick="show(\'p-user-
shop\')">'+(p.cta||'Order Your Delivery Today')+'
→</button></div>'+(promoSlides.length>1?'<div style="text-align:center;padding-
bottom:10px;font-size:18px;letter-spacing:4px">'+promoSlides.map((_,i)=>'<span
style="color:'+(i===promoSlideIdx?'#f58220':'#ddd')+'">●</span>').join('')+'</div>':'')+'</div
>';}
async function loadPromos(){let
el=document.getElementById('homePromos');if(!el)return;try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_promos?is_active=eq.true&order=created_at.desc&lim
it=10',{headers});if(r.ok)promoSlides=await
r.json();}catch(e){}promoSlideIdx=0;renderPromoSlide();if(promoSlideTimer)clearInterval(pro
moSlideTimer);if(promoSlides.length>1){promoSlideTimer=setInterval(()=>{promoSlideIdx=(
promoSlideIdx+1)%promoSlides.length;renderPromoSlide();},5000);}}
function showRatingPopup(order){pendingRatingOrder=order;let
refEl=document.getElementById('rateOrderRef');if(refEl)refEl.innerText=order.id||order.orde
r_number||'—';show('p-user-rate');}
function skipRating(){pendingRatingOrder=null;show('p-user-home');}
async function submitRating(){if(!pendingRatingOrder)return alert('No order to rate');let
rStars=Number(document.getElementById('rateRiderStars').value||5);let
vStars=Number(document.getElementById('rateVendorStars').value||5);let
comment=document.getElementById('rateComment').value.trim();try{await
fetch(SUPABASE_URL+'/rest/v1/mm_ratings',{method:'POST',headers,body:JSON.stringify({o
rder_id:pendingRatingOrder.uuid||null,order_number:pendingRatingOrder.id,vendor_id:pe
ndingRatingOrder.vendor_uuid||null,rider_id:pendingRatingOrder.rider_id||null,customer_
name:currentUser?currentUser.name:'Customer',rider_rating:rStars,vendor_rating:vStars,co
mment:comment})});if(pendingRatingOrder.vendor_uuid)await
fetch(SUPABASE_URL+'/rest/v1/mm_reviews',{method:'POST',headers,body:JSON.stringify({
vendor_id:pendingRatingOrder.vendor_uuid,customer_name:currentUser?currentUser.nam
e:'Customer',rating:vStars,comment:comment||('Rider '+rStars+' • Vendor
'+vStars+' ')})});}catch(e){}alert('Thank you! Rating sent to Admin
');pendingRatingOrder=null;document.getElementById('rateComment').value='';show('p-
user-home');}
function openVendorAdd(){cancelEdit();show('p-vendor-add');}
function previewVendorItemPhoto(e){let
f=e.target.files[0];if(!f)return;compressImageFile(f,function(data){vendorItemPhotoData=dat
a;let
img=document.getElementById('vItemPhotoPreview');if(img){img.src=data;img.style.display
='block';}let ic=document.getElementById('vItemPhotoIcon');if(ic)ic.style.display='none';});}
async function addVendorItem(){let n=document.getElementById('vName').value.trim();let
d=document.getElementById('vDesc').value.trim();let
pr=document.getElementById('vPrice').value;let
idx=document.getElementById('editIdx').value;if(!n||!pr)return alert('Enter Item Name and
Price');if(!currentVendor)return alert('Login as Vendor first');let
myVendor=vendors.find(v=>v.uuid===currentVendor.id)||vendors[0];let
photo=vendorItemPhotoData||'';if(idx!=='-1'){let old=myVendor.menu[Number(idx)];try{let
rr=await
fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?id=eq.'+old.uuid,{method:'PATCH',header
s,body:JSON.stringify({item_name:n,description:d,price:Number(pr),photo_url:photo||old.p
hoto_url||null})});if(!rr.ok){alert('Update failed: '+await
rr.text());return;}}catch(e){}myVendor.menu[Number(idx)]={img:photo||old.img||' ',n:n,d
:d||'',p:Number(pr),uuid:old.uuid,photo_url:photo||old.photo_url||'',available:old.availabl
e!==false};alert(n+' updated!');cancelEdit();renderVendorMenuPage();show('p-vendor-
menu-page');return;}let
body={vendor_id:currentVendor.id,item_name:n,description:d,price:Number(pr),photo_url:
photo||null,is_available:true};let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_menu_items',{method:'POST',headers,body:JSON.strin
gify(body)});let j=await r.json().catch(()=>({}));if(!r.ok){alert('Add
failed:\n'+JSON.stringify(j));return;}myVendor.menu.push({img:photo||' ',n:n,d:d||'',p:Nu
mber(pr),uuid:j.id||null,photo_url:photo||'',available:true});alert(n+'
added!');cancelEdit();await loadRealData();renderVendorMenuPage();show('p-vendor-menu-
page');}
function editVendorItem(i){let
myVendor=currentVendor?vendors.find(v=>v.uuid===currentVendor.id):vendors[0];let
m=myVendor.menu[i];document.getElementById('vName').value=m.n;document.getElemen
tById('vDesc').value=m.d;document.getElementById('vPrice').value=m.p;document.getEleme
ntById('editIdx').value=i;vendorItemPhotoData=m.photo_url||'';let
img=document.getElementById('vItemPhotoPreview');if(vendorItemPhotoData){img.src=ven
dorItemPhotoData;img.style.display='block';document.getElementById('vItemPhotoIcon').st
yle.display='none';}else{if(img)img.style.display='none';document.getElementById('vItemPh
otoIcon').style.display='flex';}document.getElementById('vSaveBtn').innerText='Save
Changes';document.getElementById('vCancelBtn').style.display='block';show('p-vendor-
add');}
function cancelEdit(){let n=document.getElementById('vName');if(n)n.value='';let
d=document.getElementById('vDesc');if(d)d.value='';let
p=document.getElementById('vPrice');if(p)p.value='';let
e=document.getElementById('editIdx');if(e)e.value='-1';vendorItemPhotoData='';let
img=document.getElementById('vItemPhotoPreview');if(img)img.style.display='none';let
ic=document.getElementById('vItemPhotoIcon');if(ic)ic.style.display='flex';let
b=document.getElementById('vSaveBtn');if(b)b.innerText='+ Add Item to Menu';let
c=document.getElementById('vCancelBtn');if(c)c.style.display='none';}
async function deleteVendorItem(i){let
myVendor=currentVendor?vendors.find(v=>v.uuid===currentVendor.id):vendors[0];if(!confir
m('Delete '+myVendor.menu[i].n+'?'))return;let old=myVendor.menu[i];if(old.uuid){try{await
fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?id=eq.'+old.uuid,{method:'DELETE',heade
rs});}catch(e){}}myVendor.menu.splice(i,1);renderVendorMenuPage();}
async function toggleItemAvailable(i){let
myVendor=currentVendor?vendors.find(v=>v.uuid===currentVendor.id):vendors[0];let
m=myVendor.menu[i];let next=!(m.available!==false);m.available=next;if(m.uuid){try{await
fetch(SUPABASE_URL+'/rest/v1/mm_menu_items?id=eq.'+m.uuid,{method:'PATCH',headers,
body:JSON.stringify({is_available:next})});}catch(e){}}renderVendorMenuPage();}
function renderVendorMenu(){renderVendorMenuPage();}
function renderVendorMenuPage(){let
el=document.getElementById('vendorMenuList');if(!el)return;let
myVendor=currentVendor?vendors.find(v=>v.uuid===currentVendor.id):vendors[0];let
menu=myVendor?myVendor.menu:[];if(!menu.length)el.innerHTML='<div class="empty">No
items yet - add your first real item above</div>';else{let h='';menu.forEach((m,i)=>{let
avail=m.available!==false;let imgHtml=m.photo_url?'<img src="'+m.photo_url+'"
style="width:50px;height:50px;border-radius:10px;object-fit:cover"
onerror="this.style.display=\'none\'">':'<div
class="itemImg">'+(m.img||' ')+'</div>';h+='<div
class="item"><div>'+imgHtml+'</div><div style="flex:1"><b>'+m.n+'</b> <span style="font-
size:11px;color:'+(avail?'green':'red')+'">●
'+(avail?'Available':'Unavailable')+'</span><br><small>'+m.d+'</small><br><b>'+fmt(m.p)+'
</b></div><div style="display:flex;flex-direction:column;gap:6px"><button type="button"
class="badge" onclick="editVendorItem('+i+')">Edit</button><button type="button"
class="badge" style="background:'+(avail?'#00aa55':'#aaa')+'"
onclick="toggleItemAvailable('+i+')">'+(avail?' Available':'
Unavailable')+'</button><button type="button" class="badge" style="background:#e74c3c"
onclick="deleteVendorItem('+i+')">Delete</button></div></div>';});el.innerHTML=h;}let
cnt=document.getElementById('vendorMenuCount');if(cnt)cnt.innerText=(menu.length||0)+
' items';let
cnt2=document.getElementById('vendorMenuCount2');if(cnt2)cnt2.innerText=(menu.length
||0)+' items';}
async function loadVendorReviews(){let
el=document.getElementById('vendorReviewsList');if(!el)return;let
list=[];try{if(currentVendor){let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_reviews?vendor_id=eq.'+currentVendor.id+'&order=cre
ated_at.desc',{headers});if(r.ok)list=await
r.json();}}catch(e){}if(!list.length){el.innerHTML='<div class="empty">No reviews
yet<br><small>Customer reviews will appear
here</small></div>';}else{el.innerHTML=list.map(x=>'<div
class="row"><span><b>'+(x.customer_name||'Customer')+'</b><br><small>'+(x.comment|
|'')+'</small></span><b>'+' '.repeat(Math.max(1,Math.min(5,x.rating||5)))+'</b></div>').
join('');}let c=document.getElementById('vendorReviewCount');if(c)c.innerText=list.length;}
function filterVendorHistory(f){['all','pending','transit','delivered'].forEach(x=>{let
e=document.getElementById('htab-'+x);if(e)e.classList.toggle('on',x===f);});let
l=document.getElementById('vendorHistoryList');if(!l)return;let
mine=currentVendor?vendorOrders.filter(o=>o.vendor_uuid===currentVendor.id):vendorOr
ders;let
fl=f==='all'?mine:mine.filter(o=>(f==='pending'&&['pending','preparing','prepared'].includes(
o.status))||(f==='transit'&&['pickedUp','delivering','lookingForRider','riderAssigned'].include
s(o.status))||(f==='delivered'&&o.status==='delivered'));if(!fl.length){l.innerHTML='<div
class="empty">No Orders Yet</div>';return;}l.innerHTML=fl.map(o=>{let
isDel=o.status==='delivered';return '<div class="row"
style="'+(isDel?'background:#e8fbe8;border-left:4px solid #00aa55;':'')+'"
onclick="selectVendorOrder(\''+o.uuid+'\')"><span><b>#'+o.id+' -
'+o.customer+'</b><br><small>'+o.items+' • '+o.status.toUpperCase()+'</small></span><b
style="color:'+(isDel?'#00aa55':'#1a2f4a')+'">'+fmt(o.total)+'
'+(isDel?' ':'')+'</b></div>';}).join('');}
function renderVendorHome(){let
mine=currentVendor?vendorOrders.filter(o=>o.vendor_uuid===currentVendor.id):vendorOr
ders;let pending=mine.filter(o=>o.status==='pending');let
cnt=document.getElementById('vendorNewCount');if(cnt)cnt.innerText=pending.length;let
box=document.getElementById('vendorNewOrder');if(box){if(!pending.length)box.innerHTM
L='<div class="empty">No new orders yet</div>';else box.innerHTML=pending.map(o=>'<div
class="row" onclick="selectVendorOrder(\''+o.uuid+'\')"><span><b>#'+o.id+' -
'+o.customer+'</b><br><small>'+o.items+'</small></span><b>'+fmt(o.total)+'</b></div>').j
oin('');}let today=mine.filter(o=>(o.date||'').slice(0,10)===new
Date().toISOString().slice(0,10));let
to=document.getElementById('vendorTodayOrders');if(to)to.innerText=today.length;let
tr=document.getElementById('vendorTodayRev');if(tr)tr.innerText=fmt(today.reduce((a,o)=>
a+Number(o.total||0),0));if(!activeOrder||['delivered','cancelled','vendor_rejected'].include
s(activeOrder.status)){let
cur=mine.find(o=>['pending','preparing','prepared','lookingForRider','riderAssigned','picked
Up','delivering'].includes(o.status));if(cur){activeOrder={status:cur.status,id:cur.id,uuid:cur.uu
id,vendor_uuid:cur.vendor_uuid,pickup:cur.pickup,addr:cur.addr,pickup_lat:cur.pickup_lat,pi
ckup_lng:cur.pickup_lng,delivery_lat:cur.delivery_lat,delivery_lng:cur.delivery_lng};orderStat
us=cur.status;saveActive();}}renderVendorCurrent();}
function renderVendorCurrent(){let
cur=activeOrder?vendorOrders.find(o=>o.uuid===activeOrder.uuid):null;let
box=document.getElementById('vendorCurrentOrder');let
st=document.getElementById('vendorOrderStatus');let
a=document.getElementById('vendorAcceptBtn'),rj=document.getElementById('vendorReje
ctBtn'),p=document.getElementById('vendorPreparedBtn'),r=document.getElementById('ve
ndorRequestRiderBtn');if(a)a.style.display='none';if(rj)rj.style.display='none';if(p)p.style.displ
ay='none';if(r)r.style.display='none';let
sb=document.getElementById('searchRiderBox');if(sb)sb.classList.add('hide');let
vmw=document.getElementById('vendorLiveMapWrap');if(!cur||['delivered','cancelled','ven
dor_rejected'].includes(cur.status)){if(box)box.innerHTML='<div class="empty">No active
order</div>';if(st)st.innerText='No
order';if(vmw)vmw.style.display='none';return;}if(box)box.innerHTML='<div><b>#'+cur.id+' -
'+cur.customer+'</b><br><small>'+cur.items+' •
'+fmt(cur.total)+'</small><br><small>Pickup: '+cur.pickup+'<br>Drop:
'+cur.addr+'</small></div>';let label={pending:'PENDING — Waiting for
Vendor',preparing:'PREPARING',prepared:'PREPARED',lookingForRider:'SEARCHING FOR
RIDER',riderAssigned:'RIDER ASSIGNED - Rider going to pickup',pickedUp:'PICKED
UP',delivering:'DELIVERING',delivered:'DELIVERED',vendor_rejected:'VENDOR
REJECTED',cancelled:'CANCELLED'};if(st)st.innerText=label[cur.status]||cur.status.toUpperCa
se();if(cur.status==='pending'){if(a)a.style.display='block';if(rj)rj.style.display='block';}if(cur.st
atus==='preparing'&&p)p.style.display='block';if(cur.status==='prepared'&&r)r.style.display='
block';if(cur.status==='lookingForRider'&&sb)sb.classList.remove('hide');if(vmw){let
showMap=['lookingForRider','riderAssigned'].includes(cur.status);vmw.style.display=showM
ap?'block':'none';if(showMap){setTimeout(()=>{try{let
m=makeMap('vendorLiveMap',cur.pickup_lat||9.8965,cur.pickup_lng||8.8583);if(m){if(cur.p
ickup_lat)L.marker([cur.pickup_lat,cur.pickup_lng]).addTo(m).bindPopup('Pickup - Your
Store');if(cur.rider_lat)L.marker([cur.rider_lat,cur.rider_lng]).addTo(m).bindPopup('Rider
Live');}}catch(e){}},300);let
ri=document.getElementById('vendorRiderInfo');if(ri)ri.innerHTML=cur.rider_id?'<b>Rider
Assigned</b><br><small>Rider ID: '+cur.rider_id+'</small>':'<b>Searching for
Rider...</b><br><small>Nearby online riders will see this request</small>';}}}
function selectVendorOrder(uuid){let
o=vendorOrders.find(x=>x.uuid===uuid);if(!o)return;activeOrder={status:o.status,id:o.id,uui
d:o.uuid,vendor_uuid:o.vendor_uuid,pickup:o.pickup,addr:o.addr,pickup_lat:o.pickup_lat,pi
ckup_lng:o.pickup_lng,delivery_lat:o.delivery_lat,delivery_lng:o.delivery_lng,rider_id:o.rider
_id,rider_lat:o.rider_lat,rider_lng:o.rider_lng};orderStatus=o.status;saveActive();renderVend
orCurrent();syncUserStatus();}
async function toggleOpen(){myOpen=!myOpen;let
s=document.getElementById('myStatus');if(s){s.innerText=myOpen?'OPEN':'CLOSED';s.classN
ame=myOpen?'open':'closed';}let
sub=document.getElementById('myStatusSub');if(sub)sub.innerText=myOpen?'Accepting
live customer orders':'Store is closed - not receiving orders';let
b=document.getElementById('toggleBtn');if(b){b.innerText=myOpen?' CLOSE STORE':'
OPEN STORE';b.style.background=myOpen?'#e74c3c':'#00aa55';}if(currentVendor){try{await
fetch(SUPABASE_URL+'/rest/v1/mm_vendors?id=eq.'+currentVendor.id,{method:'PATCH',he
aders,body:JSON.stringify({is_open:myOpen})});}catch(e){}}}
function toggleWallet(){let
el=document.getElementById('riderWalletBalance');if(!el)return;el.innerText=el.innerText.inc
ludes('•')?fmt(riderWallet.earnings):'₦ ••••••';}
async function loadRiderRealData(){if(!currentRider)return;try{let r=await
fetch(SUPABASE_URL+"/rest/v1/mm_wallets?rider_id=eq."+currentRider.id+"&select=*",{he
aders});if(r.ok){let d=await
r.json();if(d&&d[0]){riderWallet.earnings=Number(d[0].total_earnings||0);document.getEle
mentById('riderWalletBalance').innerText=fmt(riderWallet.earnings);document.getElementB
yId('riderTotalEarnings').innerText=fmt(riderWallet.earnings);}}}catch(e){}try{let r2=await
fetch(SUPABASE_URL+"/rest/v1/mm_orders?rider_id=eq."+currentRider.id+"&order_status=
eq.delivered&select=id",{headers});if(r2.ok){let d2=await
r2.json();riderWallet.trips=d2.length;document.getElementById('riderTrips').innerText=d2.le
ngth;document.getElementById('riderTotalTrips').innerText=d2.length;document.getElement
ById('riderEarningsToday').innerText=fmt(riderWallet.earnings);}}catch(e){}}
async function cancelOrder(){if(!activeOrder||!orderStatus)return alert('No active
order');if(!CANCELLABLE.includes(orderStatus))return alert('Too late to cancel — Rider
already picked up. Contact Support.');if(!confirm('Cancel this order?'))return;let ok=await
setOrderStatus('cancelled');if(!ok)return alert('Cancel failed - check internet, try
again');alert('Order cancelled');show('p-user-home');}
function syncUserStatus(){let
s=document.getElementById('liveStatus'),sub=document.getElementById('liveSub'),home=d
ocument.getElementById('homeOrderStatus'),homeId=document.getElementById('homeOr
derId'),emptyEl=document.getElementById('trackEmpty'),liveEl=document.getElementById('
trackLiveBox');let
isTerminal=['delivered','cancelled','vendor_rejected'].includes(orderStatus);let
has=!!activeOrder&&!isTerminal;let
showTerminal=!!activeOrder&&isTerminal&&!!lastOrder;let
homeCard=document.getElementById('homeTrackCard');let
homeBtn=document.getElementById('homeTrackBtn');let
hasActive=!!activeOrder&&!['delivered','cancelled','vendor_rejected'].includes(orderStatus);
if(homeCard)homeCard.style.display=hasActive?'block':'none';if(homeBtn){homeBtn.disable
d=!hasActive;homeBtn.style.opacity=hasActive?'1':'0.4';homeBtn.style.pointerEvents=hasAc
tive?'auto':'none';}if(emptyEl){if(showTerminal){emptyEl.classList.remove('hide');let
t=document.getElementById('trackEmptyTitle');if(t)t.innerText=orderStatus==='cancelled'?'
Order Cancelled':orderStatus==='vendor_rejected'?' ORDER REJECTED BY
VENDOR':' Order Delivered';let
st=document.getElementById('trackEmptySub');if(st)st.innerText=orderStatus==='vendor_rej
ected'?'Vendor rejected this order. Tap ORDER AGAIN
below.':orderStatus==='cancelled'?'Vendor / you cancelled this order. Place a new
order.':'Your order has arrived. Enjoy!';let
oa=document.getElementById('orderAgainEmptyBtn');if(oa)oa.style.display=orderStatus==='
vendor_rejected'?'block':'none';}else{emptyEl.classList.toggle('hide',has);}}if(liveEl)liveEl.clas
sList.toggle('hide',!has);let
oa2=document.getElementById('orderAgainBtn');if(oa2)oa2.style.display=orderStatus==='ve
ndor_rejected'?'block':'none';if(!activeOrder){if(s)s.innerText=' No active order
yet';if(sub)sub.innerText='Place an order to start tracking';if(home)home.innerText=' No
active order yet';if(homeId)homeId.innerText='—';let
mw=document.getElementById('trackMapWrap');if(mw)mw.style.display='none';let
rb=document.getElementById('riderCardBox');if(rb)rb.style.display='none';let
dc=document.getElementById('riderDetailsCard');if(dc)dc.style.display='none';return;}if(hom
eId)homeId.innerText=activeOrder.id||'LIVE';let
tid=document.getElementById('trackOrderId');if(tid)tid.innerText=activeOrder.id||'LIVE';let
map={pending:' Waiting for Vendor to Accept',waiting:' Waiting for Vendor to
Accept',preparing:' Vendor Accepted — Vendor is preparing your order',prepared:'
Prepared — Waiting for Rider',lookingForRider:' Searching for Rider...',riderAssigned:'
Rider Assigned - Rider on the way to pickup',pickedUp:' Picked Up - Rider on the way to
you',delivering:' Delivering - Rider coming to you',delivered:' Delivered -
Enjoy!',cancelled:' Cancelled',vendor_rejected:' ORDER REJECTED BY
VENDOR'};if(s)s.innerText=map[orderStatus]||orderStatus;if(sub){if(orderStatus==='pending'
)sub.innerText='Waiting for vendor to accept or
reject.';if(orderStatus==='lookingForRider')sub.innerText='Vendor requested a rider. Finding
nearest online rider.';if(orderStatus==='preparing')sub.innerText='Vendor is
preparing.';if(orderStatus==='prepared')sub.innerText='Vendor finished preparing. Waiting
for rider.';if(orderStatus==='pickedUp')sub.innerText='Assigned rider picked up your
order.';if(orderStatus==='delivering')sub.innerText='Rider is on live map to your
location.';if(orderStatus==='delivered')sub.innerText='Your order has
arrived.';if(orderStatus==='vendor_rejected')sub.innerText='Vendor rejected. Tap ORDER
AGAIN to try again or choose another
vendor.';if(orderStatus==='cancelled')sub.innerText='This order was rejected /
cancelled.';}if(home&&s)home.innerText=s.innerText;let
uh=document.getElementById('userOrderHistory');if(uh&&activeOrder)uh.innerHTML='<div
class="row"><span><b>#'+activeOrder.id+'</b></span><b>'+(map[orderStatus]||orderStatu
s)+'</b></div>';let canBtn=document.getElementById('cancelOrderBtn');if(canBtn){let
can=CANCELLABLE.includes(orderStatus);canBtn.style.opacity=can?'1':'0.4';canBtn.innerText
=can?'Cancel Order':'Cannot Cancel — Rider Picked Up';}let
hint=document.getElementById('cancelHint');if(hint)hint.innerText=CANCELLABLE.includes(o
rderStatus)?'You can cancel before Rider picks up.':'Too late to cancel — Rider already picked
up.';let
showMap=['lookingForRider','riderAssigned','pickedUp','delivering'].includes(orderStatus);le
t
mw=document.getElementById('trackMapWrap');if(mw)mw.style.display=showMap?'block':'
none';let
lm=document.getElementById('loadMapBtn');if(lm)lm.style.display=showMap?'block':'none'
;let
et=document.getElementById('trackEtaRow');if(et)et.style.display=showMap?'block':'none';l
et showRider=['riderAssigned','pickedUp','delivering'].includes(orderStatus);let
rb=document.getElementById('riderCardBox');if(rb)rb.style.display=showRider?'flex':'none';l
et
dc=document.getElementById('riderDetailsCard');if(dc)dc.style.display=showRider?'block':'n
one';let
cb=document.getElementById('callRiderBtn');if(cb)cb.style.display=showRider?'block':'none'
;let riderToShow=trackedRider||currentRider;if(showRider&&riderToShow){let
n=riderToShow.full_name||'—';['trackRiderName','trackRiderName2'].forEach(id=>{let
e=document.getElementById(id);if(e)e.innerText=n;});let
vid=document.getElementById('trackRiderId');if(vid)vid.innerText=riderToShow.staff_id||'—
';let
veh=document.getElementById('trackRiderVehicle');if(veh)veh.innerText=riderToShow.vehicl
e||'—';let
veh2=document.getElementById('trackRiderVehicle2');if(veh2)veh2.innerText=riderToShow.v
ehicle||'—';let ph=document.getElementById('trackRiderPhoto');let
phI=document.getElementById('trackRiderPhotoIcon');if(riderToShow.profile_picture&&ph){
ph.src=riderToShow.profile_picture;ph.style.display='block';if(phI)phI.style.display='none';}}if
(orderStatus==='lookingForRider'){let
e=document.getElementById('trackRiderName');if(e)e.innerText='Searching for rider...';}}
async function vendorAccept(){if(!activeOrder)return alert('No pending order to accept');let
ok=await setOrderStatus('preparing');if(!ok)return alert('Accept failed - check
internet');alert('Order Accepted — Status now: PREPARING');}
async function vendorReject(){if(!activeOrder)return alert('No pending order');let
reason=prompt('Why reject? (optional) e.g. Out of
stock');if(reason===null)return;if(!confirm('Reject this order? Customer will see ORDER
REJECTED.'))return;let ok=await
setOrderStatus('vendor_rejected',{rejection_reason:reason||'vendor_rejected'});if(!ok)retur
n alert('Reject failed - check internet');alert('Order
Rejected');activeOrder=null;orderStatus=null;trackedRider=null;saveActive();renderVendorC
urrent();renderVendorHome();syncUserStatus();}
async function vendorPrepared(){if(!activeOrder)return alert('No order in preparation');let
ok=await setOrderStatus('prepared');if(!ok)return alert('Failed - check
internet');alert('Marked Prepared — Now Request Rider');}
function vendorPreparing(){vendorPrepared();}
function vendorReady(){vendorPrepared();}
async function requestRiderForPickup(){if(!activeOrder)return alert('No prepared order');let
ok=await setOrderStatus('lookingForRider');if(!ok)return alert('Failed - check
internet');try{let rr=await
fetch(SUPABASE_URL+'/rest/v1/mm_riders?select=id',{headers});let riders=await
rr.json();if(Array.isArray(riders)){for(let r of riders){await
fetch(SUPABASE_URL+'/rest/v1/mm_rider_requests',{method:'POST',headers,body:JSON.stri
ngify({order_id:activeOrder.uuid,rider_id:r.id,request_status:'pending'})});}}}catch(e){}liveRe
quest={id:activeOrder.id,from:'Vendor',items:activeOrder.items||'Food
Order',status:'waiting'};alert('Rider Request Sent! Searching for nearby
riders.');refreshRiderRequest();let
c=document.getElementById('riderNewCount');if(c)c.innerText='1 New';}
function fillRiderReqUI(o){try{let
det=document.getElementById('riderReqDetails');if(det)det.style.display='block';let
pu=document.getElementById('riderReqPickup');if(pu)pu.innerText=o.pickup||'-';let
dr=document.getElementById('riderReqDrop');if(dr)dr.innerText=o.addr||'-';let
vv=document.getElementById('riderReqVendor');if(vv){let
v=vendors.find(x=>x.uuid===o.vendor_uuid);vv.innerText=(v&&v.vendor_id)||o.vendor_uuid
||'—';}let tt=document.getElementById('riderReqTotal');if(tt)tt.innerText=fmt(o.total);let
pu2=document.getElementById('riderPickupAddr');if(pu2)pu2.innerText=o.pickup||'-';let
dr2=document.getElementById('riderDropAddr');if(dr2)dr2.innerText=o.addr||'-';let
vv2=document.getElementById('riderPickupVendor');if(vv2){let
v=vendors.find(x=>x.uuid===o.vendor_uuid);vv2.innerText=(v&&v.vendor_id)||o.vendor_uui
d||'—';}let
pu3=document.getElementById('riderDeliverPickup');if(pu3)pu3.innerText=o.pickup||'-';let
dr3=document.getElementById('riderDeliverDrop');if(dr3)dr3.innerText=o.addr||'-';let
vv3=document.getElementById('riderDeliverVendor');if(vv3){let
v=vendors.find(x=>x.uuid===o.vendor_uuid);vv3.innerText=(v&&v.vendor_id)||o.vendor_uui
d||'—';}setTimeout(()=>{try{if(o.pickup_lat&&typeof makeMap==='function'){let
m=makeMap('riderReqMap',o.pickup_lat,o.pickup_lng);if(m){L.marker([o.pickup_lat,o.picku
p_lng]).addTo(m).bindPopup('Pickup');if(o.delivery_lat)L.marker([o.delivery_lat,o.delivery_ln
g]).addTo(m).bindPopup('Drop-off');}}}catch(e){}},300);}catch(e){}}
async function refreshRiderRequestSilent(){try{let r=await
fetch(SUPABASE_URL+'/rest/v1/mm_orders?select=*&order_status=eq.searching_rider&ord
er=created_at.desc',{headers});if(!r.ok)return;let d=await r.json();let
c=document.getElementById('riderNewCount');if(c)c.innerText=(d||[]).length+' New';let
body=document.getElementById('riderReqBody');if(!body)return;if(!d||!d.length){if(!docum
ent.getElementById('p-rider-request').classList.contains('hide'))body.innerHTML='<div
class="empty">No live requests yet — new real orders will appear here</div>';return;}let
o=d[0];let
mapped={id:o.order_number||o.id,uuid:o.id,pickup:o.pickup_address,addr:o.delivery_addr
ess,vendor_uuid:o.vendor_id,total:o.total_amount,pickup_lat:o.pickup_lat,pickup_lng:o.pick
up_lng,delivery_lat:o.delivery_lat,delivery_lng:o.delivery_lng};liveRequest=mapped;if(!docu
ment.getElementById('p-rider-
request').classList.contains('hide')){body.innerHTML='<div><b>#'+o.order_number+'</b><br
>Vendor • '+fmt(o.total_amount||0)+'<br><small>Pickup:
'+(o.pickup_address||'Vendor')+'<br>Drop:
'+(o.delivery_address||'')+'</small><br><small>Status: Waiting for
you</small></div>';fillRiderReqUI(mapped);}}catch(e){}}
async function refreshRiderRequest(){let
body=document.getElementById('riderReqBody');let
acc=document.getElementById('riderAcceptBtn');let
rej=document.getElementById('riderRejectBtn');if(!body)return;await loadRealData();let
waiting=vendorOrders.filter(o=>o.status==='lookingForRider');let
c=document.getElementById('riderNewCount');if(c)c.innerText=waiting.length+'
New';if(!waiting.length){body.innerHTML='<div class="empty">No live requests yet — new
real orders will appear
here</div>';if(acc)acc.style.opacity='0.4';if(rej)rej.style.opacity='0.4';liveRequest=null;return;
}let o=waiting[0];liveRequest={id:o.id,uuid:o.uuid,from:'Vendor',items:o.items||'Food
Order',status:'waiting',pickup:o.pickup,addr:o.addr,vendor_uuid:o.vendor_uuid,total:o.total,
pickup_lat:o.pickup_lat,pickup_lng:o.pickup_lng,delivery_lat:o.delivery_lat,delivery_lng:o.d
elivery_lng};body.innerHTML='<div><b>#'+o.id+'</b><br>Vendor •
'+o.items+'<br><small>Pickup: '+o.pickup+'<br>Drop:
'+o.addr+'<br>'+fmt(o.total)+'</small><br><small>Status: Waiting for
you</small></div>';fillRiderReqUI(liveRequest);if(acc)acc.style.opacity='1';if(rej)rej.style.opa
city='1';}
async function riderAccept(){if(!liveRequest||!liveRequest.uuid){await
refreshRiderRequest();if(!liveRequest)return alert('No live delivery request to
accept.');}if(!currentRider)return alert('Login as Rider first');let uuid=liveRequest.uuid;let
saved=Object.assign({},liveRequest);let res=await
patchOrder(uuid,{order_status:'rider_assigned',rider_id:currentRider.id},'&order_status=eq.
searching_rider');if(!res||!res.length){await refreshRiderRequest();return alert('Taken!
Another rider already accepted this order. Refreshing...');}try{await
fetch(SUPABASE_URL+'/rest/v1/mm_rider_requests?order_id=eq.'+uuid+'&rider_id=eq.'+cu
rrentRider.id,{method:'PATCH',headers,body:JSON.stringify({request_status:'accepted',respo
nded_at:new
Date().toISOString()})});}catch(e){}activeOrder={status:'riderAssigned',id:saved.id,uuid:uuid,p
ickup:saved.pickup,addr:saved.addr,vendor_uuid:saved.vendor_uuid,pickup_lat:saved.picku
p_lat,pickup_lng:saved.pickup_lng,delivery_lat:saved.delivery_lat,delivery_lng:saved.deliver
y_lng};orderStatus='riderAssigned';saveActive();trackedRider=currentRider;startGps();syncUs
erStatus();alert('Accepted! Go to Pickup Map.');liveRequest=null;show('p-rider-pickup');}
async function riderReject(){if(!liveRequest||!liveRequest.uuid){await
refreshRiderRequestSilent();if(!liveRequest)return alert('No live delivery request to
reject.');}if(!confirm('Reject this live request? It will stay searching for another
rider.'))return;let uuid=liveRequest.uuid;if(currentRider){try{await
fetch(SUPABASE_URL+'/rest/v1/mm_rider_requests?order_id=eq.'+uuid+'&rider_id=eq.'+cu
rrentRider.id,{method:'PATCH',headers,body:JSON.stringify({request_status:'rejected',respon
ded_at:new
Date().toISOString()})});}catch(e){}}liveRequest=null;if(activeOrder&&activeOrder.uuid===uui
d){activeOrder=null;orderStatus=null;trackedRider=null;saveActive();}alert('Rejected - Order
is still searching for another rider.');await refreshRiderRequest();show('p-rider-home');}
async function riderPickedUp(){if(!activeOrder)return alert('No active delivery');let ok=await
setOrderStatus('pickedUp');if(!ok)return alert('Failed - check internet');alert('Picked Up! Now
go to Delivery Map.');show('p-rider-deliver');}
function confirmRiderPayment(method){let amt=prompt('How much did customer pay?
Enter amount e.g.
5000');if(!amt)return;if(method==='Cash'||method==='Transfer'){riderWallet.cashToRemit+=
Number(amt)||0;document.getElementById('riderCashToRemit').innerText=fmt(riderWallet.
cashToRemit);alert(method+' of '+fmt(amt)+' confirmed. You owe MasMat this cash to
remit.');}else{alert('Online payment confirmed - no cash to remit');}}
async function riderDelivered(){if(!activeOrder)return;let ok=await
setOrderStatus('delivered');if(!ok)return alert('Failed - check internet');stopGps();let
earn=settings.rider_fee||800;riderWallet.earnings+=earn;riderWallet.trips+=1;document.ge
tElementById('riderEarningsToday').innerText=fmt(riderWallet.earnings);document.getEleme
ntById('riderTrips').innerText=riderWallet.trips;document.getElementById('riderTotalEarning
s').innerText=fmt(riderWallet.earnings);document.getElementById('riderTotalTrips').innerTex
t=riderWallet.trips;document.getElementById('riderWalletBalance').innerText=fmt(riderWall
et.earnings);alert('Delivered! Earning '+fmt(earn)+' added. Admin pays Monday.');let
done=Object.assign({},activeOrder);activeOrder=null;orderStatus=null;trackedRider=null;sav
eActive();renderHistories();show('p-rider-earnings');}
async function requestWithdrawal(){let
amt=vendorWallet.available;if(amt<settings.min_vendor_withdrawal)return alert('Minimum
withdrawal is '+fmt(settings.min_vendor_withdrawal)+'. Your available is
'+fmt(amt));if(!confirm('Request withdrawal of '+fmt(amt)+'? Admin will approve
Mon/Thu.'))return;alert('Withdrawal Request Sent to Admin: '+fmt(amt));}
let finFilter='delivered';
function showFin(f){finFilter=f;['tab-del','tab-can','tab-
all'].forEach(id=>document.getElementById(id).classList.remove('on'));if(f==='delivered')doc
ument.getElementById('tab-
del').classList.add('on');if(f==='cancelled')document.getElementById('tab-
can').classList.add('on');if(f==='all')document.getElementById('tab-
all').classList.add('on');renderFinance(f);}
function renderFinance(f){finFilter=f||finFilter;let
mine=currentVendor?vendorOrders.filter(o=>o.vendor_uuid===currentVendor.id):vendorOr
ders;let del=mine.filter(o=>o.status==='delivered');let
can=mine.filter(o=>['cancelled','vendor_rejected'].includes(o.status));let
totalSales=del.reduce((a,o)=>a+(Number(o.total)||0),0);document.getElementById('finSales'
).innerText=fmt(totalSales);document.getElementById('finSalesCount').innerText=del.length+
' delivered
orders';document.getElementById('finDelivered').innerText=del.length;document.getElemen
tById('finCancelled').innerText=can.length;let
list=finFilter==='all'?mine:finFilter==='delivered'?del:can;let h='';list.forEach((o)=>{let
idx=vendorOrders.indexOf(o);h+='<div class="row"
onclick="showOrderDetail('+idx+')"><span><b>#'+o.id+' -
'+o.customer+'</b><br><small>'+o.items+' • '+o.date+'</small></span><span style="text-
align:right"><b>'+fmt(o.total)+'</b><br><small
style="color:'+(o.status==='delivered'?'green':'red')+'">'+(o.status==='delivered'?'
Delivered':o.status==='vendor_rejected'?' Rejected':'
Cancelled')+'</small></span></div>';});document.getElementById('finList').innerHTML=h||'
<div class="empty">No orders yet - real orders will appear
here</div>';document.getElementById('finDetail').style.display='none';}
function showOrderDetail(idx){let
o=vendorOrders[idx];document.getElementById('finDetail').style.display='block';document.g
etElementById('finDetailBody').innerHTML='<div class="row"><span>Order
ID</span><b>#'+o.id+'</b></div><div
class="row"><span>Customer</span><b>'+o.customer+'</b></div><div
class="row"><span>Items</span><b>'+o.items+'</b></div><div
class="row"><span>Total</span><b>'+fmt(o.total)+'</b></div><div
class="row"><span>Date</span><b>'+o.date+'</b></div><div
class="row"><span>Status</span><b>'+o.status.toUpperCase()+'</b></div>';}
function filterVendorOrders(f){['all','pending','transit','delivered'].forEach(x=>{let
e=document.getElementById('vtab-'+x);if(e)e.classList.toggle('on',x===f);});let
l=document.getElementById('vendorOrdersList');if(!l)return;let
mine=currentVendor?vendorOrders.filter(o=>o.vendor_uuid===currentVendor.id):vendorOr
ders;let
fl=f==='all'?mine:mine.filter(o=>(f==='pending'&&['pending','preparing','prepared'].includes(
o.status))||(f==='transit'&&['pickedUp','delivering','lookingForRider','riderAssigned'].include
s(o.status))||(f==='delivered'&&o.status==='delivered'));if(!fl.length){l.innerHTML='<div
class="empty">No Orders Recorded Yet<br><small>Ensure store is OPEN and menu
listed.</small></div>';return;}l.innerHTML=fl.map(o=>{let
isDel=o.status==='delivered';return '<div class="row"
style="'+(isDel?'background:#e8fbe8;border-left:4px solid #00aa55;':'')+'"
onclick="selectVendorOrder(\''+o.uuid+'\')"><span><b>#'+o.id+' -
'+o.customer+'</b><br><small>'+o.items+' • '+o.status.toUpperCase()+'</small></span><b
style="color:'+(isDel?'#00aa55':'#1a2f4a')+'">'+fmt(o.total)+'
'+(isDel?' ':'')+'</b></div>';}).join('');}
function previewVendorPhoto(e){let
f=e.target.files[0];if(!f)return;compressImageFile(f,function(data){vendorPhotoData=data;let
img=document.getElementById('vendorProfileImg');if(img){img.src=data;img.style.display='b
lock';}let ic=document.getElementById('vendorProfileIcon');if(ic)ic.style.display='none';});}
async function saveVendorProfile(){let
email=document.getElementById('vEmail').value||'',phone=document.getElementById('vPh
one').value||'',addr=document.getElementById('vAddr').value||'';if(currentVendor){try{awai
t
fetch(SUPABASE_URL+"/rest/v1/mm_vendors?id=eq."+currentVendor.id,{method:'PATCH',he
aders,body:JSON.stringify({email:email,phone:phone,address:addr,profile_picture:vendorPh
otoData||currentVendor.profile_picture||''})});}catch(e){}}let
e1=document.getElementById('vendorProfileEmail');if(e1)e1.innerText=email||'—';let
e2=document.getElementById('vendorProfilePhone');if(e2)e2.innerText=phone||'—';let
e3=document.getElementById('vendorProfileAddr');if(e3)e3.innerText=addr||'—
';alert('Vendor Profile Saved to Supabase!');show('p-vendor-home');}
