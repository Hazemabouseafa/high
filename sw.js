const path=new URL(self.registration.scope).pathname
const start=path==='/'?'/':path+'open'
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!==start)return
 event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#092847;color:white;text-align:center;padding:15vh 5%;font:18px sans-serif"><h1>High Speed</h1><p>الاتصال بالإنترنت مطلوب لعرض الرحلات والحجوزات.</p><a href="" style="color:#72dafa">حاول مرة أخرى</a></body></html>',{headers:{'Content-Type':'text/html;charset=utf-8'}})))
})
self.addEventListener('push',event=>{
 const {body,id,staff}=event.data.json()
 event.waitUntil(self.registration.showNotification('High Speed Transportation',{body,dir:'rtl',lang:'ar',icon:path+'icon-192.png',data:{id,staff}}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow((event.notification.data.staff?path+'staff':start)+'?booking='+encodeURIComponent(event.notification.data.id)+(event.notification.data.staff?'&staff=1':'')))
})
