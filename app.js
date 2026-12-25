const [forward,backward]=[[[30.062275,31.247326],[30.053996,31.237555],[30.067233,31.138099],[30.048441,31.051221],[30.088593,30.973481],[30.073042,30.93953],[30.087386,30.877207],[30.130177,30.872911],[30.227754,30.741451],[30.233586,30.709857],[30.322183,30.532814],[30.358906,30.435417],[30.391416,30.377973],[30.442631,30.32694],[30.480675,30.267518],[30.532254,30.224495],[30.822665,29.920168],[31.034754,29.783284],[31.045077,29.783751],[31.078125,29.841334],[31.159932,29.932431],[31.172748,29.907605],[31.181057,29.908073],[31.186363,29.920297],[31.201824,29.916325],[31.211024,29.948919]],[[31.211024,29.948919],[31.197503,29.952952],[31.180595,29.927409],[31.163437,29.933077],[31.077384,29.839977],[31.045241,29.783568],[31.034843,29.782738],[30.822532,29.919878],[30.532095,30.224207],[30.481401,30.266092],[30.442352,30.326803],[30.39065,30.378668],[30.358677,30.435219],[30.322188,30.531948],[30.232979,30.710499],[30.227659,30.741025],[30.130457,30.872165],[30.087476,30.875994],[30.073131,30.924794],[30.107958,30.987526],[30.09122,31.049225],[30.101105,31.097971],[30.100616,31.188981],[30.112422,31.220838],[30.092857,31.275791],[30.074084,31.272711],[30.062275,31.247326]]];
const $=s=>document.querySelector(s),root=$('#root'),dialog=$('dialog')
const I=n=>'<i data-lucide="'+n+'"></i>'
const B=(action,label,icon='',cl='',id='')=>`<button type="button" data-a="${action}" data-id="${id}" class="${cl}">${icon?I(icon):''}${label}</button>`
const brand=`<span class="brand"><span></span><strong dir="ltr">High Speed<small>Transportation</small></strong></span>`
const inp=(n,label,type='text',attr='')=>`<label>${label}<input name="${n}" type="${type}" required ${attr}></label>`
const options=(l,x)=>l.map(v=>`<option ${v===x?'selected':''}>${v}</option>`).join('')
const sel=(n,label,l,x)=>`<label>${label}<select name="${n}">${options(l,x)}</select></label>`
const submit=(s,i='arrow-left')=>`<button class="orange">${s} ${I(i)}</button>`
const unique=a=>Array.from(new Set(a)),day=t=>new Date(+t).toLocaleDateString('sv-SE'),date=t=>new Date(+t).toLocaleDateString('ar-EG-u-nu-latn',{month:'long',day:'numeric'}),time=t=>new Date(+t).toLocaleTimeString('ar-EG-u-nu-latn',{hour:'2-digit',minute:'2-digit'})
const path=t=>t.stops[0]+' ← '+t.stops.at(-1)
const openTrips=()=>db.trips.filter(t=>t.start>Date.now()&&t.state==='مفتوحة')
const staffEntry=location.pathname.replace(/\/$/,'').toLowerCase()==='/staff'
function riderEntry(compact=false){
 if(db.rider)return B('mine',compact?'':lang?'My account':'حسابي','user-round')
 return B('googleLogin',compact?'':lang?'Sign in with Google':'دخول بجوجل','log-in')
}
let db,page='home',filter={},chosen='',maps=[],busy=false,queued=false,anim,notice,edit,lang=false
const trip=id=>db.trips.find(t=>t.id===id),pending=o=>o.status==='قيد المراجعة',admin=()=>db.user==='admin'
const points={__proto__:null,'رمسيس':[30.0626,31.247],'محرم بك':[31.181,29.908],'سموحة':[31.211,29.949],'القاهرة':[30.045,31.236],'الإسكندرية':[31.201,29.918],'طنطا':[30.786,31.001],'بنها':[30.465,31.185],'دمنهور':[31.037,30.47],'كفر الدوار':[31.131,30.13],'الجيزة':[30.012,31.211]}
function coords(t){return t.points||t.stops.map(n=>points[n])}
function roadFor(t){
 if(t.demo)return t.stops.length===3?forward:backward
 if(!t.road?.geometry)return []
 const str=t.road.geometry, line=[]
 let i=0,a=0,b=0
 function delta(){
 let n=0,k=0,c
 do{c=str.charCodeAt(i++)-63;n|=(c&31)<<k;k+=5}while(c>=32)
 return (n&1)?~(n>>1):n>>1
 }
 while(i<str.length){a+=delta();b+=delta();line.push([a/1e6,b/1e6])}
 return line
}
const mapEl=t=>`<div class="map" data-map="${t.id}"></div>`
function drawMap(el,t,pick){
 const pairs=coords(t).map((p,i)=>[p,t.stops[i]]).filter(a=>a[0])
 if(!pairs.length&&!pick){el.textContent='لم يتم تحديد إحداثيات المحطات';return}
 const map=L.map(el,{scrollWheelZoom:!!db.user,zoomAnimation:false,attributionControl:false,zoomControl:true});maps.push(map)
 L.control.attribution({prefix:false}).addTo(map)
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',maxZoom:19}).addTo(map)
 const pts=pairs.map(a=>a[0])
 if(pick){map.setView(pts[0]||[30.55,30.75],pts.length?13:7);map.on('click',e=>pick([e.latlng.lat,e.latlng.lng]))}
 const route=pick?[]:roadFor(t)
 if(!pick)map.fitBounds([...pts,...route],{padding:[55,65],maxZoom:14})
 if(route.length>1){
 L.polyline(route,{color:'white',weight:10}).addTo(map)
 const line=L.polyline(route,{color:'#008df4',weight:6}).addTo(map).getElement()
 map.attributionControl.addAttribution('OSRM'+(t.road?' · '+(t.road.distance/1000).toFixed(1)+' كم':''))
 el.track={map,route,line}
 if(line&&!reduced){let l=line.getTotalLength();gsap.fromTo(line,{strokeDasharray:l,strokeDashoffset:l},{strokeDashoffset:0,duration:1.45,onComplete:()=>gsap.set(line,{clearProps:'strokeDasharray,strokeDashoffset'})})}
 }
 pairs.forEach(([p,n],i)=>{let dot=L.circleMarker(p,{color:'#ff7400',radius:7,weight:4,fillColor:'white',fillOpacity:1}).addTo(map)
 dot.bindTooltip(n,{permanent:!i||i===pairs.length-1,direction:i?'top':'bottom',offset:[0,i?-9:9]})})
}
function home(){
 let list=openTrips(),from=unique(list.flatMap(t=>t.stops.slice(0,-1))),to=unique(list.flatMap(t=>t.stops.slice(1)))
 let f=filter.from||from[0],end=filter.to||list[0]?.stops.at(-1),t=list.find(x=>x.stops.slice(0,-1).includes(f)&&x.stops.at(-1)===end&&(!filter.day||day(x.start)===filter.day))||list[0]
 return `<div class="stage" data-ride="${rides[serviceIndex]}" data-lang="${lang?'en':'ar'}"><div class="vista" aria-hidden="true"><div class="view fixed"></div><div class="view bus"></div><div class="view sedan"></div></div><header>${brand}<nav>${B('home',lang?'Home':'الرئيسية','house','selected')}${B('services',lang?'Services':'خدماتنا','bus')}${B('mine',lang?'Bookings':'حجوزاتي','ticket')}${riderEntry()}</nav><div class="headerTools"><button id="installHome" type="button" data-a="installApp" class="blue">${I('download')}${lang?'Install app':'تحميل التطبيق'}</button>${B('lang',lang?'عربي':'EN','globe')}</div></header>
 <div class="copy" aria-live="polite">${headline()}</div>
 <div class="dock"><div class="dockHead"><div class="categories">${categoryTabs()}</div>${heroPicker()}</div><div class="privateCall" hidden></div>
 ${!list.length?'<div id="search" class="blankSearch"><span>'+I('calendar-clock')+(lang?'No scheduled departures available.':'مفيش رحلات ثابتة متاحة حاليًا.')+'</span>'+B('services',lang?'Private trips':'استكشف الرحلات الخاصة','arrow-left','orange')+'</div>':`<form id="search">${sel('from',I('map-pin')+(lang?'From':'من'),from,f)}${B('swap','','arrow-right-left','swap')}${sel('to',I('map-pin')+(lang?'To':'إلى'),to,end)}
 ${inp('day',I('calendar-days')+(lang?'Travel date':'تاريخ الرحلة'),'date','value="'+(filter.day||day(t?.start||Date.now()))+'"')} ${submit(lang?'Find a trip':'ابحث عن رحلة','search')}</form>`}</div>${B('down',lang?'Explore':'اكتشف المزيد','arrow-down','down')}</div>
 <section id="routes"><div class="sectionHead"><h2>هتسافر إزاي؟</h2><span>اختار الخدمة المناسبة لرحلتك</span></div>${services()}<div class="row"><h2>خريطة الرحلات</h2>${B('results','كل الرحلات','arrow-left','blue')}</div><div class="split">${t?mapEl(t):''}<div>${list.slice(0,3).map(card).join('')||empty}</div></div></section><footer>${brand}${B('mine','حجوزاتي','ticket')}${B('installApp','تحميل التطبيق','download')}</footer>`
}
const empty='<p class="box">لا توجد بيانات حاليًا</p>'
function card(t){
 const from=t.stops.slice(0,-1).includes(filter.from)?filter.from:t.stops[0]
 const to=t.stops.indexOf(filter.to)>t.stops.indexOf(from)?t.stops.indexOf(filter.to):t.stops.length-1
 const left=seatInfo(t,t.stops.indexOf(from),to).filter(x=>!x).length
 return `<article class="box"><small>${date(t.start)} · ${t.car} ${t.demo?' · تجريبي':''}</small><div class="row"><div><b>${time(t.times?.[t.stops.indexOf(from)]||t.start)}</b><small>${from}</small></div><div class="rail">${I('bus-front')}</div><div><b>${t.times?time(t.times[to]):to===t.stops.length-1?time(t.end):"محطة"}</b><small>${t.stops[to]}</small></div></div><div class="row dashed">${left?B('book','اختيار','chevron-left','orange',t.id):'مكتملة'}<span>${I('armchair')} ${left} متاحة</span><b>${t.price} ج.م</b></div></article>`
}
function client(){
 let t=trip(chosen),l=openTrips().filter(x=>!filter.day||x.stops.slice(0,-1).includes(filter.from)&&x.stops.indexOf(filter.to)>x.stops.indexOf(filter.from)&&day(x.start)===filter.day)
 let head=`<header>${B('home','','house')}${brand}${riderEntry(true)}</header>`
 if(page==='login')return `<div class="login">${B('home','الرئيسية','house')}<div class="auth">${brand}<img src="/logo" alt="High Speed"><div class="vanDark"></div><form id="login"><h2>${I('bus-front')} دخول فريق التشغيل</h2>${inp('name','اسم المستخدم أو اسم السيارة','text','autocomplete="username"')}${loginPass}${submit('دخول','log-in')}</form></div></div>`
 let body=''
 if(page==="services")body="<h2>منين تحب تبدأ؟</h2>"+services()+(db.rider?B("mine","رحلاتي","ticket","blue"):googlePanel())
 if(page==="private")body=privateForm()
 if(page==='results')body=`<h2>الرحلات المتاحة</h2><div class="row ice">${filter.day?filter.from+' ← '+filter.to+' · '+date(Date.parse(filter.day+'T12:00')):'كل المواعيد'}${B('home','تعديل البحث','pencil','outline')}</div>${l.map(card).join('')||'مفيش رحلة مطابقة. '+B('all','عرض كل الرحلات')}`
 if(page==='book')body=t?booking(t):empty
 if(page==='mine')body=mine()
 return head+'<section class="narrow">'+body+'</section>'
}
const loginPass=inp('pass','كلمة المرور','password','autocomplete="current-password"')
const pass=inp('pass','كلمة المرور','password','minlength="12"')

