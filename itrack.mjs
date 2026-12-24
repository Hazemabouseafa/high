import {createHash} from 'node:crypto'
export const digest=value=>createHash('md5').update(value).digest('hex')
export function configure(d,p,s){
 if(s.user!=='admin'||!s.safe)throw Error('استخدم اتصالا آمنا بحساب المدير')
 if(p.disconnect){delete d.itrack;return}
 const account=String(p.account||'').trim()
 if(!account||typeof p.password!=='string'||!p.password)throw Error('أدخل حساب الموزع وكلمة المرور')
 d.itrack={account,hash:digest(p.password)}
}
function allowed(d,s){
 const names=new Set()
 if(s.rider?.id)for(const o of [...d.orders,...d.requests]){
  if(o.droppedAt||o.owner!==s.rider.id||o.status!=='مؤكد')continue
  const t=o.trip?d.trips.find(t=>t.id===o.trip):o
  if(t&&t.state!=='انتهت'&&Date.now()>=t.start&&Date.now()<t.end)names.add(t.car)
 }
 return d.users.filter(v=>v.cap&&v.imei&&(s.user==='admin'||s.user===v.name||names.has(v.name)))
}
function position(r){
 const raw=Number(r.gpstime),at=raw>1e12?raw:raw*1000
 const lat=Number(r.latitude),lon=Number(r.longitude),status=Number(r.datastatus)
 if(status===1||status===3)return {state:status===1?'never':'expired'}
 if([r.latitude,r.longitude].some(x=>x==null||!String(x).trim())||!(Math.abs(lat)<=90&&Math.abs(lon)<=180&&(lat||lon)))return {state:'missing'}
 const known=at>0&&at<=Date.now()+60000
 const live=known&&status===2&&Date.now()-at<180000
 return {state:live?'live':status===4?'offline':'stale',at:known?at:undefined,point:[lat,lon],speed:live&&Number(r.speed)>=0?Math.round(r.speed):undefined}
}
const inventory=d=>d.users.filter(v=>v.cap&&v.imei).map(v=>String(v.imei).trim()).sort()
export function createTracker(request=fetch){
 const base=new URL(process.env.ITRACK_API_URL?.trim()||'https://www.itrack.top')
 if(base.protocol!=='https:')throw Error('ITRACK_API_URL requires HTTPS')
 let key,token,until=0,pending,cache=new Map(),refreshAt=0,devices=''
 async function get(path,params){
  const url=new URL('/api/'+path,base)
  url.search=new URLSearchParams(params)
  const res=await request(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(7000)})
  if(!res.ok)throw Error()
  const body=await res.json()
  if(Number(body.code)!==0)throw Object.assign(Error(),{code:Number(body.code)})
  return body.record
 }
 async function batch(c,ids,retry=true){
  if(!token||until<=Date.now()){
   const time=Math.floor(Date.now()/1000)
   const auth=await get('authorization',{account:c.account,time,signature:digest(c.hash+time)})
   if(!auth?.access_token)throw Error()
   token=auth.access_token
   until=Date.now()+Math.max(1,(Number(auth.expires_in)||7200)-60)*1000
  }
  try{return await get('track',{access_token:token,imeis:ids.join(',')})}
  catch(e){
   if(retry&&[10002,10003,10010,10011,10012].includes(e.code)){
    token=null
    return batch(c,ids,false)
   }
   throw e
  }
 }
 async function update(c,k,ids){
  if(key!==k)token=null
  const next=new Map()
  let splits=8
  async function load(group){
   try{
    const rows=await batch(c,group)
    if(!Array.isArray(rows))throw Error()
    for(const row of rows){
     const id=String(row?.imei).trim()
     if(group.includes(id))next.set(id,position(row))
    }
   }catch(e){
    if(group.length>1&&[10013,20005,20046].includes(e.code)&&splits>0){
     splits--
     const mid=Math.ceil(group.length/2)
     await load(group.slice(0,mid))
     await load(group.slice(mid))
     return
    }
    for(const id of group)next.set(id,{state:'error',code:e.code||0})
   }
  }
  for(let i=0;i<ids.length;i+=100)await load(ids.slice(i,i+100))
  key=k
  devices=ids.join(',')
  cache=next
  refreshAt=Date.now()+20000
 }
 return async(read,s,force=false)=>{
  const d=read(),k=JSON.stringify(d.itrack)
  if(!d.itrack||!allowed(d,s).length)return {positions:[]}
  const ids=inventory(d)
  if(pending)await pending
  if(JSON.stringify(read().itrack)!==k)return {positions:[]}
  if(!pending&&(key!==k||devices!==ids.join(',')||Date.now()>=refreshAt||(force&&s.user==='admin'&&Date.now()>=refreshAt-15000))){
   pending=update(d.itrack,k,ids).finally(()=>{pending=null})
  }
  await pending
  const now=read()
  if(key!==k||JSON.stringify(now.itrack)!==k)return {positions:[]}
  return {positions:allowed(now,s).map(v=>{
   const {code,...data}=cache.get(String(v.imei).trim())||{state:'unlisted'}
   return {car:v.name,...data,code:s.user==='admin'?code:undefined}
  })}
 }
}
