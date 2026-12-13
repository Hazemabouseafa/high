import http from 'node:http'
import fs from 'node:fs'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
const token=()=>randomBytes(18).toString('hex')
const hash=(p,s=token())=>s+':'+scryptSync(p,s,32).toString('hex')
const production=process.env.NODE_ENV==='production'
const port=Number(process.env.PORT||3080)
const configured=process.env.PUBLIC_URL?.trim()
const origin=production
 ? (configured ? new URL(/^https?:\/\//i.test(configured)?configured:'https://'+configured) : null)
 : new URL(configured||('http://localhost:'+port))
const dir=process.env.DATA_DIR||'.'
fs.mkdirSync(dir,{recursive:true})
const file=dir+'/transport.json', sessions=new Map()
setInterval(()=>{for(const [id,s] of sessions)if(s.until<Date.now())sessions.delete(id)},600000).unref()
function save(d){
 fs.writeFileSync(file+'.tmp',JSON.stringify(d),{mode:0o600})
 fs.renameSync(file+'.tmp',file)
}
let db
if(fs.existsSync(file)) db=JSON.parse(fs.readFileSync(file))
else {
 db={users:[],trips:[],orders:[]}
 if(!production){
 const secret=token().slice(0,20)
 db.users.push({name:'admin',key:hash(secret)})
 const carPass=token().slice(0,16)
 db.users.push({name:'الصقر 01',cap:14,key:hash(carPass)})
 for(let i=0;i<3;i++){
 const day=new Date();day.setDate(day.getDate()+1+i);day.setHours(7,0,0,0)
 const start=+day
 db.trips.push({id:token(),demo:true,car:'الصقر 01',cap:14,stops:i===1?['سموحة','رمسيس']:['رمسيس','محرم بك','سموحة'],start,end:start+10800000,price:180,state:'مفتوحة'})
 }
 fs.writeFileSync(dir+'/Access.txt','admin   '+secret+'\nالصقر 01   '+carPass+'\n',{flag:'wx',mode:0o600})
 }
 save(db)

}
const initialPasswordFile=dir+'/initial-admin.txt'
if(production&&!db.users.some(v=>v.name==='admin')){
 let password=process.env.ADMIN_PASSWORD
 if(!password||password.length<16){
  password=randomBytes(24).toString('base64url')
  fs.writeFileSync(initialPasswordFile,password+'\n',{mode:0o600})
  console.log('Initial admin password saved in '+initialPasswordFile+'. Change it after signing in.')
 }
 db.users.unshift({name:'admin',key:hash(password)})
 save(db)
}
const check=(x,msg='راجع البيانات')=>{if(!x)throw Error(msg)}
const clean=x=>typeof x==='string'&&/^[\p{L}\p{M}0-9٠-٩ ._-]{1,60}$/u.test(x.trim())?x.trim():''
const count=(x,max)=>Number.isInteger(+x)&&+x>0&&+x<=max
async function directions(points){
 const places=points.map(([lat,lng])=>lng.toFixed(6)+','+lat.toFixed(6)).join(';')
 let route
 try{
  const response=await fetch('https://router.project-osrm.org/route/v1/driving/'+places+'?overview=full&geometries=polyline6&steps=false',{signal:AbortSignal.timeout(14000),headers:{'User-Agent':'HighSpeedTransportationLocal/1.0'}})
  route=await response.json()
 }catch{throw Error('خدمة الطرق غير متاحة حاليا حاول النشر مرة أخرى')}
 check(route.code==='Ok'&&route.routes?.[0]?.geometry&&route.routes[0].legs.length===points.length-1&&route.routes[0].legs.every(x=>x.distance>0),'تعذر إيجاد طريق قيادة بين المحطات راجع الدبابيس')
 check(route.waypoints.every(x=>x.distance<500),'إحدى المحطات بعيدة عن الطريق حرك الدبوس إلى مكان أقرب')
 const {geometry,distance,duration}=route.routes[0]
 return {geometry,distance,duration}
}
function api(d,p,s,road){
 const admin=s.user==='admin', driver=s.user&&!admin
 const vehicle=d.users.find(v=>v.name===s.user)
 const trips=d.trips, orders=d.orders
 const available=t=>t.cap-orders.filter(o=>o.trip===t.id&&o.status!=='مرفوض').reduce((n,o)=>n+o.qty,0)
 const visible=o=>admin|| (driver?trips.some(t=>t.id===o.trip&&t.car===s.user):o.owner===s.id)
 const t=trips.find(t=>t.id===p.trip)
 const o=orders.find(o=>o.id===p.order)
 switch(p.action){
 case 'login':{
  const v=d.users.find(v=>v.name===p.name)
  check(v&&typeof p.pass==='string'&&timingSafeEqual(Buffer.from(hash(p.pass,v.key.split(':')[0])),Buffer.from(v.key)),'بيانات الدخول غير صحيحة')
  s.user=v.name;break
 }
 case 'logout':s.user=null;break
 case 'password':
  check(vehicle&&p.pass.length>=12);vehicle.key=hash(p.pass);break
 case 'car':
  check(admin&&clean(p.name)&&!d.users.some(v=>v.name===clean(p.name))&&count(p.cap,100)&&p.pass.length>=12)
  d.users.push({name:clean(p.name),cap:+p.cap,key:hash(p.pass)});break
 case 'trip':{
  const v=d.users.find(v=>v.name===p.car&&v.cap)
  const stops=p.stops.split(',').map(clean)
  const start=Date.parse(p.start),end=Date.parse(p.end)
  check(admin&&v&&stops.length>=2&&stops.every(Boolean)&&new Set(stops).size===stops.length&&start>Date.now()&&end>start&&count(p.price,50000))
  check(!trips.some(t=>t.car===v.name&&t.state!=='انتهت'&&start<t.end&&end>t.start),'العربية محجوزة في نفس الموعد')
  const points=p.points, times=p.times
  check(points.length===stops.length&&points.every(x=>Array.isArray(x)&&x.length===2&&x.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=(i?180:85))))
  check(times.length===stops.length&&times[0]===start&&times.at(-1)===end&&times.every((v,i)=>Number.isFinite(v)&&(!i||v>times[i-1])),'راجع ترتيب مواعيد المحطات')
  trips.push({id:token(),points,times,road,car:v.name,cap:v.cap,stops,start,end,price:+p.price,state:'مفتوحة'});break
 }
 case 'book':
  check(!s.user&&t?.state==='مفتوحة'&&t.start>Date.now()&&count(p.qty,available(t)),'الرحلة غير متاحة أو المقاعد غير كافية')
  check(clean(p.name)&&/^01[0125]\d{8}$/.test(p.phone)&&t.stops.includes(p.stop)&&p.stop!==t.stops.at(-1))
  orders.unshift({id:token(),owner:s.id,trip:t.id,name:clean(p.name),phone:p.phone,stop:p.stop,qty:+p.qty,status:'قيد المراجعة'});break
 case 'accept':case 'reject':
  check(admin&&o?.status==='قيد المراجعة')
  o.status=p.action==='accept'?'مؤكد':'مرفوض';break
 case 'board':
  check(driver&&o?.status==='مؤكد'&&visible(o)&&!o.boarded&&trips.find(x=>x.id===o.trip).state!=='انتهت')
  o.boarded=true;break
 case 'remove':
  check(admin&&t&&!orders.some(o=>o.trip===t.id),'لا يمكن حذف رحلة لها طلبات')
  trips.splice(trips.indexOf(t),1);break
 case 'advance':
  check(driver&&t?.car===s.user&&t.state!=='انتهت')
  check(!orders.some(o=>o.trip===t.id&&o.status==='قيد المراجعة'),'في انتظار مراجعة الطلبات')
  t.state=t.state==='مفتوحة'?'انطلقت':'انتهت';break
 case 'view':break
 default:check(false)
 }
 return {user:s.user,cars:admin?d.users.slice(1).map(({name,cap})=>({name,cap})):[],
 trips:trips.filter(t=>!driver||t.car===s.user).map(t=>({...t,left:available(t)})).sort((a,b)=>a.start-b.start),
 orders:orders.filter(visible).map(({owner,...o})=>o)}
}
const clients=new Set()
const assets={'/scene':'scene.png','/fleet':'fleet.png','/driver':'driver.png','/leaflet.css':'node_modules/leaflet/dist/leaflet.css','/leaflet.js':'node_modules/leaflet/dist/leaflet.js','/icons':'node_modules/lucide/dist/umd/lucide.min.js','/app.js':'app.js','/alex':'node_modules/@fontsource-variable/alexandria/files/alexandria-arabic-wght-normal.woff2','/logo':'logo.jpg','/gsap':'node_modules/gsap/dist/gsap.min.js','/scroll':'node_modules/gsap/dist/ScrollTrigger.min.js','/font':'node_modules/@fontsource-variable/cairo/files/cairo-arabic-wght-normal.woff2','/style':'style.css'}
Object.assign(assets,{'/coast':'coast.png','/cinema.js':'cinema.js','/three.core.js':'node_modules/three/build/three.core.js'})
const server=http.createServer(async(req,res)=>{
 const send=x=>res.end(JSON.stringify(x))
 res.setHeader('Cache-Control','no-store')
 try{
 if(req.url==='/health'&&req.method==='GET')return res.end('ok')
 const host=req.headers.host?.toLowerCase()
 const siteMatches=host&&(!origin||host===origin.host)
 const forwarded=req.headers['x-forwarded-proto']?.split(',')[0].trim()
 const protocol=req.headers.origin?.split(':')[0]||forwarded||origin?.protocol.slice(0,-1)||'http'
 const secure=protocol==='https'
 const expectedOrigin=(secure?'https://':'http://')+host
 if(!production)check(siteMatches,'استخدم رابط التشغيل المحلي الصحيح')
 if(req.url==='/events'){
 res.writeHead(200,{'Content-Type':'text/event-stream'})
 res.write(': connected\n\n');clients.add(res);res.on('close',()=>clients.delete(res));return
 }
 if(Object.hasOwn(assets,req.url)){
 const path=assets[req.url]
 res.setHeader('Content-Type',({'/alex':'font/woff2','/leaflet.css':'text/css','/scene':'image/png','/driver':'image/png','/fleet':'image/png','/font':'font/woff2','/logo':'image/jpeg','/style':'text/css'})[req.url]||'application/javascript')
 if(req.url==='/coast')res.setHeader('Content-Type','image/png')
 return res.end(fs.readFileSync(path))
 }
 if(req.url==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(fs.readFileSync("index.html"))}
 const read=req.url==='/api/view'&&req.method==='GET'
 if(!read&&!(req.url==='/api'&&req.method==='POST')){
  res.statusCode=404
  return res.end('Not found')
 }
 res.setHeader('Content-Type','application/json; charset=utf-8')
 if(!read){
  check(req.headers['content-type']==='application/json')
  check(req.headers.origin===expectedOrigin,'تأكد من مطابقة الدومين في إعدادات النشر')
 }
 let body=''
 req.setEncoding('utf8')
 for await(const part of req){body+=part;check(body.length<5000)}
 const p=read?{action:'view'}:JSON.parse(body)
 if(!siteMatches&&p.action==='view')return send({...api(db,p,{id:null,user:null}),domainMismatch:true})
 check(siteMatches,'تأكد من مطابقة الدومين في إعدادات النشر')
 const cookieName=secure?'__Host-hs':'hs'
 const id=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)
 let s=sessions.get(id)
 if(!s||s.until<Date.now()){
 s={id:token(),user:null,until:Date.now()+86400000}
 sessions.set(s.id,s)
 res.setHeader('Set-Cookie',cookieName+'='+s.id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400'+(secure?'; Secure':''))
 }
 let road
 if(p.action==='trip'){
  api(structuredClone(db),p,s)
  road=await directions(p.points)
 }
 const d=p.action==='view'?db:structuredClone(db)
 const data=api(d,p,s,road)
 if(d!==db){
  save(d);db=d
  if(production&&s.user==='admin'&&p.action==='password')fs.rmSync(initialPasswordFile,{force:true})
  for(const client of clients)client.write("data: update\n\n")
 }
 send(data)
 }catch(e){send({error:/^[\u0600-\u06ff ]+$/.test(e.message)?e.message:'تعذّر تنفيذ الطلب'})}
})
server.listen(port,production?'0.0.0.0':'127.0.0.1',()=>console.log('Listening on port',port))