function status(o){return `<span class="pill ${pending(o)?'wait':o.status==='مرفوض'?'bad':''}">${o.closed?'تم الإغلاق':o.boarded?'تم الصعود':o.status}</span>`}
const titles={seating:'توزيع المقاعد',quotes:'الرحلات الخاصة',dash:'نظرة عامة',trips:'الرحلات',orders:'طلبات الحجز',cars:'السيارات',settings:'الإعدادات',add:'إضافة رحلة'}
// Keep the approval queue visible without replacing an open trip form.
function approvalNotice(data){
 const count=data.orders.filter(pending).length
 const quotes=(data.requests||[]).filter(r=>r.status==='بانتظار عرض السعر').length
 return count||quotes?'<div class="approvalNotice">'+I('bell-ring')+'<strong>طلبات قيد المراجعة</strong>'+
 (count?B('orders','حجوزات بانتظار موافقتك ('+count+')','tickets'):'')+
 (quotes?B('quotes','رحلات خاصة بانتظار التسعير ('+quotes+')','banknote'):'')+'</div>':''
}

const foldPlace=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g,'').replace(/[ىئ]/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\p{L}\d]+/gu,' ').trim().replace(/(^| )ال(?=..)/g,'$1')
let placeIndex,placeLoad
function placeEntry(name,area,p,alias=''){
 const key=foldPlace(name)
 return {name,area,p,key,terms:foldPlace(name+' '+area+' '+alias)}
}
function loadPlaces(){
 if(!placeLoad)placeLoad=fetch(baseHS+'places.json').then(r=>r.json()).then(({gov,places})=>{
  placeIndex=places.map(([name,g,a,b,alias])=>placeEntry(name,gov[g],[a,b],alias))
 }).catch(()=>{placeLoad=null})
 return placeLoad
}
function nearbySpelling(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false
 let i=0
 while(i<a.length&&a[i]===b[i])i++
 if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
 return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1)
}
function stationMatches(value){
 const q=foldPlace(value),words=q.split(' '),matches=[]
 const known=Object.entries(points).filter(([,p])=>p).map(([n,p])=>placeEntry(n,'محطة معروفة',p))
 for(const item of known.concat(placeIndex||[])){
  const {key,terms}=item
  const score=key===q?0:key.startsWith(q)?1:key.includes(q)?2:words.every(w=>terms.includes(w))?3:4
  if(score===4&&(words.length>6||!words.every(w=>terms.includes(w)||key.split(' ').some(k=>nearbySpelling(w,k)))))continue
  matches.push({item,score})
 }
 const seen=new Set()
 return matches.sort((a,b)=>a.score-b.score).map(m=>m.item).filter(m=>{
  const id=m.key+'|'+m.area
  if(seen.has(id))return false
  seen.add(id);return true
 }).slice(0,20)
}
function setupStations(){
 const form=$('#trip')
 if(!form)return
 const loading=loadPlaces()
 form.querySelectorAll('.station [name=n]').forEach((input,i)=>{
  const row=input.closest('.station'),box=document.createElement('div')
  box.className='placeChoices';box.hidden=true;row.after(box)
  let active=-1,items=[]
  function close(){box.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
  function pick(j){
   const {name,p}=items[j]
   input.value=name;sync();edit.rows[i].p=p
   row.querySelector('[data-a=pin]').classList.add('blue')
   close()
  }
  function show(){
   if(document.activeElement!==input)return
   items=stationMatches(input.value);active=-1
   input.removeAttribute('aria-activedescendant')
   box.innerHTML='<div role="listbox" id="choices-'+i+'">'+items.map(({name,area},j)=>'<div role="option" id="place-'+i+'-'+j+'" data-choice="'+j+'">'+safe(name)+'<small>'+safe(area)+'</small></div>').join('')+'</div><small>'+(items.length?'راجع الدبوس لتحديد نقطة الركوب بدقة':placeIndex?'جرّب اسم أقصر أو حدّد المكان بالدبوس':'البحث المحلي محدود حاليًا، استخدم الدبوس')+' · GeoNames CC BY 4.0</small>'
   box.hidden=false;input.setAttribute('aria-expanded','true')
  }
  loading.then(show)
  input.onfocus=show;input.onblur=close
  input.oninput=()=>{row.querySelector('[data-a=pin]').classList.toggle('blue',!!points[input.value.trim()]);show()}
  box.onmousedown=e=>e.preventDefault()
  box.onclick=e=>{const option=e.target.closest('[data-choice]');if(option)pick(+option.dataset.choice)}
  input.onkeydown=e=>{
   if(e.key==='Escape')return close()
   if(e.key==='Enter'&&!box.hidden){e.preventDefault();if(active>=0)pick(active);else close();return}
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault();if(box.hidden)show()
   if(!items.length)return
   active=e.key==='ArrowDown'?(active+1)%items.length:active<=0?items.length-1:active-1
   box.querySelectorAll('[role=option]').forEach((el,j)=>el.setAttribute('aria-selected',j===active))
   const el=box.querySelector('[aria-selected=true]')
   input.setAttribute('aria-activedescendant',el.id);el.scrollIntoView({block:'nearest'})
  }
 })
}


function ops(){
 const {orders,trips,cars}=db,t=trip(chosen)||trips.find(t=>t.state!=='انتهت')||trips[0],today=trips.filter(x=>day(x.start)===day(Date.now()))
 const table=`<div class="box scroll"><h3>${I('tickets')} أحدث طلبات الحجز</h3><table><thead><tr>${['رقم الطلب','الراكب','المسار','السيارة','الموعد','الحالة','الإجراءات'].map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>${[...orders].sort((a,b)=>Number(pending(b))-Number(pending(a))).map(o=>{const x=trip(o.trip);return `<tr><td>HS-${o.id.slice(0,6)}<small>${o.seats?.map(num).join(' · ')||''}</small></td><td>${o.name}<small>${o.phone} · ${o.qty} مقعد</small></td><td>${o.stop} ← ${x.stops[o.to]||x.stops.at(-1)}</td><td>${x.car}</td><td>${date(x.start)} · ${time(x.start)}</td><td>${status(o)}</td><td>${orderButtons(o)}${pending(o)?B('accept','قبول','check','green',o.id)+B('reject','رفض','x','red',o.id):'—'}</td></tr>`}).join('')}</tbody></table>${orders.length?'':'لا توجد طلبات بعد'}</div>`
 const list=`<div class="box"><h3>${I('bus')} الرحلات المجدولة</h3>${trips.map(x=>`<div class="departure"><button data-a="focus" data-id="${x.id}" class="row ${t===x?'ice':''}"><span>${x.car} · ${path(x)}<small>${date(x.start)} | ${time(x.start)} · ${x.state} ${x.demo?'· تجريبي':''}</small></span><span>${x.cap-x.left} / ${x.cap}<progress value="${x.cap-x.left}" max="${x.cap}"></progress></span></button>${page==='trips'&&x.state==='مفتوحة'?B('seatMode',x.seatSelection===false?'اختيار المقاعد معطّل · تفعيل':'اختيار المقاعد مفعّل · تعطيل',x.seatSelection===false?'toggle-left':'toggle-right',x.seatSelection===false?'outline':'blue',x.id):''}${page==='trips'&&!orders.some(o=>o.trip===x.id)?B('remove','حذف','trash','red',x.id):''}</div>`).join('')}</div>`
 let content=page==='dash'?`<div class="stats">${[['رحلات اليوم',today.length,'bus'],['طلبات جديدة',orders.filter(pending).length,'ticket'],['المقاعد المحجوزة',orders.reduce((n,o)=>n+(o.status==='مؤكد'?o.qty:0),0),'armchair']].map(([s,n,i])=>`<div class="box row"><div>${s}<strong>${n}</strong></div>${I(i)}</div>`).join('')}</div><div class="split">${list}<div class="opsMap">${t&&coords(t).some(Boolean)?mapEl(t):'<div class="map" data-fleet></div>'}</div></div>${table}`:page==='orders'?table:page==='trips'?list:page==='cars'?B('car','إضافة سيارة','plus','blue')+cars.map(c=>`<div class="box row"><b>${c.name}</b>${c.cap} مقعد<div class="van"></div></div>`).join(''):page==='add'?editor():B('password','تغيير كلمة المرور','lock')
 if(page==='seating')content=manifest()
 if(page==='quotes')content=privateList()
 if(page==='settings')content=settings()
 if(page==='cars')content=fleet()
 if(page==='dash'&&t)content=content.replace('<div class="split">','<div class="dispatch">'+B('seating','مقاعد '+t.car,'armchair','outline',t.id)+'</div><div class="split">')
 return `<div class="ops"><aside>${brand}${['dash','trips','orders','seating','quotes','cars','settings'].map((s,i)=>B(s,titles[s],['layout-dashboard','bus','tickets','armchair','banknote','car','settings'][i],page===s?'blue':'')).join('')}${B('logout','خروج','log-out')}</aside><section><div class="row bar"><div class="dashTitle"><small>${new Date().toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long'})}</small><h2>${page==='dash'?'لوحة التشغيل':titles[page]}</h2></div>${page==='add'?'':B('add','إضافة رحلة','plus','orange')}${B('orders',orders.filter(pending).length,'bell','inboxBtn')}<span>مدير التشغيل</span></div><div id="reviewQueue" role="status" aria-live="polite">${approvalNotice(db)}</div>${content}</section></div>`
}
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function editor(){
 const e=edit, fixed=db.cars.filter(v=>v.kind==='fixed'),c=fixed.find(v=>v.name===e.car)||fixed[0]
 return `<form id="trip" class="split"><div class="box"><h3>① المسار</h3><input readonly value="${safe(e.rows[0].n)} ← ${safe(e.rows.at(-1).n)}"><h3>② ترتيب المحطات</h3>${e.rows.map((r,i)=>`<div class="station" data-num="${i}"><input required autocomplete="off" role="combobox" aria-label="اسم المحطة" aria-expanded="false" aria-autocomplete="list" aria-controls="choices-${i}" name="n" placeholder="اسم المحطة" value="${safe(r.n)}"><input type="time" required name="at" value="${safe(r.at)}">${B('pin','','map-pin',r.p||points[r.n]?'blue':'',i)}${i?B('up','','arrow-up','',i):''}${e.rows.length>2?B('deleteStop','','x','',i):''}</div>`).join('')}${B('insert','إضافة محطة','plus','outline')}<div class="row">${inp('date','③ تاريخ الرحلة','date','value="'+e.date+'"')}${inp('price','④ سعر المقعد','number','min="1" value="'+e.price+'"')}</div>${sel('car','⑤ اختيار السيارة',fixed.map(v=>v.name),c.name)}</div>
 <div class="box preview"><h2>معاينة الرحلة</h2><div class="van"></div><h2>${c.name}</h2>${c.cap} مقعد<div class="box" id="preview"></div><label><input type="checkbox" name="seatSelection" ${e.seatSelection===false?'':'checked'}> السماح للراكب باختيار المقعد</label><h3>استقبال الطلبات</h3><p>✓ لوحة المدير</p><p>✓ لوحة سيارة ${c.name}</p>${submit('نشر الرحلة','send')}${B('draft','حفظ كمسودة','save','outline')}</div></form>`
}
function driver(){
 const ts=db.trips,t=trip(chosen)||ts.find(x=>x.state!=='انتهت')||ts[0],orders=db.orders.filter(o=>o.trip===t?.id),count=db.orders.filter(pending).length
 const head=`<header>${B('menu','','menu')}<b>${I('bus')} ${db.user}</b>${B('alerts',count,'tickets')}</header>`
 if(page==='seating')return head+'<section class="narrow">'+B('drive','رحلات السيارة','arrow-right','blue',chosen)+manifest()+'</section>'
 if(!t)return head+'<section class="narrow">'+privateList()+'</section>'
 let list=page==='manifest'
 return head+`<section class="narrow"><h2>${I(list?'users':'calendar-days')} ${list?'قائمة الركاب':'رحلات السيارة'}</h2><select id="choose">${ts.map(x=>`<option value="${x.id}" ${t===x?'selected':''}>${date(x.start)} · ${time(x.start)} · ${path(x)}</option>`).join('')}</select>${list?'':mapEl(t)}
 <div class="row ice"><b>${path(t)}</b>${time(t.start)} · ${t.state}</div>
 ${rideTools(t)}${orders.filter(o=>list?o.status==='مؤكد':pending(o)).map(o=>`<div class="box">${list?'':'<strong class="alert">طلب حجز جديد</strong>'}<div class="row"><div><b>${o.name}</b><small>HS-${o.id.slice(0,6)} · ${o.stop} · مقاعد ${o.seats.map(num)}</small>${status(o)}</div><a href="tel:${o.phone}">${I('phone')}</a>${list?boardingAction(o,t):''}</div></div>`).join('')|| (list?empty:'')}
 ${B(list?'drive':'manifest',list?'عرض الخريطة':'قائمة الركاب','users','blue',t.id)}
 ${t.state!=='انتهت'?B('advance',t.state==='مفتوحة'?'بدء الرحلة':'إنهاء الرحلة','play','navy',t.id):''}${privateList()}</section>`
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function icons(){lucide.createIcons()}
function render(reset=true){
 anim?.revert();maps.forEach(m=>m.remove());maps=[]
 if(reset)window.scrollTo(0,0)
 root.innerHTML=!staffEntry&&db.rider&&!db.rider.phone?phoneHS():page==='book'&&seatForm?'<header>'+B(admin()?'orders':'home','رجوع','arrow-right')+brand+'</header><section class="narrow">'+booking(trip(chosen))+'</section>':db.user?admin()?ops():driver():page==='home'?home():client()
 applyExperience();icons()
 document.querySelectorAll('[data-map]').forEach(el=>drawMap(el,trip(el.dataset.map)))
 afterFeatures();liveFleet();toolsHS();installVisible();if(page==='add'){sync();setupStations()}
 anim=gsap.context(()=>{
 if(reduced)return
 if($('.stage')){
 gsap.from('.copy>*',{opacity:0,y:32,stagger:.16,duration:.85})
 gsap.from('.dock',{opacity:0,y:24,duration:.7,delay:.2})
 }else if(reset)gsap.from('article,.stats,.ticket,.auth,.preview',{y:16,opacity:0,duration:.36,stagger:.05})
 },root)
}
function msg(s){const out=$('output');out.hidden=false;out.textContent=s;clearTimeout(notice);notice=setTimeout(()=>out.hidden=true,3300)}
function go(p,id=''){page=p;chosen=id;render()}
function pop(s){dialog.innerHTML=B('close','','x')+s;icons();dialog.showModal()}
function sync(){
 const f=$('#trip')
 edit.rows.forEach((r,i)=>{let row=f.querySelector('[data-num="'+i+'"]'),n=row.querySelector('[name=n]').value.trim();if(n!==r.n)r.p=null;r.n=n;r.at=row.querySelector('[name=at]').value})
 edit.seatSelection=f.elements.seatSelection.checked
 Object.assign(edit,Object.fromEntries(['date','price','car'].map(k=>[k,f.elements[k].value])))
 f.querySelector('[readonly]').value=edit.rows.map(r=>r.n).join(' ← ')
 $('#preview').textContent=edit.rows.map(r=>r.n+' '+r.at).join(' ← ')+' · '+edit.date+' · '+edit.price+' ج.م'
}
async function run(action='view',payload={}){
 const refresh=action==='view'&&db
 const preserve=()=>dialog.open||['book','login','add','private','settings'].includes(page)||document.activeElement.closest('form')
 if(busy||refresh&&preserve()&&!admin()){if(refresh)queued=true;return}
 busy=true;queued=false
 const publish=action==='trip'&&$('#trip .orange')
 if(publish){publish.disabled=true;publish.textContent='جاري حساب مسار القيادة…'}
 try{
 if(action==='logout'&&workerHS){try{const sub=await (await workerHS)?.pushManager.getSubscription();if(sub){payload.subscription={endpoint:sub.endpoint};await sub.unsubscribe()}}catch{}}
 const d=await (await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,action})})).json()
 if(d.error){if(dialog.open)alert(d.error);else msg(d.error);return}
 if(refresh&&admin()&&d.user===db.user&&preserve()){
  const queue=$('#reviewQueue')
  const notice=approvalNotice(d)
  if(queue&&queue.dataset.counts!==notice){
   queue.dataset.counts=notice;queue.innerHTML=notice;icons()
  }
  db.orders=d.orders;db.requests=d.requests;db.trips=d.trips;queued=true
  const bell=$('.inboxBtn')
  if(bell?.lastChild?.nodeType===3)bell.lastChild.textContent=d.orders.filter(pending).length
  return
 }
 if(refresh&&JSON.stringify(d)===JSON.stringify(db)&&!$('#reviewQueue[data-counts]'))return
 const changed=d.user!==db?.user||d.rider?.id!==db?.rider?.id
 db=d
 for(let t of db.trips)t.points?.forEach((p,i)=>points[t.stops[i]]??=p)
 if(changed||action==='logout'){adminViews.clear();page=d.user?admin()?'dash':'drive':'home';chosen='';filter={}}
 if(['book','editBooking','private'].includes(action))page=admin()?(action==='private'?'quotes':'orders'):'mine'
 if(staffEntry&&!d.user)page='login'
 if(action==='view'&&!refresh&&location.search.includes('auth=')){page='mine';history.replaceState(null,'','/');if(!d.rider)msg('تعذر تسجيل الدخول راجع إعدادات جوجل')}
 if(action==='trip'){page='trips';localStorage.removeItem('draft')}
 if(action==='share'){if(page==='mine')render(false);return}
 if(action==='logout'){sessionStorage.removeItem(intentKey);sessionStorage.removeItem('hs-notice');sessionStorage.removeItem('hs-staff')}
 if(action==='profile')page='mine'
 dialog.close();render(!refresh)
 if(action==='profile'||action==='login'||action==='view'&&!refresh){
  const notice=new URLSearchParams(location.search).get('booking')||sessionStorage.getItem('hs-notice')
  if(notice){if(staffEntry||new URLSearchParams(location.search).has('staff'))sessionStorage.setItem('hs-staff','1');history.replaceState(null,'',location.pathname);sessionStorage.setItem('hs-notice',notice);openHS(notice)}
  else if(d.rider&&!staffEntry)resumeHS()
 }
 if(d.domainMismatch)msg('دومين الموقع مختلف عن PUBLIC_URL في إعدادات النشر')
 if(action==='password'&&admin())msg('تم تغيير كلمة المرور. اسم الدخول الدائم '+db.adminLogin)
 else if(!refresh&&action!=='view'&&action!=='login')msg(action==='book'?'تم إرسال طلبك للمراجعة':'تم بنجاح')
 }catch(e){console.error(e);msg('تعذر تحميل البيانات')}finally{busy=false;if(publish){publish.disabled=false;publish.textContent='نشر الرحلة'}}
}

