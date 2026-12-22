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
db.requests=[{id:'job',name:'علي',kind:'sedan',owner:'other',status:'مؤكد',state:'مفتوحة',car:'ملاكي',qty:2,start,end:start+3600000,startPin:[30.06,31.24],endPin:[30.07,31.25]}]
const realFetch=globalThis.fetch
if(!process.env.LIVE_ROADS)globalThis.fetch=(url,opt)=>String(url).includes('router.project-osrm.org')?Promise.resolve(Response.json({code:'Ok',waypoints:[{distance:0},{distance:0}],routes:[{geometry:'_c\x60|x@_gayz@_pR_pR',legs:[{distance:1000}],distance:1000,duration:100}]})):realFetch(url,opt)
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
 const staff=await b.newPage()
 staff.setDefaultTimeout(20000)
 await staff.goto(base+'/staff',{waitUntil:'domcontentloaded'})
 await staff.fill('#login [name=name]','admin')
 await staff.fill('#login [name=pass]',pass)
 await staff.click('#login button')
 await staff.waitForSelector('aside')
 const fresh=randomBytes(20).toString('hex')
 for(const width of [320,360,412,768,1024,1440]){
  await p.setViewportSize({width,height:920})
  await p.waitForTimeout(220)
  const fit=await p.evaluate(()=>[...document.querySelectorAll('.stage header button')].every(el=>el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1))
  console.log('header fits',width,fit)
 }
 await p.setViewportSize({width:420,height:920})
 await p.click('#installHome')
 await p.waitForSelector('.installBox')
 await p.keyboard.press('Escape')
 await staff.click('[data-a=trips]')
 await staff.click('[data-a=seatMode]')
 await staff.waitForSelector('[data-a=seatMode].outline')
 await staff.click('[data-a=quotes]')
 const checkMap=async page=>{
  const el=page.locator('[data-request]').first()
  await el.scrollIntoViewIfNeeded()
  await el.locator('.leaflet-overlay-pane path.leaflet-interactive').first().waitFor()
  await page.waitForTimeout(700)
  const get=()=>page.evaluate(()=>{const m=maps.find(x=>x.getContainer().dataset.request);return [m.getCenter().lat,m.getZoom()]})
  const before=await get()
  const rect=await el.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+55,y+55,{steps:12});await page.mouse.up()
  await page.waitForTimeout(500)
  assert.notEqual((await get())[0],before[0])
  await page.mouse.wheel(0,-190);await page.waitForTimeout(550)
  assert.ok((await get())[1]>before[1])
  await el.locator('.leaflet-overlay-pane path:not(.leaflet-interactive)').first().waitFor({state:'attached'})
 }
 await checkMap(staff)
 const driver=await b.newPage()
 driver.on('pageerror',e=>{throw e})
 await driver.goto(base+'/staff',{waitUntil:'domcontentloaded'})
 await driver.fill('#login [name=name]','ملاكي')
 await driver.fill('#login [name=pass]',pass)
 await driver.click('#login button')
 await checkMap(driver)
 console.log('Interactive route maps OK for admin and driver')
 await click('services');await click('service');await click('book');await p.click('.google')
 await p.fill('#profile input','01000000000');await p.click('#profile button.orange')
 await p.waitForSelector('#autoQty')
 await p.selectOption('#autoQty','2')
 await p.fill('[name=seat2]','أحمد علي')
 await p.click('#reserve button.orange')
 await p.waitForSelector('.ticket')
 const order=JSON.parse(fs.readFileSync(dir+'/transport.json')).orders[0]
 assert.deepEqual(order.seats,[1,2])
 assert.equal(order.names[1],'أحمد علي')
 console.log('Automatic seats, names, seat setting, PWA install fallback OK')
 await b.close();process.exit(0)

}catch(e){console.error(e);await b.close();process.exit(1)}
