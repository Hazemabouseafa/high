import assert from 'node:assert/strict'
import test from 'node:test'
import {setup,inbox,preferences,profile,events,queue,reminders} from './notify.mjs'
import {generateVAPIDKeys,generateRequestDetails} from 'web-push'
const s={id:'session',rider:{id:'customer'}}
function fixture(){
 const now=Date.now()
 const d={orders:[{id:'order',owner:'customer',status:'مؤكد',trip:'trip',from:0,to:1,seats:[2]}],requests:[],trips:[{id:'trip',state:'مفتوحة',car:'A',start:now+300000,end:now+7200000,points:[[30,31],[31,31]],stops:['أ','ب']}]}
 setup(d)
 return d
}
test('phone is saved once per Google identity, never shared between accounts',()=>{
 const d=fixture()
 assert.throws(()=>preferences(d,s,{action:'profile',phone:'1111'}))
 preferences(d,s,{action:'profile',phone:'01000000000'})
 assert.equal(profile(d,{...s,id:'new'}),'01000000000')
 assert.equal(profile(d,{rider:{id:'other'}}),undefined)
})
test('push encryption and opt out, device data stays private',()=>{
 const d=fixture()
 const subscription={endpoint:'https://fcm.googleapis.com/test',keys:{p256dh:generateVAPIDKeys().publicKey,auth:Buffer.alloc(16).toString('base64url')}}
 preferences(d,s,{action:'subscribe',subscription})
 assert.equal(inbox(d,s).subscribed,true)
 const request=generateRequestDetails(subscription,'test',{vapidDetails:{...d.vapid,subject:'https://hazem.my/highspeed'}})
 assert.ok(request.body.length>16)
 assert.ok(!JSON.stringify(inbox(d,s)).includes(d.vapid.privateKey))
 preferences(d,s,{action:'logout'})
 assert.equal(d.devices.length,0)
})
test('role inbox only delivers confirmation to owner and assigned car',()=>{
 const d=fixture()
 queue(d,events(d,d,{action:'accept',order:'order'}))
 assert.equal(inbox(d,s).alerts.length,1)
 assert.equal(inbox(d,{user:'A'}).alerts.length,1)
 assert.equal(inbox(d,{user:'B'}).alerts.length,0)
 assert.equal(inbox(d,{rider:{id:'other'}}).alerts.length,0)
})
test('reminders are sent once, only for confirmed passengers near a fresh GPS fix',()=>{
 const d=fixture(),now=Date.now(),car={car:'A',state:'live',point:[30.001,31],at:now}
 const list=reminders(d,[],now)
 assert.equal(list.length,1)
 queue(d,list)
 assert.deepEqual(reminders(d,[car],now),[])
 d.trips[0].start=now
 for(const row of [{...car,at:now-200000},{...car,point:[30.1,31]},{...car,state:'offline'}])assert.deepEqual(reminders(d,[row],now),[])
 const next=reminders(d,[car],now)
 assert.equal(next[0].kind,'near')
 queue(d,next)
 assert.deepEqual(reminders(d,[car],now),[])
 for(const change of [{status:'ملغي'},{boarded:true},{status:'قيد المراجعة'}]){
  const data=fixture()
  Object.assign(data.orders[0],change)
  assert.deepEqual(reminders(data,[car],now),[])
 }
})
