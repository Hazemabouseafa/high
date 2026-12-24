const types={fixed:'خطوط ثابتة',bus:'باص خاص',sedan:'ملاكي خاص'}
const num=n=>String(n).padStart(2,'0')
const active=o=>!['مرفوض','ملغي'].includes(o.status)
let segment=0,seatForm=null,job=null,shareId='',watch=null
function services(){
 return '<div class="products">'+Object.keys(types).map(k=>`<button type="button" data-a="service" data-id="${k}"><div class="pic ${k}"></div><strong>${types[k]}<small>${k==='fixed'?'محطات ومواعيد محددة':k==='bus'?'للمجموعات والرحلات':'مشوارك من الباب للباب'}</small></strong>${I('chevron-left')}</button>`).join('')+'</div>'
}
function googlePanel(){
 return `<div class="box sign"><h2>حساب الراكب</h2><p>سجّل دخولك عشان تحجز وتتابع رحلاتك.</p>${db.googleReady?'<a class="google" href="/auth/google"><strong>G</strong> تسجيل الدخول باستخدام Google</a>':'<div class="ice">تسجيل الدخول غير متاح حاليًا. في انتظار تفعيل Google من الإدارة.</div>'}</div>`
}
function settings(){
 return `<form class="box" id="password">
 <h2>تغيير كلمة مرور المدير</h2>
 <p>اسم الدخول الدائم بعد الحفظ <b dir="ltr">${safe(db.adminLogin||'admin')}</b></p>
 <label>كلمة المرور الحالية<input type="password" name="current" autocomplete="current-password" required></label>
 <label>كلمة المرور الجديدة<input type="password" name="pass" autocomplete="new-password" minlength="12" required></label>
 <label>تأكيد كلمة المرور الجديدة<input type="password" name="confirm" autocomplete="new-password" minlength="12" required></label>
 <p>استخدم ١٢ حرفًا على الأقل. بعد الحفظ هتخرج من باقي الأجهزة.</p>
 ${submit('حفظ كلمة المرور','lock')}</form><form class="box" id="itrackConfig"><h2>تتبع السيارات · iTrack</h2><p>${db.itrackReady?'الحساب محفوظ · افتح السيارات لمراجعة اتصال كل جهاز':'أدخل حساب الموزع ثم أضف رقم الجهاز لكل سيارة'}</p>${db.itrackReady&&db.cars.some(v=>v.imei)?'<div id="deviceCheck"><p role="status"></p><button type="button" class="outline">اختبار الاتصال بالأجهزة</button></div>':''}<label>حساب الموزع<input name="account" dir="ltr" required></label><label>كلمة مرور iTrack<input name="password" dir="ltr" type="password" autocomplete="new-password" required></label>${submit('حفظ الحساب','save')}</form><form class="box" id="googleConfig"><h2>تسجيل الدخول باستخدام Google</h2><p>${db.googleReady?'تم حفظ الإعدادات':'لم يتم التفعيل'}</p><label>رابط إعادة التوجيه<input dir="ltr" readonly value="${location.origin}/auth/google/callback"></label>
 ${inp('clientId','Google Client ID','text','dir="ltr" value="'+safe(db.clientId||'')+'"')}<label>Google Client Secret<input type="password" name="secret" autocomplete="new-password" placeholder="${db.googleReady?'اتركه فاضي للاحتفاظ بالقيمة السابقة':''}"></label><small>استخدم HTTPS عند إعداد جوجل على السيرفر.</small>${submit('حفظ الإعدادات','save')}</form>`
}
const carPicture=v=>v?.photo?`<img class="carPhoto" referrerpolicy="no-referrer" src="${safe(v.photo)}" alt="">`:'<div class="van"></div>'
function vehicleForm(v){
 const field=(name,title)=>`<label>${title}<input name="${name}" value="${safe(v?.[name]||'')}"></label>`
 return `<form id="${v?'vehicle':'car'}"><h2>${v?'تعديل بيانات السيارة':'إضافة سيارة'}</h2>
 ${inp('name','اسم السيارة','text',v?'readonly value="'+v.name+'"':'')}
 <label>الخدمة<select name="kind">${Object.entries(types).map(([k,l])=>`<option value="${k}" ${v?.kind===k?'selected':''}>${l}</option>`).join('')}</select></label>
 ${inp('cap','عدد المقاعد','number','min=1 max=100 value="'+(v?.cap||14)+'" '+(v?'readonly':''))}
 ${field('model','الماركة والموديل')}${field('plate','رقم اللوحة')}
 <input type="hidden" name="photo" value="${safe(v?.photo||'')}">
 ${v?.photo?`<div class="row">${carPicture(v)}<label><input type="checkbox" name="clearPhoto"> إزالة الصورة الحالية</label></div>`:''}
 <label for="carPhotoFile">صورة السيارة (اختياري)</label><input id="carPhotoFile" name="photoFile" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="carPhotoHelp"><small id="carPhotoHelp">اختياري · اختر صورة من جهازك (PNG أو JPG أو WebP حتى ٢ ميجابايت)</small>
 ${v?'':pass+'<small>١٢ حرفًا على الأقل</small>'}
 <label>رقم جهاز iTrack (IMEI)<input dir="ltr" name="imei" inputmode="numeric" pattern="[0-9]{15}" maxlength="15" placeholder="15 رقم" value="${v?.imei||''}"></label>
 <label>رابط iTrack الاحتياطي<input name="gps" type="password" autocomplete="new-password" placeholder="${v?.expiry?'محفوظ •••••• اتركه فارغًا للاحتفاظ به':'رابط المشاركة'}"></label>
 <label>انتهاء الرابط<input name="expiry" type="datetime-local" value="${v?.expiry?localDate(v.expiry):''}"></label>
 ${v?.expiry?'<label><input type="checkbox" name="clearGPS"> إزالة الرابط</label>':''}
 ${submit('حفظ السيارة','save')}</form>`
}
function fleet(){return '<div class="box"><h3>مواقع السيارات</h3><div class="map" data-fleet></div></div>'+B('car','إضافة سيارة','plus','blue')+db.cars.map((v,i)=>`<div class="box row fleet">${carPicture(v)}<div><b>${v.name}</b><small>${types[v.kind]} · ${v.cap} مقعد</small>${v.model||''} ${v.plate||''}</div><div>${v.expiry?v.expiry<Date.now()?'انتهت الصلاحية':v.expiry-Date.now()<86400000?'ينتهي قريبًا':'التتبع ساري':v.imei?'جهاز مرتبط':'بدون رابط'}<small>${v.expiry?new Date(v.expiry).toLocaleString('ar-EG'):''}</small></div>${B('modifyCar','تعديل','pencil','outline',i)}</div>`).join('')}
function localDate(t){return new Date(+t-new Date(+t).getTimezoneOffset()*60000).toISOString().slice(0,16)}
function seatInfo(t,from,to,staff=false,skip=''){
 const seats=Array(t.cap).fill(null)
 for(const o of staff||skip?db.orders.filter(o=>o.trip===t.id&&active(o)):t.occupancy){
 if(o.id===skip||o.to<=from||o.from>=to)continue
 o.seats.forEach((n,i)=>seats[n-1]={o,name:o.names?.[i],state:pending(o)?'held':'taken'})
 }
 if(skip)for(const o of t.occupancy){
 if(o.to<=from||o.from>=to)continue
 const self=db.orders.find(a=>a.id===skip)
 for(const n of o.seats)if(!seats[n-1]&&!(self?.seats.includes(n)&&o.from===self.from&&o.to===self.to))seats[n-1]={state:pending(o)?'held':'taken'}
 }
 return seats
}
function cabin(t,staff){
 const f=staff?{from:segment,to:segment+1}:seatForm
 const seats=seatInfo(t,f.from,f.to,staff,f.order)
 const held=seats.filter(a=>a?.state==='held').length,free=seats.filter(a=>!a).length
 return `<div class="row vehicle">${carPicture(t.vehicle)}<div><b>${t.car}</b><small>${t.vehicle?.model||types.fixed} ${t.vehicle?.plate||''}</small>${date(t.start)} · ${time(t.start)}</div></div>
 <div class="capacity"><strong>${t.cap-free-held} محجوز</strong><strong>${held} قيد التأكيد</strong><strong>${free} متاح</strong></div>
 <div class="cabin"><div class="glass"></div><div class="chairs"><div class="wheel">◉<small>السائق</small></div>${seats.map((a,i)=>{
 const n=i+1,selected=!staff&&f.seats.includes(n)
 return `<button type="button" class="chair ${a?.state||(selected?'picked':'free')}" ${staff?a?'data-a="seatDetail" data-id="'+a.o.id+'"':'disabled':a?'disabled':'data-a="chair" data-id="'+n+'"'}><b>${num(n)}</b><span>${staff&&a?safe(a.name||a.o.name):selected?'اختيارك':a?.state==='held'?'قيد التأكيد':a?'محجوز':'متاح'}</span>${a?.o?.closed?'<span>تم الإغلاق</span>':a?.o?.boarded?'<span>✓ صعد</span>':''}</button>`
 }).join('')}</div><div class="tail"></div></div>`
}
function manifest(){
 const t=trip(chosen)||db.trips.find(x=>x.state!=='انتهت')||db.trips[0]
 if(!t)return empty
 segment=Math.min(segment,t.stops.length-2)
 return `<div class="seatLayout"><div class="box"><h2>توزيع المقاعد</h2><label>الرحلة<select id="busTrip">${db.trips.map(x=>`<option value="${x.id}" ${x===t?'selected':''}>${x.car} · ${date(x.start)} · ${time(x.start)} · ${path(x)}</option>`).join('')}</select></label><label>جزء الرحلة<select id="leg">${t.stops.slice(0,-1).map((n,i)=>`<option value="${i}" ${segment===i?'selected':''}>${n} ← ${t.stops[i+1]}</option>`).join('')}</select></label><small>اضغط على اسم الراكب لعرض تفاصيل الحجز</small><div class="roster">${seatInfo(t,segment,segment+1,true).map((a,i)=>a?B("seatDetail",num(i+1)+" · "+a.name+(a.o.closed?" · تم الإغلاق":a.o.boarded?" ✓":""),"user-round","",a.o.id):"").join("")}</div></div><div class="box">${cabin(t,true)}</div></div>`
}
function orderButtons(o){
 const t=trip(o.trip)
 return `<div class="actions">${active(o)&&!o.boarded&&t.state==='مفتوحة'?B('editRide','تعديل','pencil','outline',o.id)+(admin()?'':B('cancelOrder','إلغاء','x','red',o.id)):''}${admin()&&!o.boarded?B('deleteOrder','حذف','trash','red',o.id):''}</div>`
}
const linkPoint=p=>p?`<a rel="noopener noreferrer" target="_blank" href="https://www.openstreetmap.org/?mlat=${p[0]}&mlon=${p[1]}#map=18/${p[0]}/${p[1]}">فتح الموقع ↗</a>`:''
function boardingAction(o,t){
 if(o.closed||o.status!=='مؤكد'||t.state==='انتهت')return ''
 if(!o.boarded)return B('board','تسجيل الصعود','check','orange',o.id)
 return t.state==='انطلقت'?B('dropoff','تأكيد النزول','check-check','green',o.id):''
}
function stopDetails(o){
 return `<div class="box"><b>${o.name}</b> · ${status(o)}<p>${o.stop} ← ${trip(o.trip).stops[o.to]}</p><p>${o.seats?.map((n,i)=>num(n)+' · '+o.names[i]).join('، ')||''}</p><a href="tel:${o.phone}">${o.phone}</a> ${o.qty*trip(o.trip).price} ج.م · كاش
 ${o.pin?'<p>'+o.pickup+' '+linkPoint(o.pin)+'</p>':''}
 ${orderButtons(o)}
 ${admin()&&pending(o)?B('accept','قبول','check','green',o.id)+B('reject','رفض','x','red',o.id):''}
 ${db.user&&!admin()?boardingAction(o,trip(o.trip)):''}</div>`
}
function startBooking(t,o){
 let from=o?.from??Math.max(0,t.stops.indexOf(filter.from))
 if(from>=t.stops.length-1)from=0
 let to=o?.to??t.stops.indexOf(filter.to)
 seatForm={from,to:to>from?to:t.stops.length-1,seats:o?[...o.seats]:[],order:o?.id||'',name:o?.name||db.rider?.name||'',phone:o?.phone||db.rider?.phone||'',names:{},pin:o?.pin||null}
 o?.seats.forEach((n,i)=>seatForm.names[autoMode(t)?i+1:n]=o.names[i])
 go('book',t.id)
}
const field=(n,l,value,type='text')=>inp(n,l,type,'value="'+safe(value||'')+'"')
function booking(t){
 const f=seatForm
 return `<form id="reserve"><h2>${autoMode(t)?'بيانات الركاب':'اختار مقعدك'}</h2><div class="row ice">${sel('fromStop','من',t.stops.slice(0,-1),t.stops[f.from])}${sel('toStop','إلى',t.stops.slice(f.from+1),t.stops[f.to])}</div>
 <div id="seating">${seatPanel(t)}</div>
 <div class="box">${field('name','اسم صاحب الحجز',f.name)}${field('phone','رقم الموبايل',f.phone,'tel')}
 <div id="people">${namesForm(t)}</div>
 <h3>مكان الصعود</h3>${B('stationOnly','من المحطة','bus',!f.pin?'blue':'outline')}${B('pickSpot','من موقعي','map-pin',f.pin?'blue':'outline')}<div id="pinText">${f.pin?'الموقع محدد · بانتظار موافقة السائق':''}</div>
 <div class="row ice">سعر المقعد ثابت · ${t.price} ج.م</div>${submit(f.order?'حفظ التعديل':'إرسال طلب الحجز','send')}</div></form>`
}
function namesForm(t){return seatForm.seats.map(n=>field('seat'+n,(autoMode(t)?'اسم الراكب ':'اسم الراكب · مقعد ')+num(n),seatForm.names[n]|| (n===seatForm.seats[0]?$('#reserve [name=name]')?.value||seatForm.name:''))).join('')+`<div class="row ice">الدفع كاش <b>${seatForm.seats.length*t.price} ج.م</b></div>`}
function mine(){
 if(!db.rider)return googlePanel()
 return `<div class="box row"><div><b>${safe(db.rider.name)}</b><small>${safe(db.rider.email)}</small></div>${B('logout','خروج','log-out')}</div><h2>رحلاتي</h2>${B('services','حجز جديد','plus','blue')}
 ${db.orders.map(o=>{const t=trip(o.trip);return `<div class="ticket" data-booking="${o.id}"><h2>${t.car} · ${o.closed?'<span dir="ltr">Closed</span>':o.status}</h2><h3>${o.stop} ← ${t.stops[o.to]}</h3><p>${date(t.start)} · ${time(t.times?.[o.from]||t.start)}</p>المقاعد ${o.seats?.map(num).join('، ')} · ${o.qty*t.price} ج.م كاش <p>${o.pickup||''}</p>${trackLink(o)}</div>${orderButtons(o)}${mapEl(t)}`}).join('')||empty}<h2>الرحلات الخاصة وعروض الأسعار</h2>${privateList()}`
}
function trackLink(o){
 const ride=trip(o.trip)||o
 if(o.closed||o.status!=='مؤكد'||ride.state==='انتهت'||ride.end<=Date.now())return ''
 if(ride.start>Date.now())return '<small style="color:inherit">التتبع يبدأ في موعد الرحلة</small>'+(ride.start-Date.now()<=3600000&&!o.boarded?B('shareLocation',shareId===o.id?'إيقاف المشاركة':'مشاركة موقعي مع السائق','map-pin','blue',o.id):'')
 return `<div class="actions">${o.track?'<a target="_blank" rel="noreferrer" class="gps" href="/track/'+o.id+'">تتبع العربية في iTrack ↗</a>':''}${!o.boarded?B('shareLocation',shareId===o.id?'إيقاف المشاركة':'مشاركة موقعي مع السائق','map-pin','blue',o.id):''}</div>`
}

