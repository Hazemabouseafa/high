import fs from 'node:fs'
import {scryptSync,timingSafeEqual} from 'node:crypto'

export const FIXED_ADMIN_VERSION='2026-fixed-1'
export const DEFAULT_ADMIN_HASH='dedb0f0385e430fc2fc80213621161c63c88:2e7b4c7f712459acee3fe5b2af44480432fbe8e02c4a25f5391a24687f538de8'

/** Trim login identifiers safely before matching staff or admin accounts. */
export function normalizeLoginName(name){
 return typeof name==='string'?name.trim():''
}

/** Verify a plaintext password against a stored `salt:scryptHex` digest in constant time. */
export function verifyPassword(pass,storedKey){
 if(typeof pass!=='string'||typeof storedKey!=='string')return false
 const parts=storedKey.split(':')
 if(parts.length!==2)return false
 const [salt,expected]=parts
 if(!salt||expected.length!==64)return false
 try{
  const derived=Buffer.from(scryptSync(pass,salt,32).toString('hex'))
  const target=Buffer.from(expected)
  return derived.length===target.length&&timingSafeEqual(derived,target)
 }catch{return false}
}

/** Validate the incoming Host header against PUBLIC_URL or local loopback addresses. */
export function matchesSite(host,origin,{production,configured,port}){
 if(!host)return false
 if(production||configured)return !origin||host===origin.host
 try{
  const parsed=new URL('http://'+host)
  const expectedPort=String(port)
  const actualPort=parsed.port||'80'
  return ['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)&&actualPort===expectedPort
 }catch{return false}
}

/** Ensure the admin account exists with fixed default credentials unless overridden by settings or versioned env reset. */
export function ensureAdmin(db,{initialPasswordFile,env=process.env,hashFn}){
 const adminLogin=env.ADMIN_USERNAME?.trim()||'admin'
 const resetVersion=env.ADMIN_PASSWORD_VERSION?.trim()
 const configuredPassword=env.ADMIN_PASSWORD
 if(!/^[\p{L}\p{M}\p{N}._@-]{1,64}$/u.test(adminLogin)||db.users.some(v=>v.cap&&v.name===adminLogin)){
  throw Error('Invalid or conflicting ADMIN_USERNAME')
 }
 const manager=db.users.find(v=>v.name==='admin')
 if(resetVersion&&resetVersion!==manager?.passwordVersion&&(!configuredPassword||configuredPassword.length<16)){
  throw Error('ADMIN_PASSWORD must have at least 16 characters for a password reset')
 }
 let changed=false
 if(!manager){
  const key=resetVersion?hashFn(configuredPassword):DEFAULT_ADMIN_HASH
  const entry={name:'admin',key,fixedAdminVersion:FIXED_ADMIN_VERSION}
  if(resetVersion)entry.passwordVersion=resetVersion
  db.users.unshift(entry)
  changed=true
 }else if(resetVersion&&resetVersion!==manager.passwordVersion){
  manager.key=hashFn(configuredPassword)
  manager.passwordVersion=resetVersion
  manager.fixedAdminVersion=FIXED_ADMIN_VERSION
  delete manager.temporaryDisabled
  changed=true
 }else if(!manager.customPassword&&manager.fixedAdminVersion!==FIXED_ADMIN_VERSION){
  manager.key=DEFAULT_ADMIN_HASH
  manager.fixedAdminVersion=FIXED_ADMIN_VERSION
  delete manager.temporaryDisabled
  changed=true
 }
 if(changed&&initialPasswordFile)fs.rmSync(initialPasswordFile,{force:true})
 return {adminLogin,changed}
}
