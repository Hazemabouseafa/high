import test from 'node:test'
import assert from 'node:assert/strict'
import {createTracker,configure,digest} from './itrack.mjs'
import {carInfo} from './booking.mjs'
const admin={user:'admin',safe:true},rider={rider:{id:'r'}}
function fixture(){
 const d={users:['a','b'].map((name,i)=>({name,cap:14,imei:String(100000000000000+i)})),trips:[{id:'trip',car:'a',start:Date.now(),end:Date.now()+360000}],orders:[{owner:'r',status:'مؤكد',trip:'trip'}],requests:[]}
 configure(d,{account:'test',password:'123456'},admin)
 return d
}
test('signature, configuration permissions and unique IMEI',()=>{
 assert.equal(digest(digest('123456')+1504084954),'ecca11e8e116455c48c8ad2ef5c1e0ee')
 const d=fixture()
 assert.throws(()=>configure(d,{disconnect:true},rider))
 assert.throws(()=>configure(d,{disconnect:true},{user:'admin'}))
 assert.throws(()=>carInfo(d.users[0],{imei:d.users[1].imei,kind:'fixed'},d.users))
 assert.throws(()=>carInfo(d.users[0],{imei:'bad',kind:'fixed'},d.users))
})
test('single refresh, expiry retry, admin, driver, fixed and private access',async()=>{
 const d=fixture(),read=()=>d
 let calls=0
 const get=createTracker(async u=>{
  calls++
  if(u.pathname.endsWith('authorization'))return Response.json({code:0,record:{access_token:'mock'}})
  if(calls===2)return Response.json({code:10003})
  assert.equal(u.searchParams.get('imeis'),d.users.map(v=>v.imei).join(','))
  return Response.json({code:0,record:d.users.map(({imei},i)=>({imei,datastatus:i?4:2,gpstime:Date.now()/1000,latitude:30,longitude:31,speed:50}))})
 })
 assert.deepEqual((await get(read,{})).positions,[])
 assert.equal(calls,0)
 const [a,b,c]=await Promise.all([admin,{user:'b'},rider].map(s=>get(read,s)))
 assert.equal(calls,4)
 assert.equal(a.positions.length,2)
 assert.equal(b.positions.length,1)
 assert.equal(b.positions[0].state,'offline')
 assert.equal(c.positions[0].state,'live')
 assert.equal(c.positions.length,1)
 assert.ok(!JSON.stringify(c).includes('imei'))
 d.trips[0].end=0
 assert.deepEqual((await get(read,rider)).positions,[])
 d.requests.push({...d.trips[0],car:'b',owner:'r',end:Date.now()+50000,status:'مؤكد'})
 assert.equal((await get(read,rider)).positions[0].car,'b')
 d.requests[0].status='ملغي'
 assert.deepEqual((await get(read,rider)).positions,[])
})
test('provider failures do not expose secrets',async()=>{
 const get=createTracker(async()=>{throw Error('secret')})
 const result=await get(fixture,rider)
 assert.equal(result.positions[0].state,'error')
 assert.ok(!JSON.stringify(result).includes('secret'))
})

test('scheduled start gates fixed and private tracking even before driver departure',async()=>{
 const d=fixture(),get=createTracker(async()=>{throw Error('offline')})
 const t=d.trips[0]
 t.start=Date.now()+60000
 const read=()=>d
 assert.deepEqual((await get(read,rider)).positions,[])
 assert.equal((await get(read,admin)).positions.length,2)
 assert.equal((await get(read,{user:'a'})).positions.length,1)
 d.orders=[]
 d.requests=[{...t,owner:'r',status:'مؤكد'}]
 assert.deepEqual((await get(read,rider)).positions,[])
 d.requests[0].start=Date.now()
 assert.equal((await get(read,rider)).positions.length,1)
 d.requests[0].state='انتهت'
 assert.deepEqual((await get(read,rider)).positions,[])
})

test('refresh inventory immediately, isolate unauthorized devices and keep valid fixes',async()=>{
 const d=fixture()
 const b=d.users.pop()
 const get=createTracker(async url=>{
  assert.equal(url.protocol,'https:')
  if(url.pathname==='/api/authorization')return Response.json({code:0,record:{access_token:'test'}})
  const ids=url.searchParams.get('imeis').split(',')
  if(ids.includes(b.imei))return Response.json({code:10013})
  return Response.json({code:0,record:[{imei:' '+ids[0]+' ',latitude:'30.123',longitude:'31.234',gpstime:Date.now(),datastatus:'2'}]})
 })
 const first=await get(()=>d,admin)
 assert.equal(first.positions[0].state,'live')
 d.users.push(b)
 const result=await get(()=>d,admin)
 assert.deepEqual(result.positions[0].point,[30.123,31.234])
 assert.equal(result.positions[1].code,10013)
 assert.equal((await get(()=>d,{user:'b'})).positions[0].code,undefined)
})
test('unknown timestamps never appear live and absent devices are distinct',async()=>{
 const d=fixture()
 const get=createTracker(async url=>Response.json({code:0,record:url.pathname.endsWith('authorization')?{access_token:'test'}:[{imei:d.users[0].imei,latitude:30.5,longitude:31.1,datastatus:2}]}))
 const {positions}=await get(()=>d,admin)
 assert.equal(positions[0].state,'stale')
 assert.deepEqual(positions[0].point,[30.5,31.1])
 assert.equal(positions[1].state,'unlisted')
})