function privateForm(){
 return `<form class="box" id="private"><h2>طلب ${types[job.kind]}</h2><p>حدد نقطة الانطلاق ثم الوصول على الخريطة</p><div class="map" id="privateMap"></div><div class="actions">${B('resetPins','تحديد من جديد','rotate-ccw')}${B('locate','موقعي','locate-fixed')}</div><small id="pinSummary"></small>
 ${field('name','الاسم',job.name||db.rider?.name)}${field('phone','رقم الموبايل',job.phone||db.rider?.phone,'tel')}${field('start','التاريخ والوقت',job.start?localDate(job.start):'','datetime-local')}${field('qty','عدد الركاب',job.qty||1,'number')}<p>الدفع كاش</p>${submit('طلب عرض سعر','send')}</form>`
}
function privateList(){
 return db.requests.map(r=>{
 const driver=!!db.user&&!admin()
 let c=''
 if(!r.state&&active(r)){
 if(admin())c+=B('quoteForm','إرسال عرض سعر','banknote','orange',r.id)
 if(db.rider&&r.status==='عرض سعر')c+=B('takeQuote','قبول العرض','check','green',r.id)
 if(admin()||r.status==='عرض سعر')c+=B('decline','رفض','x','red',r.id)
 c+=B('editPrivate','تعديل','pencil','outline',r.id)
 }
 if(driver&&r.state!=='انتهت')c+=B('privateAdvance',r.state==='انطلقت'?'تأكيد النزول وإنهاء الرحلة':'بدء الرحلة','play','blue',r.id)
 if(!driver&&r.state!=='انطلقت'&&r.state!=='انتهت'&&(admin()||active(r)))c+=B(admin()?'deleteOrder':'cancelOrder',admin()?'حذف':'إلغاء','trash','red',r.id)
 return `<div class="box"><div class="row"><h3>${types[r.kind]} · ${r.name}</h3>${db.rider&&r.closed?'<span dir="ltr">Closed</span>':r.state||r.status}</div><p>${date(r.start)} · ${time(r.start)} · ${r.qty} ركاب · <a href="tel:${r.phone}">${r.phone}</a></p><p>من ${linkPoint(r.startPin)} إلى ${linkPoint(r.endPin)}</p><div class="map compact" data-request="${r.id}"></div>
 ${r.price?'<div class="ice">'+r.car+' · '+r.price+' ج.م كاش</div>':''}${db.rider?trackLink(r):''}<div class="actions">${c}</div></div>`
 }).join('')||empty
}
function basicMap(el){
 const map=L.map(el,{scrollWheelZoom:false,zoomAnimation:false}).setView([30.055,31.24],11)
 maps.push(map);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map)
 return map
}
function pins(map,list){
 const bounds=[]
 for(const [p,title,color] of list)if(p){
 bounds.push(p);L.circleMarker(p,{color:'#fff',fillColor:color,fillOpacity:1,radius:10}).bindTooltip(title,{permanent:true,direction:'top'}).addTo(map)
 }
 if(bounds.length)map.fitBounds(bounds,{animate:false,padding:[46,44],maxZoom:16})
}
function rideTools(t){
 const orders=db.orders.filter(o=>o.trip===t.id&&o.status==='مؤكد'&&!o.boarded&&(o.pin||o.location))
 return B('seating','توزيع المقاعد بالأسماء','armchair','navy',t.id)+orders.map(o=>`<div class="box"><b>${o.name}</b> · ${o.pickup} · ${o.seats.map(num)}
 <div class="map compact" data-meet="${o.id}"></div>
 ${o.location?'موقع مباشر · '+time(o.location.at)+' '+linkPoint(o.location.point):''}
 ${o.pin?'نقطة الركوب '+linkPoint(o.pin):''}
 ${o.pin&&o.pickup==='بانتظار السائق'?B('approveSpot','موافق على الموقع','check','orange',o.id)+B('keepStop','الالتزام بالمحطة','bus','outline',o.id):''}</div>`).join('')
}
function afterFeatures(){
 if($('#privateMap')){
 job.map=basicMap($('#privateMap'));job.layer=L.layerGroup().addTo(job.map)
 job.map.on('click',e=>privatePin([e.latlng.lat,e.latlng.lng]))
 updatePins()
 }
 document.querySelectorAll('[data-request]').forEach(el=>{
 const r=db.requests.find(x=>x.id===el.dataset.request)
 requestMap(el,r)
 })
 document.querySelectorAll('[data-meet]').forEach(el=>{
 const o=db.orders.find(x=>x.id===el.dataset.meet)
 pins(basicMap(el),[[coords(trip(o.trip))[o.from],o.stop,'#0084d8'],[o.pin,'نقطة الركوب','#ff7200'],[o.location?.point,'الموقع الحالي','#169668']])
 })
 if(shareId){
 const x=[...db.orders,...db.requests].find(o=>o.id===shareId)
 if(!x||x.boarded||x.status!=='مؤكد'||(x.trip?trip(x.trip):x).state==='انتهت'||(x.trip?trip(x.trip):x).end<=Date.now())stopWatch()
 }
}
function updatePins(){
 job.layer.clearLayers()
 for(const [p,s,c] of [[job.startPin,'من','#0085d8'],[job.endPin,'إلى','#ff7300']])if(p)L.circleMarker(p,{radius:10,fillOpacity:1,color:c}).bindTooltip(s,{permanent:true}).addTo(job.layer)
 $('#pinSummary').textContent=!job.startPin?'حدد مكان التحرك':!job.endPin?'حدد مكان الوصول':'تم تحديد النقطتين'
 const pts=[job.startPin,job.endPin].filter(Boolean)
 if(pts.length)job.map.fitBounds(pts,{padding:[35,35],maxZoom:14})
}
function privatePin(p){if(!job.startPin)job.startPin=p;else job.endPin=p;updatePins()}
function locate(fn){
 if(!navigator.geolocation||!isSecureContext)return msg('تحديد الموقع يحتاج اتصال آمن')
 navigator.geolocation.getCurrentPosition(v=>fn([v.coords.latitude,v.coords.longitude]),()=>msg('تعذر تحديد الموقع راجع إذن المتصفح'),{enableHighAccuracy:true,timeout:12000})
}
function stopWatch(){if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;shareId=''}
function sharing(id){
 if(shareId){const old=shareId;stopWatch();return run('share',{order:old})}
 if(!isSecureContext||!navigator.geolocation)return msg('مشاركة الموقع تحتاج HTTPS')
 if(!confirm('مشاركة موقعك مع سائق الرحلة أثناء فتح الصفحة حتى الصعود أو إيقاف المشاركة؟'))return
 shareId=id
 let last=0
 watch=navigator.geolocation.watchPosition(pos=>{
 if(shareId===id&&Date.now()-last>8000&&!busy){last=Date.now();run('share',{order:id,point:[pos.coords.latitude,pos.coords.longitude]})}
 },()=>{stopWatch();msg('تعذر مشاركة الموقع')},{enableHighAccuracy:true,maximumAge:5000})
}
window.addEventListener('pagehide',()=>{if(shareId){fetch('/api',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'share',order:shareId})});stopWatch()}})
function specialClick(a,id){
 const o=db.orders.find(x=>x.id===id),r=db.requests.find(x=>x.id===id)
 switch(a){
 case 'service':
 if(id==='fixed'){filter={};go('results');break}
 if(!db.rider){rememberHS(id);break}
 job={kind:id};go('private');break
 case 'car':pop(vehicleForm());break
 case 'modifyCar':pop(vehicleForm(db.cars[+id]));break
 case 'seating':segment=0;go('seating',id);break
 case 'seatDetail':pop(stopDetails(o));break
 case 'book':if(db.rider)startBooking(trip(id));else rememberHS('fixed',id);break
 case 'editRide':startBooking(trip(o.trip),o);break
 case 'chair':{
 const f=seatForm
 for(const n of f.seats)f.names[n]=$('[name=seat'+n+']').value
 if(f.seats.includes(+id))f.seats=f.seats.filter(n=>n!==+id);else f.seats.push(+id)
 redrawSeats();break
 }
 case 'stationOnly':seatForm.pin=null;$('[data-a=stationOnly]').className='blue';$('[data-a=pickSpot]').className='outline';$('#pinText').textContent='الركوب من المحطة';break
 case 'pickSpot':{
 pop('<h3>حدد نقطة الركوب</h3><div class="map" id="pickMap"></div>'+B('autoSpot','استخدام موقعي الحالي','locate-fixed'))
 const m=basicMap($('#pickMap')),p=seatForm.pin||coords(trip(chosen))[seatForm.from]
 if(p)m.setView(p,15)
 m.on('click',e=>{setSpot([e.latlng.lat,e.latlng.lng]);dialog.close()});break
 }
 case 'autoSpot':locate(setSpot);break
 case 'shareLocation':sharing(id);break
 case 'approveSpot':case 'keepStop':run('pickup',{order:id,approve:a==='approveSpot'});break
 case 'editPrivate':job={...r};go('private');break
 case 'locate':locate(p=>{job.startPin=p;updatePins()});break
 case 'resetPins':job.startPin=job.endPin=null;updatePins();break
 case 'quoteForm':{
 const cars=db.cars.filter(v=>v.kind===r.kind&&v.cap>=r.qty)
 if(!cars.length){msg('أضف سيارة مناسبة للطلب الأول');break}
 pop(`<form id="quote"><input type="hidden" name="order" value="${id}">${sel('car','السيارة',cars.map(v=>v.name))}${inp('price','السعر كاش','number','min="1"')}${field('end','نهاية حجز السيارة',localDate(r.start+7200000),'datetime-local')}${submit('إرسال العرض')}</form>`);break
 }
 case 'cancelOrder':case 'deleteOrder':case 'decline':case 'privateAdvance':case 'takeQuote':
 if(confirm(a==='deleteOrder'?'حذف الطلب نهائيًا؟':'تأكيد الإجراء؟'))run(a,{order:id});break
 default:return false
 }
 return true
}
function setSpot(point){seatForm.pin=point;$('#pinText').textContent='الموقع محدد · بانتظار موافقة السائق';$('[data-a=stationOnly]').className='outline';$('[data-a=pickSpot]').className='blue'}
function redrawSeats(){
 const t=trip(chosen)
 $('#seating').innerHTML=seatPanel(t);$('#people').innerHTML=namesForm(t)
}
async function uploadVehiclePhoto(f,p,file){
 const btn=f.querySelector('button:not([type=button])')
 if(file.size>2*1024*1024){alert('حجم الصورة كبير، الحد الأقصى ٢ ميجابايت');return}
 if(btn)btn.disabled=true
 try{
  const res=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':file.type||'application/octet-stream'},body:file})
  const data=await res.json()
  if(!res.ok||data.error||!data.url){alert(data.error||'تعذر رفع الصورة');return}
  p.photo=data.url
  delete p.photoFile
  delete p.clearPhoto
  await run(f.id,p)
 }catch{alert('تعذر رفع الصورة')}finally{if(btn)btn.disabled=false}
}
function specialSubmit(f,p){
 if(f.id==='reserve'){
 const {order,seats,from,to,pin}=seatForm
 if(!seats.length){msg(autoMode(trip(chosen))?'مفيش مقاعد متاحة بين المحطتين دول':'اختار مقعد الأول');return true}
 run(order?'editBooking':'book',{order,trip:chosen,seats:autoMode(trip(chosen))?undefined:seats,from,to,pin,name:p.name,phone:p.phone,names:seats.map(n=>p['seat'+n])});return true
 }
 if(f.id==='vehicle'||f.id==='car'){
  p.expiry=Date.parse(p.expiry)
  const file=f.elements.photoFile?.files?.[0]
  if(file&&file.size>0){uploadVehiclePhoto(f,p,file);return true}
  delete p.photoFile
  if(p.clearPhoto)p.photo=''
  delete p.clearPhoto
 }
 if(f.id==='quote')p.end=Date.parse(p.end)
 if(f.id==='private')Object.assign(p,{start:Date.parse(p.start),order:job.id,kind:job.kind,startPin:job.startPin,endPin:job.endPin})
 return false
}

