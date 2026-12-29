const revision='rr-trio-v18-m26-pro-6c'
const local=()=>caches.open(revision)
const scope=self.registration.scope
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const names=await caches.keys()
 await Promise.all(names.filter(x=>x.startsWith('rr-trio-v')&&x!==revision).map(x=>caches.delete(x)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!req.url.startsWith(scope)||req.headers.has('range'))return
 const key=req.url.slice(scope.length).replace(/^(media24\/spin[0-3]?\.webp)\?m26$/, '$1')
 if(!/^(pro\/optics\/[\w-]+\.webp|media24\/[\w-]+\.webp|media10\/[\w-]+\.(webp|jpg|mp3|js)|icon-\d+\.png|favicon\.(ico|svg)|wechat-cover\.jpg|share\.jpg)$/.test(key))return
 e.respondWith((async()=>{
  let cache
  try{cache=await local();const saved=await cache.match(req);if(saved)return saved}catch{}
  const res=await fetch(req)
  if(cache&&res.status===200&&/^(image\/|audio\/|(?:text|application)\/(?:x-)?javascript)/i.test(res.headers.get('content-type')||'')){
   const copy=res.clone()
   e.waitUntil(cache.put(req,copy).catch(()=>{}))
  }
  return res
 })())
})
