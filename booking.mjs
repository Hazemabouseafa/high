import {randomBytes} from 'node:crypto'
const id=()=>randomBytes(16).toString('hex')
const check=(x,message='راجع البيانات')=>{if(!x)throw Error(message)}
const label=x=>typeof x==='string'&&/^[\p{L}\p{M}0-9٠-٩ ._-]{1,64}$/u.test(x.trim())?x.trim():''
const pos=x=>Array.isArray(x)&&x.length===2&&x.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=(i?180:85))
const valid=o=>!['مرفوض','ملغي'].includes(o.status)
const pending='قيد المراجعة',confirmed='مؤكد'
const owned=(s,o)=>!!s.rider&&o.owner===s.rider.id
const overlaps=(a,b)=>a.from<b.to&&a.to>b.from
const vehicle=(d,name)=>d.users.find(v=>v.cap&&v.name===name)
const live=new Map()
export function migrate(d){
 d.requests??=[]
 for(const v of d.users)if(v.cap)v.kind??=v.cap===14?'fixed':'bus'
 for(const t of d.trips){
 const taken=new Set()
 for(const o of d.orders.filter(o=>o.trip===t.id&&valid(o))){
 o.from??=Math.max(0,t.stops.indexOf(o.stop));o.to??=t.stops.length-1
 if(!o.seats)o.seats=Array.from({length:t.cap},(_,i)=>i+1).filter(n=>!taken.has(n)).slice(0,o.qty)
 o.seats.forEach(n=>taken.add(n));o.names??=o.seats.map(()=>o.name)
 }
 }
}
function capture(p){
 check(label(p.name)&&/^01[0125]\d{8}$/.test(p.phone),'راجع الاسم ورقم الموبايل')
 return {name:label(p.name),phone:p.phone}
}
import {configure} from './itrack.mjs'
export function carInfo(v,p,users=[]){
 if(p.imei!==undefined){
 const imei=String(p.imei).trim()
 check(!imei||/^\d{15}$/.test(imei),'رقم الجهاز لازم يكون خمسة عشر رقما')
 check(!imei||!users.some(x=>x!==v&&x.imei===imei),'الجهاز مرتبط بسيارة أخرى')
 v.imei=imei
 }
 check(['fixed','bus','sedan'].includes(p.kind)&& (p.kind!=='fixed'||v.cap===14),'الخط الثابت يحتاج سيارة بسعة أربعة عشر مقعدا')
 check(!p.model||label(p.model));check(!p.plate||label(p.plate))
 check(!p.photo||/^\/uploads\/[a-f0-9]{24}\.(?:jpg|png|webp)$/.test(p.photo)||/^https:\/\/[a-z0-9.-]+\/[\w./%?=&+-]+$/i.test(p.photo))
 Object.assign(v,{kind:p.kind,model:label(p.model),plate:label(p.plate),photo:p.clearPhoto?'':(p.photo||'')})
 if(p.clearGPS){delete v.gps;delete v.expiry}
 else if(p.gps||v.gps){
 if(p.gps){
 const u=new URL(p.gps)
 check(['http:','https:'].includes(u.protocol)&&['itrack.top','www.itrack.top'].includes(u.host)&&!u.username&&!u.password&&u.pathname==='/page/share.jsp'&&u.searchParams.get('token'),'استخدم رابط مشاركة صحيح من آي تراك')
 v.gps=u.href
 }
 check(Number.isFinite(p.expiry),'حدد انتهاء رابط التتبع')
 v.expiry=p.expiry
 }
}
const tracking=(d,o)=> {
 const t=o.trip?d.trips.find(x=>x.id===o.trip):o
 const v=vehicle(d,t?.car)
 if(!o.droppedAt&&o.status===confirmed&&t.state!=='انتهت'&&Date.now()>=t.start&&Date.now()<t.end&&v?.gps&&v.expiry>Date.now())return v.gps
}
export function gpsLink(d,s,key){
 const o=[...d.orders,...d.requests].find(x=>x.id===key)
 return o&&owned(s,o)&&tracking(d,o)
}
export function perform(d,p,s){
 const admin=s.user==='admin',driver=s.user&&!admin,rider=s.rider
 const o=d.orders.find(x=>x.id===p.order),r=d.requests.find(x=>x.id===p.order)
 const t=d.trips.find(x=>x.id===(o?.trip||p.trip))
 const mayEdit=o&&(admin||owned(s,o))&&!o.boarded&&t.state==='مفتوحة'&&valid(o)
 switch(p.action){
 case 'itrackConfig':configure(d,p,s);break
 case 'seatMode':
 check(admin&&t&&t.state==='مفتوحة'&&typeof p.enabled==='boolean')
 t.seatSelection=p.enabled
 break
 case 'googleConfig':
 check(admin&&s.safe,'استخدم اتصالا آمنا لحفظ بيانات جوجل')
 check(/^[\w-]+\.apps\.googleusercontent\.com$/.test(p.clientId))
 check(p.secret?.length>=8||d.google?.clientId===p.clientId&&d.google.secret,'أدخل السر الخاص بالتطبيق')
 d.google={clientId:p.clientId,secret:p.secret||d.google.secret};break
 case 'vehicle':{
 const v=vehicle(d,p.name);check(admin&&v)
 check(v.kind===p.kind||!d.trips.some(x=>x.car===v.name&&x.state!=='انتهت')&&!d.requests.some(x=>x.car===v.name&&valid(x)),'السيارة مرتبطة برحلة')
 carInfo(v,p,d.users);break
 }
 case 'book':case 'editBooking':{
 const edit=p.action==='editBooking'
 check(edit?mayEdit:rider&&!o,'سجل الدخول بجوجل أولا')
 check(t&&t.state==='مفتوحة'&&t.start>Date.now(),'الرحلة غير متاحة')
 const from=+p.from,to=+p.to,names=p.names.map(label)
 let seats=p.seats
 if(!admin&&t.seatSelection===false){
  const used=new Set(d.orders.filter(a=>a!==o&&a.trip===t.id&&valid(a)&&overlaps(a,{from,to})).flatMap(a=>a.seats))
  const pool=new Set([...(o?.seats||[]),...Array.from({length:t.cap},(_,i)=>i+1)])
  seats=[...pool].filter(n=>!used.has(n)).slice(0,names.length)
  check(seats.length===names.length,'عدد المقاعد المتاحة غير كاف')
 }else check(Array.isArray(seats),'تم تفعيل اختيار المقاعد افتح الرحلة من جديد')
 check(t.stops[from]&&t.stops[to]&&from<to)
 check(seats.length&&names.length===seats.length&&names.every(Boolean)&&new Set(seats).size===seats.length&&seats.every(n=>Number.isInteger(n)&&n>=1&&n<=t.cap),'اختار المقاعد واكتب اسم كل راكب')
 check(!d.orders.some(a=>a!==o&&a.trip===t.id&&valid(a)&&overlaps(a,{from,to})&&a.seats.some(n=>seats.includes(n))),'المقعد محجوز في الجزء ده اختار مقعد تاني')
 if(p.pin)check(pos(p.pin))
 const data={...capture(p),from,to,seats,names,qty:seats.length,stop:t.stops[from],pin:p.pin||null,pickup:p.pin?'بانتظار السائق':'من المحطة',status:edit&&admin?o.status:pending}
 if(edit){Object.assign(o,data);live.delete(o.id)}
 else d.orders.unshift({...data,id:id(),owner:rider.id,trip:t.id})
 break
 }
 case 'cancelOrder':case 'deleteOrder':{
 const x=o||r
 check(x&&(!o||!o.boarded)&&(!r||r.state!=='انطلقت'&&r.state!=='انتهت'))
 if(p.action==='deleteOrder'){
 check(admin);const a=o?d.orders:d.requests;a.splice(a.indexOf(x),1)
 }else{check(o?mayEdit:owned(s,r)&&valid(r));x.status='ملغي'}
 live.delete(x.id);break
 }
 case 'dropoff':
 check(driver&&o?.boarded&&!o.droppedAt&&o.status===confirmed&&t?.car===s.user&&t.state==='انطلقت','راجع حالة الرحلة وصعود الركاب')
 o.droppedAt=Date.now()
 live.delete(o.id)
 break
 case 'pickup':
 check(driver&&o?.pin&&t.car===s.user&&o.status===confirmed&&!o.boarded&&t.state!=='انتهت')
 o.pickup=p.approve?'من موقعه':'من المحطة';break
 case 'share':{
 const x=o||r
 check(x&&owned(s,x))
 if(!p.point){live.delete(x.id);break}
 check(pos(p.point)&&x.status===confirmed&&!x.boarded&&(o?t:r).state!=='انتهت'&&Date.now()<(o?t:r).end&&Date.now()>=(o?t:r).start-3600000,'المشاركة متاحة من ساعة قبل الرحلة حتى الصعود')
 live.set(x.id,{point:p.point,at:Date.now()});break
 }
 case 'private':{
 check(rider&&!r||r&&(admin||owned(s,r))&&valid(r)&&!r.state)
 check(['bus','sedan'].includes(p.kind)&&pos(p.startPin)&&pos(p.endPin)&&String(p.startPin)!==String(p.endPin),'حدد نقطتين مختلفتين')
 check(Number.isFinite(p.start)&&p.start>Date.now()&&Number.isInteger(+p.qty)&&+p.qty>0&&+p.qty<=100)
 const data={...capture(p),kind:p.kind,start:p.start,qty:+p.qty,startPin:p.startPin,endPin:p.endPin,status:'بانتظار عرض السعر',car:null,price:null}
 if(r)Object.assign(r,data);else d.requests.unshift({...data,id:id(),owner:rider.id})
 break
 }
 case 'quote':case 'takeQuote':{
 const offering=p.action==='quote'
 check(r&&valid(r)&&!r.state&&r.start>Date.now()&&(offering?admin:owned(s,r)&&r.status==='عرض سعر'))
 if(offering){
 const v=vehicle(d,p.car)
 check(v?.kind===r.kind&&v.cap>=r.qty&&Number.isInteger(+p.price)&&+p.price>0&&Number.isFinite(p.end)&&p.end>r.start,'راجع السيارة والسعر وموعد الانتهاء')
 Object.assign(r,{price:+p.price,car:v.name,end:p.end,status:'عرض سعر'})
 }
 check(!d.requests.some(a=>a!==r&&a.car===r.car&&a.status===confirmed&&a.state!=='انتهت'&&a.start<r.end&&r.start<a.end),'العربية محجوزة في الموعد ده')
 if(!offering){r.status=confirmed;r.state='مفتوحة'}
 break
 }
 case 'decline':
 check(r&&!r.state&&(admin||owned(s,r)&&r.status==='عرض سعر'));r.status='مرفوض';break
 case 'privateAdvance':
 check(driver&&r?.car===s.user&&r.status===confirmed&&r.state!=='انتهت')
 r.state=r.state==='انطلقت'?'انتهت':'انطلقت';live.delete(r.id);break
 default:check(false)
 }
}
export function view(d,s){
 const admin=s.user==='admin',driver=s.user&&!admin
 const trips=d.trips.filter(t=>!driver||t.car===s.user).sort((a,b)=>a.start-b.start)
 const info=v=>({name:v.name,cap:v.cap,model:v.model,plate:v.plate,photo:v.photo,kind:v.kind})
 const show=o=>{
 const {owner,...rest}=o
 const t=o.trip?trips.find(t=>t.id===o.trip):o
 const loc=live.get(o.id)
 if(driver&&(o.boarded||!valid(o)||t.state==='انتهت'||o.status!==confirmed))delete rest.pin
 if(loc&&Date.now()-loc.at<90000&&t.end>Date.now()&&t.state!=='انتهت'&&!o.boarded&&o.status===confirmed&&(driver||owned(s,o)))rest.location=loc
 else if(loc&&(o.boarded||t.state==='انتهت'||Date.now()-loc.at>=90000))live.delete(o.id)
 return {...rest,closed:o.status===confirmed&&!!(o.droppedAt||t?.state==='انتهت'),track:!!(owned(s,o)&&tracking(d,o))}
 }
 return {user:s.user,rider:s.rider||null,itrackReady:admin&&!!d.itrack,googleReady:!!d.google,clientId:admin?d.google?.clientId:undefined,
 cars:admin?d.users.filter(v=>v.cap).map(v=>({...info(v),imei:v.imei,expiry:v.expiry})):[],
 trips:trips.map(t=>{
 const seats=d.orders.filter(a=>a.trip===t.id&&valid(a)).map(({from,to,status,seats})=>({from,to,status,seats}))
 const v=vehicle(d,t.car)
 return {...t,vehicle:v&&info(v),occupancy:seats,left:t.cap-new Set(seats.flatMap(a=>a.seats)).size}
 }),
 orders:d.orders.filter(o=>admin||(driver?trips.some(t=>t.id===o.trip)&&valid(o):owned(s,o))).map(show),
 requests:d.requests.filter(r=>admin||(driver?r.car===s.user&&r.status===confirmed:owned(s,r))).map(show)}
}
