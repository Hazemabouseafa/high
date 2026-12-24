import fs from 'node:fs'
import os from 'node:os'
import {chromium} from 'playwright-core'
import {scryptSync,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=fs.mkdtempSync(os.tmpdir()+'/hs-fleet-')
process.env.PORT='3196'
process.env.DATA_DIR=dir
process.env.ITRACK_API_URL='https://www.itrack.top'
const base='http://localhost:3196'
const pass=randomBytes(20).toString('hex'),key='local:'+scryptSync(pass,'local',32).toString('hex')
const start=Date.now()+3600000
const db={users:[{name:'admin',key,customPassword:true},{name:'الصقر',cap:14,key},{name:'ملاكي',cap:4,kind:'sedan',key}],trips:[{id:'trip1',car:'الصقر',cap:14,price:180,demo:true,stops:['رمسيس','محرم بك','سموحة'],start,end:start+10800000,state:'مفتوحة'}],orders:[]}
fs.writeFileSync(dir+'/transport.json',JSON.stringify(db))
globalThis.fetch=async url=>{
 assert.equal(url.origin,'https://www.itrack.top')
 if(url.pathname==='/api/authorization')return Response.json({code:0,record:{access_token:'fixture'}})
 return Response.json({code:0,record:url.searchParams.get('imeis').split(',').map((imei,i)=>({imei,latitude:30.12+i,longitude:31.11+i,gpstime:Date.now()/1000,datastatus:2,speed:53}))})
}
await import('./server.mjs')
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage({viewport:{width:1380,height:960}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.setDefaultTimeout(9000)
 await p.goto(base+'/staff',{waitUntil:'domcontentloaded'})
 const click=a=>p.locator('[data-a="'+a+'"]').first().click()
 await p.fill('#login [name=name]','admin')
 await p.fill('#login [name=pass]',pass)
 await p.click('#login button')
 await p.waitForSelector('.opsMap .leaflet-container')
 const api=async(action,params={})=>{
  const r=await p.request.post(base+'/api',{headers:{Origin:base,'Content-Type':'application/json'},data:{action,...params}})
  const result=await r.json()
  assert.ok(!result.error,result.error)
 }
 async function interact(selector){
  const el=p.locator(selector)
  await el.scrollIntoViewIfNeeded()
  await p.waitForTimeout(450)
  const center=()=>p.evaluate(()=>[maps[0].getCenter().lat,maps[0].getZoom()])
  const initial=await center()
  const rect=await el.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+50,y+55,{steps:14});await p.mouse.up()
  await p.waitForTimeout(600)
  assert.notEqual((await center())[0],initial[0])
  await p.mouse.wheel(0,-190)
  await p.waitForTimeout(500)
  const changed=await center()
  assert.ok(changed[1]>initial[1])
  await p.evaluate(()=>render(false))
  await p.waitForTimeout(500)
  const after=await center()
  assert.equal(after[1],changed[1])
  assert.ok(Math.abs(after[0]-changed[0])<0.01)
  console.log('Pan, zoom and refresh OK',selector)
 }
 await interact('.opsMap .map')
 await click('settings')
 await p.fill('#itrackConfig [name=account]','mock')
 await p.fill('#itrackConfig [name=password]','fake')
 await p.click('#itrackConfig button')
 await p.waitForSelector('#itrackConfig p:text("الحساب محفوظ")')
 await click('cars')
 await click('modifyCar')
 await p.fill('#vehicle [name=imei]','100000000000000')
 await p.click('#vehicle .orange')
 await p.waitForSelector('[data-fleet] .gpsBus')
 await interact('[data-fleet]')
 await api('vehicle',{name:'ملاكي',kind:'sedan',imei:'200000000000000'})
 await p.waitForFunction(()=>document.querySelectorAll('.gpsBus').length===2)
 await click('dash')
 await p.waitForFunction(()=>document.querySelectorAll('.opsMap .gpsBus').length===2)
 await p.click('.opsMap .gpsPanel button')
 assert.equal(await p.evaluate(()=>maps[0].getZoom()),16)
 await api('remove',{trip:'trip1'})
 await p.waitForFunction(()=>document.querySelectorAll('.opsMap [data-fleet] .gpsBus').length===2)
 await p.setViewportSize({width:390,height:844})
 await interact('.opsMap .map')
 await click('settings')
 await p.waitForSelector('#deviceCheck p:text("مباشر")')
 await p.click('#deviceCheck button')
 await p.waitForSelector('#deviceCheck p:text("مباشر")')
 assert.deepEqual(errors,[])
 console.log('Account, IMEI, two vehicles, no-trip dashboard and mobile OK')
 await b.close();process.exit(0)
}catch(e){console.error(e);await b.close();process.exit(1)}
