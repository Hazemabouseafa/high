import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {saveVehiclePhoto,readVehiclePhoto,cleanupUnusedPhoto,MAX_UPLOAD_BYTES} from './uploads.mjs'
import {carInfo} from './booking.mjs'

const pngBytes=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00,0x00,0x00,0x0d])
const jpgBytes=Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0x01,0x01,0x00])
const webpBytes=Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 ','latin1')

test('saveVehiclePhoto stores PNG, JPG, and WebP by magic bytes and rejects invalid or oversized payloads',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-upload-'))
 try{
  for(const [bytes,ext,mime] of [[pngBytes,'png','image/png'],[jpgBytes,'jpg','image/jpeg'],[webpBytes,'webp','image/webp']]){
   const url=saveVehiclePhoto(dir,bytes)
   assert.match(url,new RegExp(`^/uploads/[a-f0-9]{24}\\.${ext}$`))
   const loaded=readVehiclePhoto(dir,url)
   assert.equal(loaded.mime,mime)
   assert.deepEqual(loaded.body,bytes)
  }
  assert.throws(()=>saveVehiclePhoto(dir,Buffer.from('<svg onload=alert(1)>')))
  assert.throws(()=>saveVehiclePhoto(dir,Buffer.alloc(0)))
  assert.throws(()=>saveVehiclePhoto(dir,Buffer.concat([pngBytes,Buffer.alloc(MAX_UPLOAD_BYTES)])))
 }finally{
  rmSync(dir,{recursive:true,force:true})
 }
})

test('readVehiclePhoto blocks path traversal and unknown paths',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-upload-read-'))
 try{
  assert.equal(readVehiclePhoto(dir,'/uploads/../transport.json'),null)
  assert.equal(readVehiclePhoto(dir,'/uploads/not-valid.png'),null)
  assert.equal(readVehiclePhoto(dir,'/uploads/'+'a'.repeat(24)+'.png'),null)
 }finally{
  rmSync(dir,{recursive:true,force:true})
 }
})

test('cleanupUnusedPhoto deletes replaced local photo only when unreferenced',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-upload-clean-'))
 try{
  const first=saveVehiclePhoto(dir,pngBytes)
  const filePath=join(dir,'uploads',first.slice('/uploads/'.length))
  assert.equal(existsSync(filePath),true)
  cleanupUnusedPhoto(dir,first,[{photo:first}])
  assert.equal(existsSync(filePath),true)
  cleanupUnusedPhoto(dir,first,[{photo:''}])
  assert.equal(existsSync(filePath),false)
 }finally{
  rmSync(dir,{recursive:true,force:true})
 }
})

test('carInfo accepts optional empty photo, uploaded /uploads path, and https URL, while rejecting unsafe schemes',()=>{
 const v1={name:'Car 1',cap:14}
 carInfo(v1,{kind:'fixed',photo:''})
 assert.equal(v1.photo,'')

 const uploaded='/uploads/'+'b'.repeat(24)+'.png'
 carInfo(v1,{kind:'fixed',photo:uploaded})
 assert.equal(v1.photo,uploaded)

 carInfo(v1,{kind:'fixed',photo:'https://cdn.example.com/van.jpg'})
 assert.equal(v1.photo,'https://cdn.example.com/van.jpg')

 assert.throws(()=>carInfo(v1,{kind:'fixed',photo:'javascript:alert(1)'}))
 assert.throws(()=>carInfo(v1,{kind:'fixed',photo:'http://insecure.example.com/van.jpg'}))
})
