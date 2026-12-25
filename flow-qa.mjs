import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {OAuth2Client} from 'google-auth-library'
import {scryptSync,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import os from 'node:os'
const dir=fs.mkdtempSync(os.tmpdir()+'/hs-flow-')
process.env.PORT='3197';process.env.DATA_DIR=dir
const pass=randomBytes(20).toString('hex'),key='local:'+scryptSync(pass,'local',32).toString('hex')
const start=Date.now()+3600000,db={google:{clientId:'test.apps.googleusercontent.com',secret:'localtest'},users:[{name:'admin',key,customPassword:true},{name:'الصقر 01',cap:14,model:'Toyota Hiace',key},{name:'ملاكي',cap:4,kind:'sedan',key},{name:'باص',cap:48,kind:'bus',key}],trips:[{id:'trip1',car:'الصقر 01',cap:14,price:180,demo:true,stops:['رمسيس','محرم بك','سموحة'],start,end:start+10800000,state:'مفتوحة'}],orders:[]}
fs.writeFileSync(dir+'/transport.json',JSON.stringify(db))
OAuth2Client.prototype.generateAuthUrl=({state})=>'/auth/google/callback?state='+state+'&code=fixture'
OAuth2Client.prototype.getToken=async()=>({tokens:{id_token:'fixture'}})
OAuth2Client.prototype.verifyIdToken=async()=>({getPayload:()=>({sub:'fixture',email_verified:true,email:'r@example.test',name:'هنا سمير'})})
await import('./server.mjs')
const base='http://localhost:3197',b=await chromium.launch({channel:'msedge'})
try{
 const errors=[]
 const p=await b.newPage({viewport:{width:420,height:920}})
 p.setDefaultTimeout(9000)
 p.on('response',r=>{if(r.request().isNavigationRequest())console.log(new URL(r.url()).pathname,r.status())});p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.goto(base,{waitUntil:'domcontentloaded'})
 const click=a=>p.locator('[data-a="'+a+'"]').first().click()
 await p.waitForSelector('[data-a=googleLogin]')
 assert.equal(await p.locator('[data-a=login]').count(),0)
 for(const width of [420,1440]){
  await p.setViewportSize({width,height:width===420?920:900})
  await click('watchGuide')
  await p.waitForFunction(()=>document.querySelector('.bookingGuide video')?.currentTime>0.1)
  const video=p.locator('.bookingGuide video')
  await video.evaluate(v=>v.currentTime=30)
  await p.waitForFunction(()=>document.querySelector('.bookingGuide video')?.currentTime>30.1)
  const el=await video.elementHandle()
  if(width===420)await p.click('.guideTitle button')
  else await p.keyboard.press('Escape')
  await p.waitForSelector('.bookingGuide',{state:'detached'})
  assert.ok(await el.evaluate(v=>v.paused&&!v.hasAttribute('src')))
  console.log('Video playback, seeking and close OK',width)
 }
 await p.setViewportSize({width:420,height:920})
 const staff=await b.newPage()
 staff.setDefaultTimeout(9000)
 await staff.goto(base+'/staff',{waitUntil:'domcontentloaded'})
 await staff.fill('#login [name=name]','admin')
 await staff.fill('#login [name=pass]',pass)
 await staff.click('#login button')
 await staff.waitForSelector('aside')
 const fresh=randomBytes(20).toString('hex')
 await staff.click('[data-a=settings]')
 await staff.fill('#password [name=current]',pass)
 await staff.fill('#password [name=pass]',fresh)
 await staff.fill('#password [name=confirm]',fresh)
 await staff.click('#password button')
 await staff.waitForFunction(()=>document.querySelector('#password [name=current]')?.value==='')
 const login=await staff.request.post(base+'/api',{headers:{Origin:base,'Content-Type':'application/json'},data:{action:'login',name:'admin',pass:fresh}})
 assert.equal((await login.json()).user,'admin')
 console.log('Password form and re-login OK')

 await staff.click('[data-a=add]')
 const input=staff.locator('.station [name=n]').first()
 await input.fill('سموحه')
 await staff.waitForFunction(()=>typeof placeIndex!=='undefined'&&placeIndex?.length>9000)
 await staff.waitForFunction(()=>document.querySelector('.placeChoices').textContent.includes('نادي سموحة'))
 await input.fill('مدينه نص')
 await input.press('ArrowDown');await input.press('Enter')
 assert.equal(await input.inputValue(),'مدينة نصر')
 assert.ok(await staff.evaluate(()=>edit.rows[0].p[0]>30))
 await input.fill('سموحح')
 await staff.locator('.placeChoices:visible [data-choice]').filter({hasText:'سموحة'}).first().click()
 assert.equal(await input.inputValue(),'سموحة')

 console.log('Staff login OK')
 await click('services');await click('service');await click('book');await p.click('.google')
 await p.fill('#profile input','01000000000');await p.click('#profile button.orange')
 await p.waitForSelector('#reserve')
 assert.equal(await p.inputValue('#reserve [name=phone]'),'01000000000')
 await p.locator('[data-a=chair][data-id="8"]').click()
 await p.click('#reserve button.orange');await p.waitForSelector('.ticket')
 console.log('OAuth fixture, profile, resume, seat OK')
 const api=ctx=>async(action,params={})=>{
 const r=await ctx.request.post(base+'/api',{headers:{Origin:base,'Content-Type':'application/json'},data:{action,...params}})
 const data=await r.json();assert.ok(!data.error,action+' '+data.error);return data
 }
 const rider=api(p.context()),admin=api(await b.newContext())
 await admin('login',{name:'admin',pass:fresh})
 const order=(await admin('view')).orders[0].id
 const extra=await rider('book',{name:'هنا سمير',phone:'01000000000',names:['هنا سمير'],trip:'trip1',from:0,to:2,seats:[9]})
 await rider('cancelOrder',{order:extra.orders[0].id})
 assert.equal((await rider('view')).orders[0].status,'ملغي')

 await staff.waitForSelector('#reviewQueue [data-a=orders]',{timeout:17500})
 assert.equal(await input.inputValue(),'سموحة')
 await staff.click('#reviewQueue [data-a=orders]')
 await staff.waitForSelector('[data-a=accept]')
 assert.equal(await staff.evaluate(()=>JSON.parse(localStorage.draft).rows[0].n),'سموحة')
 await admin('accept',{order})
 await staff.waitForSelector('#reviewQueue [data-a=orders]',{state:'hidden',timeout:17500})
 console.log('review queue passed')

 const view=await rider('view')
 assert.equal(view.orders.find(o=>o.id===order).status,'مؤكد')
 assert.ok(view.alerts[0].body.includes('تأكيد'))
 await p.goto(base+'/?booking='+order,{waitUntil:'domcontentloaded'})
 await p.waitForSelector('.ticket')
 await p.click('#hsMenu');await p.waitForSelector('.hsAlert')
 await p.click('.hsAlert')
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.context().grantPermissions(['notifications'],{origin:base})
 const sw=p.context().serviceWorkers()[0]
 await sw.evaluate(id=>self.dispatchEvent(new PushEvent('push',{data:JSON.stringify({body:'تم تأكيد حجزك',id})})),order)
 await p.waitForTimeout(600)
 const shown=await p.evaluate(async()=>{
 const reg=await navigator.serviceWorker.ready
 const items=await reg.getNotifications()
 const result=items.map(n=>n.data.id)
 items.forEach(n=>n.close())
 return result
 })
 assert.ok(shown.includes(order))
 console.log('local Web Push event -> notification OK')

 const drivePage=await b.newPage(),driver=api(drivePage.context())
 await driver('login',{name:db.users[1].name,pass})
 await driver('board',{order})
 await driver('advance',{trip:'trip1'})
 await drivePage.goto(base+'/staff',{waitUntil:'domcontentloaded'})
 drivePage.setDefaultTimeout(9000)
 drivePage.on('dialog',d=>d.accept())
 await drivePage.click('[data-a=manifest]')
 await drivePage.click('[data-a=dropoff]')
 await p.locator('[data-booking="'+order+'"]').getByText('Closed').waitFor()
 assert.equal((await rider('view')).trips[0].state,'انطلقت')
 console.log('Driver drop-off -> live Closed ticket OK')

 await driver('advance',{trip:'trip1'})
 assert.equal((await rider('view')).trips[0].state,'انتهت')
 console.log('admin confirmation, inbox, deep link, SW, boarding and trip completion OK')
 for(const [kind,name] of [['sedan','ملاكي'],['bus','باص']]){
 const job={kind,name:'هنا سمير',phone:'01000000000',qty:2,start,startPin:[30,31],endPin:[31,32]}
 const order=(await rider('private',job)).requests[0].id
 await staff.waitForSelector('#reviewQueue [data-a=quotes]',{timeout:17500})
 await admin('quote',{order,car:name,price:500,end:start+3600000})
 await rider('takeQuote',{order})
 await driver('login',{name,pass})
 await driver('privateAdvance',{order});await driver('privateAdvance',{order})
 assert.equal((await rider('view')).requests[0].state,'انتهت');assert.ok((await rider('view')).requests[0].closed)
 const cancel=(await rider('private',job)).requests[0].id
 await rider('cancelOrder',{order:cancel})
 console.log(kind,'quote, approval, trip and cancellation OK')
 }
 await rider('logout')
 await p.goto(base,{waitUntil:'domcontentloaded'});await click('googleLogin')
 await p.waitForSelector('.ticket')
 assert.equal((await rider('view')).rider.phone,'01000000000')
 console.log('Returning rider and phone persistence OK')
 assert.deepEqual(errors,[])
 await b.close();process.exit(0)
}catch(e){console.error(e);await b.close();process.exit(1)}