let gpsTimer,gpsVersion=0
let scheduleTimer
function liveFleet(){
 clearTimeout(scheduleTimer)
 if(page==='mine'&&db.rider){
  const now=Date.now(),next=[...db.orders.map(o=>trip(o.trip)),...db.requests].filter(Boolean).flatMap(t=>[t.start-3600000,t.start,t.end]).filter(at=>at>now).sort((a,b)=>a-b)[0]
  if(next&&next-now<2147483000)scheduleTimer=setTimeout(()=>{if(page==='mine'){render(false);run()}},next-now+50)
 }
 clearTimeout(gpsTimer)
 const version=++gpsVersion
 if(!db.user&&!db.rider)return
 refreshFleet=null
 const settingsPanel=document.getElementById('deviceCheck')
 if(settingsPanel){
  const check=async()=>{
   const result=settingsPanel.querySelector('p')
   const button=settingsPanel.querySelector('button')
   button.disabled=true
   result.textContent='جاري اختبار الاتصال بالأجهزة…'
   try{
    const res=await fetch(baseHS+'api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'positions',force:true}),signal:AbortSignal.timeout(22000)})
    const {positions}=await res.json()
    if(!positions?.length)throw Error()
    result.textContent=positions.map(r=>r.car+' · '+gpsLabel(r)).join(' | ')
   }catch{result.textContent='تعذر اختبار الاتصال، حاول مرة أخرى'}
   finally{button.disabled=false}
  }
  settingsPanel.querySelector('button').onclick=check
  check()
 }
 const targets=attachFleetMaps()
 if(!targets.length)return
 let running=false
 async function poll(force=false){
  if(running||version!==gpsVersion)return
  running=true
  clearTimeout(gpsTimer)
  let rows
  for(const {refresh} of targets)if(refresh){refresh.disabled=true;refresh.textContent='جاري التحديث…'}
  try{
   const res=await fetch(baseHS+'api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'positions',force}),signal:AbortSignal.timeout(22000)})
   const result=await res.json()
   if(Array.isArray(result.positions))rows=result.positions
  }catch{}
  if(version!==gpsVersion)return
  for(const target of targets){
   const {map,panel,markers,ride,all,refresh}=target
   if(refresh){refresh.disabled=false;refresh.textContent='تحديث المواقع'}
   panel.replaceChildren()
   const active=(rows||[]).filter(r=>all||r.car===ride.car&&(db.user||ride.state!=='انتهت'&&Date.now()>=ride.start&&Date.now()<ride.end))
   for(const [name,m] of markers)if(!active.some(r=>r.car===name&&r.point)){m.remove();markers.delete(name)}
   if(!rows)panel.textContent='تعذر تحديث التتبع، جاري إعادة المحاولة'
   else if(admin()&&!db.itrackReady)panel.textContent='أضف حساب الموزع في إعدادات iTrack لتفعيل التتبع.'
   else if(admin()&&!active.length)panel.textContent='أضف رقم IMEI للسيارة من صفحة السيارات.'
   for(const r of active){
    const btn=document.createElement('button')
    btn.type='button'
    btn.textContent=r.car+' · '+gpsLabel(r)+(r.at?' · '+new Date(r.at).toLocaleString('ar-EG'):'')+(r.speed!=null?' · '+r.speed+' كم/س':'')
    panel.append(btn)
    btn.disabled=!r.point
    if(!r.point)continue
    let m=markers.get(r.car)
    if(!m){
     m=L.marker(r.point,{title:r.car,zIndexOffset:900,icon:L.divIcon({className:'gpsBus',html:'🚐',iconSize:[36,36]})}).addTo(map).bindTooltip(r.car,{direction:'top',offset:[0,-18],permanent:!!all&&active.length<=8})
     markers.set(r.car,m)
    }
    m.setLatLng(r.point)
    m.getElement().classList.toggle('old',r.state!=='live')
    btn.onclick=()=>{map.manuallyMoved=true;map.setView(r.point,16,{animate:false});m.openTooltip()}
   }
   fitVehicles(target)
  }
  running=false
  gpsTimer=setTimeout(poll,20000)
 }
 refreshFleet=()=>poll(true)
 poll()
}


const baseHS='/',intentKey='hs-intent'
let installHS,workerHS
if('serviceWorker' in navigator&&isSecureContext){
 workerHS=navigator.serviceWorker.register(baseHS+'sw.js',{scope:baseHS}).catch(()=>null)
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installHS=e})
function rememberHS(kind,id){
 sessionStorage.setItem(intentKey,JSON.stringify({kind,id,filter,at:Date.now()}))
 pop(googlePanel())
}
function phoneHS(){
 return '<section class="narrow"><form class="box" id="profile"><h2>كمّل حسابك</h2><p>هنحفظ رقمك للحجوزات الجاية عشان السائق يقدر يتواصل معاك.</p><label>رقم الموبايل<input dir="ltr" name="phone" type="tel" autocomplete="tel-national" required placeholder="01xxxxxxxxx" pattern="01[0125][0-9]{8}"></label>'+submit('حفظ ومتابعة','arrow-left')+B('logout','خروج','log-out')+'</form></section>'
}
function resumeHS(){
 if(!db.rider?.phone)return
 let intent
 try{intent=JSON.parse(sessionStorage.getItem(intentKey))}catch{}
 sessionStorage.removeItem(intentKey)
 if(!intent||Date.now()-intent.at>1800000)return
 filter=intent.filter||{}
 if(intent.kind==='fixed'){
  const t=trip(intent.id)
  if(t&&t.state==='مفتوحة'&&t.start>Date.now())startBooking(t)
  else{go('results');msg('الرحلة لم تعد متاحة، اختار رحلة أخرى')}
 }else if(['bus','sedan'].includes(intent.kind)){job={kind:intent.kind};go('private')}
}
async function toggleHS(){
 try{
  if(!workerHS||!('PushManager' in window)||!('Notification' in window))return msg('على آيفون أضف الموقع للشاشة الرئيسية وافتحه منها. استخدم متصفح يدعم الإشعارات واتصال آمن.')
  if(!db.subscribed&&await Notification.requestPermission()!=='granted')return msg('فعّل إذن الإشعارات من إعدادات المتصفح')
  const reg=await workerHS
  if(!reg)throw Error()
  let sub=await reg.pushManager.getSubscription()
  if(db.subscribed){
   if(sub)await sub.unsubscribe()
   return run('unsubscribe',{subscription:sub})
  }
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:db.pushKey})
  await run('subscribe',{subscription:sub.toJSON()})
 }catch{msg('تعذر تفعيل الإشعارات على الجهاز. راجع إعدادات المتصفح واتصال الإنترنت.')}
}
function toolsHS(){
 const box=document.getElementById('hsTools')
 const logged=db.user||db.rider
 box.innerHTML='<button id="hsMenu" aria-label="التطبيق والإشعارات">'+I('bell')+(db.alerts?.length||'')+'</button>'
 icons();box.hidden=!logged;if(db.user&&!admin()&&matchMedia('(max-width:700px)').matches)document.querySelector('header')?.append(box.querySelector('button'))
  document.getElementById('hsMenu').onclick=()=>{
  const list=(db.alerts||[]).map(a=>'<button class="hsAlert" data-notice="'+safe(a.id)+'">'+safe(a.body)+'<small>'+new Date(a.at).toLocaleString('ar-EG')+'</small></button>').join('')
  pop('<h2>التطبيق والإشعارات</h2><div class="actions"><button id="hsInstall">تثبيت التطبيق</button>'+(logged?'<button id="hsPush">'+(db.subscribed?'إيقاف إشعارات الجهاز':'تفعيل إشعارات الجهاز')+'</button>':'')+'</div><p id="hsHelp"></p>'+(logged?list||'لا توجد إشعارات حتى الآن':'سجّل الدخول لاستقبال إشعارات الرحلات'))
  $('#hsInstall').onclick=async()=>{
   if(installHS){await installApp()}
   else $('#hsHelp').textContent=matchMedia('(display-mode: standalone)').matches?'التطبيق مثبّت':'من قائمة المتصفح اختار تثبيت التطبيق، أو على آيفون اختار مشاركة ثم إضافة للشاشة الرئيسية.'
  }
  if(logged)$('#hsPush').onclick=()=>{dialog.close();toggleHS()}
  dialog.querySelectorAll('[data-notice]').forEach(b=>b.onclick=()=>{dialog.close();openHS(b.dataset.notice)})
 }
}
function openHS(id){
 if(!db.rider&&!db.user){sessionStorage.setItem('hs-notice',id);go(sessionStorage.getItem('hs-staff')?'login':'mine');return}
 if(db.rider&&!db.rider.phone)return
 sessionStorage.removeItem('hs-notice');sessionStorage.removeItem('hs-staff')
 go(db.user?admin()?db.requests.some(r=>r.id===id)?'quotes':'orders':'drive':'mine')
 const el=[...document.querySelectorAll('[data-booking],[data-request],[data-id]')].find(n=>[n.dataset.booking,n.dataset.request,n.dataset.id].includes(id))
 if(el){el.scrollIntoView({block:'center'});el.style.outline='3px solid #ff892e'}
}


