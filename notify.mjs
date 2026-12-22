import * as push from 'web-push'
import {createHash} from 'node:crypto'
const deviceId=s=>createHash('sha256').update(s.id).digest('hex')
const principal=s=>s.user?'staff:'+s.user:s.rider?.id?'rider:'+s.rider.id:null
const entries=d=>[...d.orders,...d.requests]
const vehicle=t=>'staff:'+t.car
const rider=o=>'rider:'+o.owner
const admin='staff:admin'
export function setup(d){
 if(!d.vapid)d.vapid=push.generateVAPIDKeys()
 d.devices??=[]
 d.alerts??=[]
 d.profiles??=[]
}
export function profile(d,s){
 return d.profiles?.find(p=>p.id===s.rider?.id)?.phone
}
export function preferences(d,s,p){
 const who=principal(s)
 if(!who)throw Error('سجل الدخول أولا')
 if(p.action==='profile'){
  if(!s.rider||!/^01[0125]\d{8}$/.test(String(p.phone)))throw Error('راجع رقم الموبايل')
  d.profiles=d.profiles.filter(v=>v.id!==s.rider.id)
  d.profiles.push({id:s.rider.id,phone:String(p.phone)})
  return
 }
 const {endpoint,keys}=p.subscription||{}
 if(p.action==='unsubscribe'||p.action==='logout'){
  d.devices=d.devices.filter(v=>v.who!==who||!(v.sub.endpoint===endpoint||v.session===deviceId(s)))
  return
 }
 const url=new URL(endpoint)
 const hosts=/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/
 if(url.protocol!=='https:'||url.port||url.username||url.password||!hosts.test(url.hostname)||!/^[-\w]{87}$/.test(keys?.p256dh)||!/^[-\w]{22}$/.test(keys?.auth))throw Error('خدمة الإشعارات غير مدعومة')
 d.devices=d.devices.filter(v=>v.sub.endpoint!==endpoint&&v.session!==s.id)
 d.devices.push({who,session:deviceId(s),sub:{endpoint,keys:{p256dh:keys.p256dh,auth:keys.auth}}})
}
export function inbox(d,s){
 const who=principal(s)
 if(!who)return {}
 return {pushKey:d.vapid?.publicKey,subscribed:d.devices?.some(v=>v.session===deviceId(s)&&v.who===who),alerts:(d.alerts||[]).filter(a=>a.who===who).slice(0,20).map(({who,...a})=>a)}
}
export function events(before,d,p,s={}){
 const result=[]
 const add=(who,body,id)=>result.push({who,body,id,at:Date.now()})
 const all=entries(d),o=all.find(x=>x.id===p.order)||(['book','private'].includes(p.action)?all.find(x=>!entries(before).some(y=>y.id===x.id)):null)
 const t=o?.trip?d.trips.find(x=>x.id===o.trip):o
 if(o&&t){
  const detail=o.trip?t.stops[o.from]+' ← '+t.stops[o.to]+' · مقاعد '+o.seats.join('، '):'رحلة خاصة'
  if(['book','private','editBooking'].includes(p.action))add(admin,'طلب للمراجعة · '+detail,o.id)
  if(['accept','takeQuote'].includes(p.action)){
   add(rider(o),'تم تأكيد حجزك · '+detail,o.id)
   add(vehicle(t),'حجز مؤكد · '+detail,o.id)
   if(p.action==='takeQuote')add(admin,'تم قبول عرض السعر',o.id)
  }
  if(p.action==='quote')add(rider(o),'عرض سعر جديد · '+o.price+' جنيه',o.id)
  if(['reject','decline'].includes(p.action))add(p.action==='decline'&&s.rider?admin:rider(o),'تم رفض الطلب أو العرض',o.id)
  if(p.action==='cancelOrder'){
   add(admin,'تم إلغاء الحجز · '+detail,o.id)
   if(t.car)add(vehicle(t),'تم إلغاء الحجز · '+detail,o.id)
  }
  if(p.action==='dropoff')add(rider(o),'تم تأكيد النزول وإغلاق الحجز',o.id)
  if(p.action==='pickup')add(rider(o),'مكان الركوب · '+o.pickup,o.id)
 }
 if(['advance','privateAdvance'].includes(p.action)){
  const trip=p.action==='advance'?d.trips.find(x=>x.id===p.trip):o
  for(const x of all)if((x===trip||x.trip===trip.id)&&x.status==='مؤكد'&&!x.droppedAt)add(rider(x),'الرحلة '+trip.state,x.id)
 }
 return result
}
export function reminders(d,rows,now=Date.now()){
 const out=[]
 for(const o of entries(d)){
  const t=o.trip?d.trips.find(x=>x.id===o.trip):o
  if(!t||o.boarded||o.status!=='مؤكد'||t.state==='انتهت'||now<t.start-3600000||now>=t.end)continue
  const add=(kind,body)=>out.push({who:rider(o),id:o.id,at:now,body,kind})
  if(now<t.start&&t.state==='مفتوحة'&&!o.reminded)add('reminded','رحلتك خلال ساعة · التتبع يبدأ في الموعد المحدد')
  if(now<t.start)continue
  const point=o.trip?(o.pickup==='من موقعه'?o.pin:t.points?.[o.from]):o.startPin
  const car=rows.find(v=>v.car===t.car&&v.state==='live'&&now-v.at<120000)
  if(o.near||!point||!car||o.pickup==='بانتظار السائق')continue
  const [a,b]=point,[x,y]=car.point
  if(Math.hypot(a-x,(b-y)*Math.cos(a*Math.PI/180))*111195<=500)add('near','العربية في نطاق ٥٠٠ متر من نقطة الركوب')
 }
 return out
}
export function queue(d,list){
 for(const a of list){
  if(a.kind)entries(d).find(x=>x.id===a.id)[a.kind]=true
  d.alerts.unshift(a)
 }
 const counts=new Map()
 d.alerts=d.alerts.filter(a=>counts.set(a.who,(counts.get(a.who)||0)+1).get(a.who)<=20)
}
export function notifier(read,save,positions,broadcast){
 const update=fn=>{
  const d=structuredClone(read())
  fn(d);save(d);broadcast()
 }
 function deliver(list){
  for(const a of list)for(const v of read().devices.filter(v=>v.who===a.who)){
   const {publicKey,privateKey}=read().vapid
   Promise.resolve().then(()=>push.sendNotification(v.sub,JSON.stringify({body:a.body,id:a.id,staff:v.who.startsWith('staff:')}),{TTL:300,timeout:10000,vapidDetails:{publicKey,privateKey,subject:process.env.VAPID_SUBJECT||'https://hazem.my/highspeed'}})).catch(e=>{
    if([404,410].includes(e.statusCode)){
     try{update(d=>{d.devices=d.devices.filter(x=>x.sub.endpoint!==v.sub.endpoint)})}catch{console.warn('Push cleanup failed')}
    }else console.warn('Push delivery failed',e.statusCode||'network')
   })
  }
 }
 let busy=false
 async function tick(){
  if(busy)return
  busy=true
  try{
   const send=rows=>{
    const list=reminders(read(),rows)
    if(list.length){update(d=>queue(d,list));deliver(list)}
   }
   send([])
   const d=read(),now=Date.now()
   if(d.itrack&&entries(d).some(o=>{
    const t=o.trip?d.trips.find(t=>t.id===o.trip):o
    return t&&!o.near&&!o.boarded&&o.status==='مؤكد'&&t.state!=='انتهت'&&now>=t.start&&now<t.end
   }))send((await positions(read,{user:'admin'})).positions)
  }catch{console.warn('Reminder update failed')}finally{busy=false}
 }
 setInterval(tick,30000).unref()
 return deliver
}

