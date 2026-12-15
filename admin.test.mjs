import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,existsSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes,scryptSync} from 'node:crypto'
import {DEFAULT_ADMIN_HASH,FIXED_ADMIN_VERSION,ensureAdmin,verifyPassword,matchesSite,normalizeLoginName} from './admin.mjs'

const hash=(p,s=randomBytes(18).toString('hex'))=>s+':'+scryptSync(p,s,32).toString('hex')

test('fresh DB seeds default admin hash without initial-admin.txt even if stale ADMIN_PASSWORD is present',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-admin-fresh-'))
 const initialFile=join(dir,'initial-admin.txt')
 writeFileSync(initialFile,'stale-random-password\n')
 const db={users:[],trips:[],orders:[]}
 const result=ensureAdmin(db,{dir,initialPasswordFile:initialFile,env:{ADMIN_PASSWORD:'stale-forgotten-password-12345'},hashFn:hash})
 assert.equal(result.adminLogin,'admin')
 assert.equal(result.changed,true)
 assert.equal(db.users[0].name,'admin')
 assert.equal(db.users[0].key,DEFAULT_ADMIN_HASH)
 assert.equal(db.users[0].fixedAdminVersion,FIXED_ADMIN_VERSION)
 assert.equal(existsSync(initialFile),false)
})

test('existing DB with legacy random admin hash upgrades to fixed admin hash once and keeps UI password changes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-admin-upgrade-'))
 const initialFile=join(dir,'initial-admin.txt')
 writeFileSync(initialFile,'old-random-password\n')
 const oldRandom=hash('legacy-random-password-123')
 const db={users:[{name:'admin',key:oldRandom},{name:'الصقر 01',cap:14,key:hash('driver-pass-1234')}],trips:[{id:'t1'}],orders:[]}
 const first=ensureAdmin(db,{dir,initialPasswordFile:initialFile,env:{},hashFn:hash})
 assert.equal(first.changed,true)
 assert.equal(db.users[0].key,DEFAULT_ADMIN_HASH)
 assert.equal(db.users[0].fixedAdminVersion,FIXED_ADMIN_VERSION)
 assert.equal(existsSync(initialFile),false)
 assert.equal(db.trips.length,1)

 const custom=hash('custom-updated-password-12345')
 db.users[0].key=custom
 db.users[0].customPassword=true
 const second=ensureAdmin(db,{dir,initialPasswordFile:initialFile,env:{},hashFn:hash})
 assert.equal(second.changed,false)
 assert.equal(db.users[0].key,custom)
})

test('explicit ADMIN_PASSWORD_VERSION rotates password and overrides fixed hash when requested',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hs-admin-rotate-'))
 const db={users:[],trips:[],orders:[]}
 const secret='rotated-admin-secret-value-123'
 ensureAdmin(db,{dir,initialPasswordFile:join(dir,'initial-admin.txt'),env:{ADMIN_PASSWORD:secret,ADMIN_PASSWORD_VERSION:'v2'},hashFn:hash})
 assert.equal(verifyPassword(secret,db.users[0].key),true)
 assert.equal(db.users[0].passwordVersion,'v2')
})

test('verifyPassword handles invalid lengths and malformed hashes safely and normalizeLoginName trims input',()=>{
 const valid=hash('sample-secret-123456')
 assert.equal(verifyPassword('sample-secret-123456',valid),true)
 assert.equal(verifyPassword('wrong-secret',valid),false)
 assert.equal(verifyPassword('sample-secret-123456','malformed-key'),false)
 assert.equal(verifyPassword(null,valid),false)
 assert.equal(normalizeLoginName('  admin  '),'admin')
 assert.equal(normalizeLoginName(undefined),'')
})

test('matchesSite allows localhost and 127.0.0.1 in local mode without PUBLIC_URL and enforces host in production',()=>{
 assert.equal(matchesSite('localhost:3080',null,{production:false,configured:'',port:3080}),true)
 assert.equal(matchesSite('127.0.0.1:3080',null,{production:false,configured:'',port:3080}),true)
 assert.equal(matchesSite('evil.test:3080',null,{production:false,configured:'',port:3080}),false)
 const prodOrigin=new URL('https://high.example.com')
 assert.equal(matchesSite('high.example.com',prodOrigin,{production:true,configured:'https://high.example.com',port:3080}),true)
 assert.equal(matchesSite('other.example.com',prodOrigin,{production:true,configured:'https://high.example.com',port:3080}),false)
})