function autoMode(t){return !admin()&&t.seatSelection===false}
function autoPeople(t){
 const f=seatForm,count=seatInfo(t,f.from,f.to,false,f.order).filter(x=>!x).length
 f.seats=Array.from({length:Math.min(count,Math.max(1,f.seats.length))},(_,i)=>i+1)
 if(!count)return '<p>مفيش مقاعد متاحة بين المحطتين دول</p>'
 return '<label>عدد الركاب<select id="autoQty">'+Array.from({length:count},(_,i)=>'<option '+(i+1===f.seats.length?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select></label><p>هنحدد المقاعد تلقائيًا حسب المتاح.</p>'
}
function seatPanel(t){return autoMode(t)?autoPeople(t):cabin(t,false)}
const roadCache=new Map()
function requestMap(el,r){
 const m=basicMap(el)
 m.scrollWheelZoom.enable()
 m.dragging.enable()
 m.touchZoom.enable()
 pins(m,[[r.startPin,'الانطلاق','#0084d8'],[r.endPin,'الوصول','#ff7200'],[r.location?.point,'موقع الراكب','#15946b']])
 const status=document.createElement('small')
 el.after(status)
 let moved=false
 m.on('dragstart',()=>moved=true)
 el.addEventListener('wheel',()=>moved=true,{passive:true})
 const load=async()=>{
  const key=JSON.stringify([r.id,r.startPin,r.endPin])
  status.textContent='جاري تحميل مسار القيادة…'
  try{
   if(roadCache.size>=100&&!roadCache.has(key))roadCache.delete(roadCache.keys().next().value)
   if(!roadCache.has(key))roadCache.set(key,fetch(baseHS+'api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'privateRoad',order:r.id})}).then(x=>x.json()))
   const result=await roadCache.get(key)
   if(!result.road)throw Error()
   if(!el.isConnected)return
   const line=L.polyline(roadFor(result),{color:'#0073bc',weight:5,interactive:false}).addTo(m)
   m.attributionControl.addAttribution('OSRM')
   if(!moved&&!m.manuallyMoved&&!el.querySelector('.gpsBus'))m.fitBounds(line.getBounds().extend(m.getBounds()),{animate:false,maxZoom:16})
   status.textContent='مسار القيادة · '+(result.road.distance/1000).toFixed(1)+' كم'
  }catch{
   roadCache.delete(key)
   status.innerHTML='<button type="button">تعذر تحميل الطريق · إعادة المحاولة</button>'
   status.firstChild.onclick=load
  }
 }
 const show=()=>{if(el.isConnected){m.invalidateSize();load()}}
 if(!window.IntersectionObserver)return show()
 const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){observer.disconnect();show()}})
 m.once('unload',()=>observer.disconnect())
 observer.observe(el)
}
function installVisible(){
 const btn=document.getElementById('installHome')
 if(btn)btn.hidden=!!(navigator.standalone||matchMedia('(display-mode: standalone)').matches||localStorage.getItem('hs-installed'))
}
window.addEventListener('appinstalled',()=>{localStorage.setItem('hs-installed','1');installHS=null;installVisible();dialog.close()})
window.addEventListener('beforeinstallprompt',()=>{localStorage.removeItem('hs-installed');installVisible()})
async function installApp(){
 if(installHS){
  const prompt=installHS
  installHS=null
  await prompt.prompt()
  return
 }
 const apple=/iphone|ipad|ipod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 pop('<div class="installBox"><img width="84" height="84" src="'+baseHS+'icon-192.png" alt="High Speed"><h2>تحميل تطبيق High Speed</h2><p>'+(apple?'افتح الموقع في Safari واضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية، وبعدها إضافة.':!isSecureContext?'افتح الموقع عبر HTTPS عشان تقدر تثبّت التطبيق.':'من قائمة المتصفح اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». لو الاختيار مش ظاهر جرّب فتح الموقع في Chrome أو Edge.')+'</p></div>')
}


const adminViews=new Map()
function enableOpsMap(map,el){
 const id=page+'-'+(el.dataset.map||el.dataset.request||'fleet')
 map.scrollWheelZoom.enable()
 map.dragging.enable()
 map.touchZoom.enable()
 map.doubleClickZoom.enable()
 const prev=adminViews.get(id)
 if(prev)map.setView(prev.center,prev.zoom,{animate:false})
 const remember=()=>{
  if(!map.getContainer().isConnected)return
  adminViews.set(id,{center:map.getCenter(),zoom:map.getZoom()})
 }
 map.on('dragstart zoomstart',()=>{if(!map.autoFit)map.manuallyMoved=true})
 map.on('moveend',()=>{if(map.manuallyMoved)remember()})
 map.manuallyMoved=!!prev
 const resize=new ResizeObserver(()=>{if(el.isConnected)map.invalidateSize({animate:false,pan:true})})
 resize.observe(el)
 map.once('unload',()=>resize.disconnect())
}
function gpsLabel(r){
 if(r.code&&admin()){
  const messages={10007:'الحساب لا يملك صلاحية التتبع',10009:'طلبات كثيرة، انتظر التحديث التالي',10013:'الجهاز غير مصرح به لهذا الحساب',10014:'راجع ساعة الخادم',20001:'راجع حساب الموزع وكلمة المرور',20005:'رقم الجهاز غير موجود',20046:'انتهى اشتراك الجهاز'}
  return (messages[r.code]||'خطأ من iTrack')+' ('+r.code+')'
 }
 return ({live:'مباشر',offline:'الجهاز غير متصل',expired:'انتهى الاشتراك',never:'لم يتصل الجهاز بعد',missing:'لا توجد إحداثيات صالحة',unlisted:'لم يرجع الجهاز ضمن أجهزة الحساب',stale:'آخر موقع معروف',error:'تعذر الاتصال بخدمة iTrack'})[r.state]||'غير متاح'
}
function initFleetMap(el){
 const map=basicMap(el)
 map.setView([27.5,30.5],5,{animate:false})
}
function attachFleetMaps(){
 const fleetEl=document.querySelector('[data-fleet]')
 if(fleetEl&&window.L)initFleetMap(fleetEl)
 const targets=[]
 for(const map of maps){
  const el=map.getContainer(),a=el.dataset
  const all=admin()&&(el===fleetEl||page==='dash')
  const ride=a.map?trip(a.map):a.request?db.requests.find(r=>r.id===a.request):null
  if(admin()&&(all||a.request))enableOpsMap(map,el)
  if(!all&&!ride?.car)continue
  if(!db.user&&!(a.request?[ride]:db.orders.filter(o=>o.trip===ride.id)).some(o=>!o.closed&&o.status==='مؤكد'))continue
  const panel=document.createElement('div')
  panel.className='gpsPanel'
  el.after(panel)
  if(all){
   const controls=document.createElement('div')
   controls.className='mapActions'
   controls.innerHTML='<button type="button" class="outline">عرض الكل</button><button type="button" class="blue">تحديث المواقع</button>'
   panel.before(controls)
   const [fit,refresh]=controls.querySelectorAll('button')
   const initial=map.getBounds()
   const target={map,panel,ride,all,initial,markers:new Map(),refresh}
   fit.onclick=()=>{map.manuallyMoved=false;adminViews.delete(page+'-'+(el.dataset.map||'fleet'));fitVehicles(target,true)}
   refresh.onclick=()=>refreshFleet?.()
   targets.push(target)
  }else targets.push({map,panel,ride,markers:new Map()})
  panel.textContent='جاري تحديث المواقع…'
 }
 return targets
}
function fitVehicles(target,reset=false){
 const {map,markers,initial,ride}=target
 if(!reset&&(target.fitted||map.manuallyMoved||!markers.size))return
 const bounds=L.latLngBounds([...markers.values()].map(m=>m.getLatLng()))
 if(ride||!markers.size)bounds.extend(initial||map.getBounds())
 map.autoFit=true
 if(bounds.isValid())map.fitBounds(bounds,{animate:false,padding:[35,35],maxZoom:15})
 map.autoFit=false
 target.fitted=markers.size>0
}
let refreshFleet

