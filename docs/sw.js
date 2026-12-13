const name='training-os-public-'+ 'a8b83b862c14413d', base=new URL(self.registration.scope).pathname, files=["192.png","512.png","guide.html","","licenses.txt","manifest.webmanifest","weight.svg","assets/barlow-condensed-latin-800-normal-BKzMuPgK.woff2","assets/barlow-condensed-latin-800-normal-e9GbPXiK.woff","assets/dm-sans-latin-400-normal-BwCSEQnW.woff","assets/dm-sans-latin-400-normal-CW0RaeGs.woff2","assets/dm-sans-latin-700-normal-CUSSCpQX.woff","assets/dm-sans-latin-700-normal-DvUfVpUG.woff2","assets/index-Bhix7IQX.js","assets/index-xWzmj8q0.css","assets/vosk-DuNrhuAK.js","loops/1.webp","loops/10.webp","loops/11.webp","loops/12.webp","loops/13.webp","loops/14.webp","loops/15.webp","loops/2.webp","loops/3.webp","loops/4.webp","loops/5.webp","loops/6.webp","loops/7.webp","loops/8.webp","loops/9.webp","photos/move-1.webp","photos/move-10.webp","photos/move-11.webp","photos/move-12.webp","photos/move-13.webp","photos/move-14.webp","photos/move-15.webp","photos/move-2.webp","photos/move-3.webp","photos/move-4.webp","photos/move-5.webp","photos/move-6.webp","photos/move-7.webp","photos/move-8.webp","photos/move-9.webp"].map(f=>base+f)
self.onmessage=e=>{if(e.data==="TRAINING_BUILD")e.ports[0]?.postMessage("a8b83b862c14413d")}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('training-os-public-')&&k!==name).slice(0,-1).map(k=>caches.delete(k))))]))
self.onfetch=e=>{
const u=new URL(e.request.url), path=u.pathname===base+'index.html'?base:u.pathname
if(u.origin===location.origin&&path===base+'es42.tar.gz'){
 e.respondWith((async()=>{
 const c=await caches.open('training-voice-es42-v1')
 const parts=await Promise.all([0,1].map(async n=>{
 const key=base+'es42-'+n+'.bin'
 const cached=await c.match(key)
 if(cached)return cached.blob()
 const r=await fetch(key)
 if(!r.ok||r.headers.get('content-type')?.includes('html'))throw Error('Model download failed')
 await c.put(key,r.clone())
 return r.blob()
 }))
 return new Response(new Blob(parts),{headers:{'Content-Type':'application/gzip','Content-Length':String(parts[0].size+parts[1].size)}})
 })());return
}
if(u.origin===location.origin&&files.includes(path)&&e.request.method==='GET')e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
}