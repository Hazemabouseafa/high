import {test} from 'node:test'
import assert from 'node:assert/strict'
import {perform,view,migrate,gpsLink} from './booking.mjs'
const rider={rider:{id:'a'}},second={rider:{id:'b'}},driver={user:'الصقر'},admin={user:'admin'}
const db={users:[{name:'الصقر',cap:14},{name:'باص',cap:40,kind:'bus'}],trips:[{id:'test',car:'الصقر',start:Date.now()+600000,end:Date.now()+7200000,stops:['A','B','C'],cap:14,state:'مفتوحة'}],orders:[]}
migrate(db)
const p={action:'book',phone:'01000000000',name:'أحمد علي',seats:[7],names:['أحمد علي'],from:0,to:1,trip:'test'}
test('seats are exclusive per leg and identities are scoped',()=>{
 assert.throws(()=>perform(db,p,{}))
 perform(db,p,rider)
 assert.throws(()=>perform(db,{...p,to:2},second))
 perform(db,{...p,from:1,to:2,names:['منى حسن'],name:'منى حسن'},second)
 assert.equal(view(db,rider).orders.length,1)
 assert.equal(view(db,driver).orders.length,2)
 assert.equal(view(db,{user:'other'}).orders.length,0)
 assert.ok(!JSON.stringify(view(db,{})).includes('أحمد'))
 assert.deepEqual(view(db,admin).orders.map(o=>o.names[0]),['منى حسن','أحمد علي'])
})
test('price offer and assignment',()=>{
 perform(db,{action:'private',kind:'bus',name:'أحمد',phone:p.phone,start:Date.now()+60000,startPin:[30,31],endPin:[31,32],qty:10},rider)
 const order=db.requests[0].id
 perform(db,{action:'quote',order,price:500,car:'باص',end:Date.now()+3600000},admin)
 assert.throws(()=>perform(db,{action:'takeQuote',order},second))
 perform(db,{action:'takeQuote',order},rider)
 assert.equal(view(db,{user:'باص'}).requests.length,1)
})
test('boarding removes shared passenger location',()=>{
 const o=db.orders.at(-1);o.status='مؤكد'
 perform(db,{action:'share',order:o.id,point:[30,31]},rider)
 assert.ok(view(db,driver).orders.at(-1).location)
 o.boarded=true
 assert.ok(!view(db,driver).orders.at(-1).location)
})
test('only the confirmed rider can open a current tracking link',()=>{
 const trip=db.trips[0],o=db.orders[0]
 o.status='مؤكد'
 const change={action:'vehicle',kind:'fixed',name:trip.car,gps:'https://www.itrack.top/page/share.jsp?token=example-only',expiry:Date.now()+7200000}
 assert.throws(()=>perform(db,change,driver))
 perform(db,change,admin)
 assert.ok(!gpsLink(db,second,o.id))
 trip.start=Date.now()
 assert.equal(gpsLink(db,second,o.id),change.gps)
 assert.ok(!gpsLink(db,rider,o.id))
 assert.ok(!JSON.stringify(view(db,{})).includes('example-only'))
 db.users[0].expiry=Date.now()-1
 assert.ok(!gpsLink(db,second,o.id))
})
test('Google application settings never return the client secret',()=>{
 const settings={action:'googleConfig',clientId:'example.apps.googleusercontent.com',secret:'placeholder-value'}
 assert.throws(()=>perform(db,settings,rider))
 perform(db,settings,{...admin,safe:true})
 assert.ok(!JSON.stringify(view(db,admin)).includes(settings.secret))
 assert.ok(!JSON.stringify(view(db,rider)).includes(settings.clientId))
})

test('only admin controls each trip and automatic seats respect overlapping legs',()=>{
 const start=Date.now()+600000
 const d={orders:[],requests:[],users:[],trips:['test','next'].map(id=>({id,start,cap:2,stops:['A','B','C'],state:'مفتوحة'}))}
 const mode={action:'seatMode',trip:'test',enabled:false}
 assert.throws(()=>perform(d,mode,rider))
 perform(d,mode,admin)
 assert.equal(d.trips[1].seatSelection,undefined)
 perform(d,{...p,seats:[2]},rider)
 assert.deepEqual(d.orders[0].seats,[1])
 perform(d,{...p,from:1,to:2},second)
 assert.deepEqual(d.orders[0].seats,[1])
 perform(d,{...p,to:2},rider)
 assert.deepEqual(d.orders[0].seats,[2])
 assert.throws(()=>perform(d,p,second))
 perform(d,{...mode,enabled:true},admin)
 assert.equal(d.trips[0].seatSelection,true)
 assert.equal(d.orders.length,3)
})

test('only the assigned driver can close a boarded booking, independently of other riders',()=>{
 const t={id:'ride',car:driver.user,state:'انطلقت',start:Date.now()-1000,end:Date.now()+600000,cap:14}
 const o={id:'a',trip:t.id,owner:'a',status:'مؤكد',seats:[1],boarded:true}
 const d={users:[{name:t.car,cap:14,gps:'fixture',expiry:t.end}],orders:[o,{...o,id:'b',owner:'b',seats:[2]}],requests:[],trips:[t]}
 const p={action:'dropoff',order:o.id}
 for(const actor of [admin,rider,{user:'other'}])assert.throws(()=>perform(d,p,actor))
 o.boarded=false
 assert.throws(()=>perform(d,p,driver))
 o.boarded=true
 perform(d,p,driver)
 assert.throws(()=>perform(d,p,driver))
 assert.ok(view(d,rider).orders[0].closed)
 assert.ok(!gpsLink(d,rider,o.id))
 assert.equal(view(d,second).orders[0].closed,false)
 assert.equal(t.state,'انطلقت')
 t.state='انتهت'
 assert.ok(view(d,second).orders[0].closed)
})
