// Static files only. Camera frames and photos never enter this cache.
// Keep each release isolated, including under a GitHub Pages project path.
const prefix='starry-noel-shell-',version='live8b',name=prefix+version
const root=self.registration.scope
const paths=[
 'index.html','manifest.webmanifest','lib/noel.svg','lib/noel.png','lib/vision_bundle.mjs','lib/wasm/vision_wasm_internal.js',
 'lib/three.mjs','lib/script.ttf','fjord.webp','music.js','sparks.js','light.js','sky.js',
 'sky.js?v=live6',...['style.css','main.js','hands.js','ar.js','air.js','stars.js','detector.js',
 'tracker.js','tree.js','galaxy.js','focus.js','gestures.js','quality.js','detail.js'].map(p=>p+'?v='+version)
]
const files=new Set(paths.map(p=>new URL(p,root).href))
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(name)
  await cache.addAll([...files].map(href=>new Request(href,{cache:href===root+'index.html'?'no-cache':'force-cache'})))
  await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(root))return
 const page=request.url.split('?')[0]
 if(request.mode==='navigate'&&(page===root||page===root+'index.html')){
  // Always check for updates when online. A slow or unavailable network
  // should not prevent the previous complete release from opening.
  event.respondWith((async()=>{
   const cached=await caches.match(root+'index.html',{cacheName:name})
   const live=fetch(request,{cache:'no-cache'}).then(r=>r.ok||!cached?r:cached)
   if(!cached)return live
   const timeout=new Promise(resolve=>setTimeout(()=>resolve(cached),2200))
   return Promise.race([live.catch(()=>cached),timeout])
  })())
 }else if(files.has(request.url)){
  event.respondWith(caches.match(request,{cacheName:name}).then(hit=>hit||fetch(request)))
 }
})
