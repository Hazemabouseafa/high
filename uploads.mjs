import fs from 'node:fs'
import path from 'node:path'
import {randomBytes} from 'node:crypto'

export const MAX_UPLOAD_BYTES=2*1024*1024

const PHOTO_PATH_RE=/^\/uploads\/([a-f0-9]{24}\.(?:jpg|png|webp))$/
const MIME_BY_EXT={jpg:'image/jpeg',png:'image/png',webp:'image/webp'}

/** Detect supported raster image formats from file magic bytes (excludes SVG/active content). */
export function detectImageType(buf){
 if(!Buffer.isBuffer(buf))return null
 if(buf.length>=3&&buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff)return {ext:'jpg',mime:'image/jpeg'}
 if(buf.length>=8&&buf.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return {ext:'png',mime:'image/png'}
 if(buf.length>=12&&buf.subarray(0,4).toString('ascii')==='RIFF'&&buf.subarray(8,12).toString('ascii')==='WEBP')return {ext:'webp',mime:'image/webp'}
 return null
}

/** Validate and store an uploaded vehicle photo under `<dir>/uploads` and return its public path. */
export function saveVehiclePhoto(dir,buf){
 if(!Buffer.isBuffer(buf)||buf.length===0)throw Error('اختر صورة للسيارة')
 if(buf.length>MAX_UPLOAD_BYTES)throw Error('حجم الصورة كبير الحد الأقصى اثنان ميجابايت')
 const type=detectImageType(buf)
 if(!type)throw Error('استخدم صورة صالحة بصيغة مناسبة')
 const uploadsDir=path.join(dir,'uploads')
 fs.mkdirSync(uploadsDir,{recursive:true})
 const filename=randomBytes(12).toString('hex')+'.'+type.ext
 fs.writeFileSync(path.join(uploadsDir,filename),buf,{mode:0o600})
 return '/uploads/'+filename
}

/** Read a validated uploaded vehicle photo from `<dir>/uploads` safely. */
export function readVehiclePhoto(dir,reqUrl){
 const match=typeof reqUrl==='string'?PHOTO_PATH_RE.exec(reqUrl.split('?')[0]):null
 if(!match)return null
 const filename=match[1]
 const fullPath=path.join(dir,'uploads',filename)
 if(!fs.existsSync(fullPath))return null
 const ext=filename.split('.').pop()
 return {body:fs.readFileSync(fullPath),mime:MIME_BY_EXT[ext]}
}

/** Remove an old uploaded vehicle photo when no vehicle references it anymore. */
export function cleanupUnusedPhoto(dir,oldUrl,users=[]){
 const match=typeof oldUrl==='string'?PHOTO_PATH_RE.exec(oldUrl):null
 if(!match)return
 if(users.some(v=>v?.photo===oldUrl))return
 fs.rmSync(path.join(dir,'uploads',match[1]),{force:true})
}
