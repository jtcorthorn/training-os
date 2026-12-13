const name='training-os-public-'+ '09825e3839be1b24', base=new URL(self.registration.scope).pathname, files=["192.png","512.png","guide.html","","licenses.txt","manifest.webmanifest","weight.svg","assets/barlow-condensed-latin-800-normal-BKzMuPgK.woff2","assets/barlow-condensed-latin-800-normal-e9GbPXiK.woff","assets/dm-sans-latin-400-normal-BwCSEQnW.woff","assets/dm-sans-latin-400-normal-CW0RaeGs.woff2","assets/dm-sans-latin-700-normal-CUSSCpQX.woff","assets/dm-sans-latin-700-normal-DvUfVpUG.woff2","assets/index-DNKNVul7.js","assets/index-xWzmj8q0.css"].map(f=>base+f)
const extras=["assets/vosk-BQt_lsK3.js","loops/1.webp","loops/10.webp","loops/11.webp","loops/12.webp","loops/13.webp","loops/14.webp","loops/15.webp","loops/2.webp","loops/3.webp","loops/4.webp","loops/5.webp","loops/6.webp","loops/7.webp","loops/8.webp","loops/9.webp","photos/move-1.webp","photos/move-10.webp","photos/move-11.webp","photos/move-12.webp","photos/move-13.webp","photos/move-14.webp","photos/move-15.webp","photos/move-2.webp","photos/move-3.webp","photos/move-4.webp","photos/move-5.webp","photos/move-6.webp","photos/move-7.webp","photos/move-8.webp","photos/move-9.webp"].map(f=>base+f)
const pending=new Map()
async function getAsset(path){
 const c=await caches.open(name)
 const hit=await c.match(path)
 if(hit)return hit
 if(!pending.has(path))pending.set(path,(async()=>{
  const res=await fetch(path)
  if(!res.ok)throw Error('Asset not available')
  await c.put(path,res)
 })().finally(()=>pending.delete(path)))
 await pending.get(path)
 return c.match(path)
}
async function preload(){
 const queue=extras.filter(f=>!f.includes('/vosk-'))
 await Promise.all(Array.from({length:3},async()=>{while(queue.length)await getAsset(queue.shift()).catch(()=>{})}))
}
self.onmessage=e=>{
 if(e.data==="TRAINING_BUILD")e.ports[0]?.postMessage("09825e3839be1b24")
 if(e.data==="TRAINING_MEDIA")e.waitUntil(preload())
}
async function install(){
 const c=await caches.open(name)
 if('DecompressionStream' in self){
  try{
   const res=await fetch(base+'offline.bin?v=09825e3839be1b24',{cache:'reload'})
   const raw=await res.arrayBuffer()
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('')
   if(!res.ok||digest!=='22372844eef6d6848e01072b8999286c3f399f6e3a91fb769b0ae3c89670598b')throw Error('Bundle unavailable')
   const data=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   let offset=0
   await Promise.all([[13282,"image/png"],[30908,"image/png"],[9454,"text/html; charset=utf-8"],[726,"text/html; charset=utf-8"],[31229,"text/plain"],[368,"application/manifest+json"],[2678,"image/svg+xml"],[22464,"font/woff2"],[18724,"font/woff"],[18356,"font/woff"],[14200,"font/woff2"],[18504,"font/woff"],[14348,"font/woff2"],[360105,"text/javascript"],[7617,"text/css"]].map(([size,type],n)=>{
    const part=data.slice(offset,offset+size)
    offset+=size
    return c.put(files[n],new Response(part,{headers:{'Content-Type':type}}))
   }))
   return self.skipWaiting()
  }catch{ /* Older hosts and partial transfers can still use individual files. */ }
 }
 await Promise.all(files.map(async url=>{
  if(!await c.match(url))await c.add(new Request(url,{cache:'no-cache'}))
 }))
 return self.skipWaiting()
}
self.oninstall=e=>e.waitUntil(install())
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
if(u.origin===location.origin&&extras.includes(path)&&e.request.method==='GET'){e.respondWith(getAsset(path));return}
if(u.origin===location.origin&&files.includes(path)&&e.request.method==='GET')e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
}