function watchGuide(){
 const modal=document.createElement('dialog')
 modal.className='bookingGuide'
 modal.setAttribute('aria-labelledby','guideTitle')
 modal.innerHTML='<div class="guideTitle"><strong id="guideTitle">'+(lang?'How to book?':'إزاي تحجز؟')+'</strong><button type="button" autofocus aria-label="'+(lang?'Close':'إغلاق')+'">'+I('x')+'</button></div><video controls playsinline src="'+baseHS+'booking-guide.mp4"></video>'
 document.body.append(modal)
 const video=modal.querySelector('video')
 modal.querySelector('button').onclick=()=>modal.close()
 modal.onclick=e=>{if(e.target===modal)modal.close()}
 modal.onclose=()=>{
  video.pause()
  video.removeAttribute('src')
  video.load()
  modal.remove()
 }
 icons()
 modal.showModal()
 video.play().catch(()=>{}) // Native controls remain available if autoplay is blocked.
}
document.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 const {a,id}=b.dataset,i=+id
 if(page==='add'&&b.closest('#reviewQueue')){sync();localStorage.setItem('draft',JSON.stringify(edit))}
 if(a==='home'&&staffEntry)return location.assign('/')
 if(['category','backShot','nextShot'].includes(a))return switchCategory(a,id)
 if(a==='installApp')return installApp()
 if(a==='dropoff'){
  const booking=db.orders.find(o=>o.id===id)
  if(booking&&confirm('تأكيد نزول كل ركاب الحجز وإغلاقه؟\n'+booking.names.join('، ')))run('dropoff',{order:id})
  return
 }
 if(a==='seatMode')return run('seatMode',{trip:id,enabled:trip(id).seatSelection===false})
 if(a==='watchGuide')return watchGuide()
 if(a==='googleLogin'){
  sessionStorage.removeItem(intentKey)
  sessionStorage.removeItem('hs-notice')
  sessionStorage.removeItem('hs-staff')
  if(!db.googleReady)return pop(googlePanel())
  return location.assign('/auth/google')
 }
 if(a==='close')return dialog.close()
 dialog.close()
 if(specialClick(a,id))return
 if(a==='lang'){lang=!lang;return render()}
 if(a==='swap'){let f=$('#search'),x=f.from.value,y=f.to.value,t=openTrips().find(t=>t.stops.slice(0,-1).includes(y)&&t.stops.at(-1)===x);if(!t)return msg('لا تتوفر رحلة عكسية');filter={from:y,to:x,day:day(t.start)};return render(false)}
 if(a==='down')return $('#routes').scrollIntoView({behavior:reduced?'instant':'smooth'})
 if(a==='all'||a==='results'&&page==='home'){filter={};return go('results')}
 if(a==='details'){let t=trip(id);return pop(t.stops.map((s,k)=>`<p>${I('map-pin')} ${s} ${coords(t)[k]?'<a target="_blank" rel="noopener" href="https://maps.google.com/?q='+coords(t)[k].join(',')+'">فتح الخريطة</a>':''}</p>`).join(''))}
 if(a==='menu')return pop(B('password','تغيير كلمة المرور','lock')+B('logout','خروج','log-out'))
 if(a==='alerts'){let o=db.orders.find(pending);return o?go('drive',o.trip):msg('لا توجد طلبات جديدة')}
 if(a==='password')return pop(`<form id="${a}">${a==='car'?inp('name','اسم السيارة')+inp('cap','عدد المقاعد','number','min=1 max=100'):''}${pass}<small>١٢ حرفًا على الأقل</small>${submit('حفظ')}</form>`)
 if(a==='focus'){adminViews.delete('dash-'+id);chosen=id;return page==='dash'?render(false):go('dash',id)}
 if(a==='add'){
 if(!db.cars.some(v=>v.kind==='fixed')){go('cars');return msg('أضف سيارة خط ثابت بسعة أربعة عشر مقعدا')}
 edit=JSON.parse(localStorage.getItem('draft'))||{date:day(Date.now()+86400000),price:180,car:db.cars[0].name,rows:[{n:'رمسيس',at:'07:00'},{n:'سموحة',at:'10:00'}]}
 }
 if(a==='draft'){sync();localStorage.setItem('draft',JSON.stringify(edit));return msg('تم حفظ المسودة على الجهاز')}
 if(['up','insert','deleteStop','pin'].includes(a)){
 sync();let r=edit.rows
 if(a==='pin'){pop('<h3>اضغط على موقع المحطة</h3><div class="map" id="pinMap"></div>');drawMap($('#pinMap'),{stops:[r[i].n],points:[r[i].p||points[r[i].n]]},p=>{r[i].p=p;dialog.close();render(false)});return}
 if(a==='insert')r.splice(-1,0,{n:'',at:''})
 if(a==='deleteStop')r.splice(i,1)
 if(a==='up')[r[i],r[i-1]]=[r[i-1],r[i]]
 return render(false)
 }
 if(['reject','remove','advance','board','accept','logout'].includes(a)){if(confirm('تأكيد الإجراء؟'))run(a,{trip:id,order:id});return}
 go(a,id)
}
document.oninput=e=>{if(e.target.closest('#trip'))sync()}
document.onchange=e=>{
 if(e.target.id==='autoQty'){
  for(const n of seatForm.seats)seatForm.names[n]=$('[name=seat'+n+']').value
  seatForm.seats=Array.from({length:+e.target.value},(_,i)=>i+1)
  $('#people').innerHTML=namesForm(trip(chosen));return
 }
 if(e.target.id==='leg'){segment=+e.target.value;return render(false)}
 if(e.target.id==='busTrip'){chosen=e.target.value;segment=0;return render(false)}
 if(['fromStop','toStop'].includes(e.target.name)){
 const t=trip(chosen),f=seatForm
 f.from=t.stops.indexOf($('[name=fromStop]').value);f.to=t.stops.indexOf($('[name=toStop]').value)
 if(f.to<=f.from)f.to=t.stops.length-1
 $('[name=toStop]').innerHTML=options(t.stops.slice(f.from+1),t.stops[f.to])
 f.seats=[];redrawSeats();return
 }
 if(e.target.id==='choose')go(page,e.target.value)
 if(e.target.name==='car'&&e.target.closest('#trip')){sync();render(false)}
 if(['from','to'].includes(e.target.name)){let f=$('#search'),t=openTrips().find(x=>x.stops.slice(0,-1).includes(f.from.value)&&x.stops.indexOf(f.to.value)>x.stops.indexOf(f.from.value));if(t)f.day.value=day(t.start)}
 if(e.target.closest('#search')){
  updateTravelDate()
  const f=$('#search'),p=Object.fromEntries(new FormData(f))
  const t=openTrips().find(x=>x.stops.slice(0,-1).includes(p.from)&&x.stops.indexOf(p.to)>x.stops.indexOf(p.from)&&day(x.start)===p.day)
  if(t){filter=p;if(t.id!==$('#routes .map')?.dataset.map)render(false)}
 }
}
document.onsubmit=e=>{
 e.preventDefault();let f=e.target,p=Object.fromEntries(new FormData(f))
 if(specialSubmit(f,p))return
 if(f.id==='search'){filter=p;return go('results')}
 if(f.id==='trip'){
 sync();let r=edit.rows,ps=r.map(x=>x.p||points[x.n])
 if(ps.includes(undefined)||ps.includes(null))return msg('حدد موقع المحطة الجديدة من زر الدبوس')
 let times=r.map(x=>Date.parse(edit.date+'T'+x.at))
 for(let j=1;j<times.length;j++)if(times[j]<times[0])times[j]+=86400000
 p={seatSelection:edit.seatSelection,car:edit.car,price:edit.price,stops:r.map(x=>x.n).join(','),points:ps,times,start:new Date(times[0]).toISOString(),end:new Date(times.at(-1)).toISOString()}
 }
 run(f.id,p)
}

run()
new EventSource('/events').onmessage=()=>setTimeout(()=>run(),400)
setInterval(()=>{if(!document.hidden&&(queued||!busy))run()},12000)

