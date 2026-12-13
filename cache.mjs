import { gzipSync } from "node:zlib";
import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
writeFileSync("docs/.nojekyll", "");
const files = readdirSync("docs", { recursive: true, withFileTypes: false })
  .filter(
    (x) =>
      x !== ".nojekyll" &&
      !x.endsWith(".bin") &&
      x !== "sw.js" &&
      !x.endsWith(".map") &&
      x.includes("."),
  )
  .map((x) => "/" + x.replaceAll("\\", "/"));
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync("docs" + f));
hash.update(readFileSync("cache.mjs"));
const version = hash.digest("hex").slice(0, 16);
for (const path of files.filter((f) => f.endsWith(".html"))) {
  const html = readFileSync("docs" + path, "utf8");
  writeFileSync(
    "docs" + path,
    html.replace(
      "<head>",
      '<head><meta name="training-build" content="' + version + '">',
    ),
  );
}
// One compressed request avoids dozens of round trips on slow networks.
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
  woff: "font/woff",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
  txt: "text/plain",
};
const core = files.filter((f) => !/^\/(photos|loops)\/|\/vosk-/.test(f));
const media = files.filter((f) => !core.includes(f));
const bytes = core.map((f) => readFileSync("docs" + f));
const entries = core.map((f, n) => [
  bytes[n].length,
  types[f.split(".").pop()],
]);
const bundle = gzipSync(Buffer.concat(bytes));
const checksum = createHash("sha256").update(bundle).digest("hex");
writeFileSync("docs/offline.bin", bundle);
writeFileSync(
  "docs/sw.js",
  `const name='training-os-public-'+ '${version}', base=new URL(self.registration.scope).pathname, files=${JSON.stringify(core.map((f) => (f === "/index.html" ? "" : f.slice(1))))}.map(f=>base+f)
const extras=${JSON.stringify(media.map((f) => f.slice(1)))}.map(f=>base+f)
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
 if(e.data==="TRAINING_BUILD")e.ports[0]?.postMessage("${version}")
 if(e.data==="TRAINING_MEDIA")e.waitUntil(preload())
}
async function install(){
 const c=await caches.open(name)
 if('DecompressionStream' in self){
  try{
   const res=await fetch(base+'offline.bin?v=${version}',{cache:'reload'})
   const raw=await res.arrayBuffer()
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('')
   if(!res.ok||digest!=='${checksum}')throw Error('Bundle unavailable')
   const data=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   let offset=0
   await Promise.all(${JSON.stringify(entries)}.map(([size,type],n)=>{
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
}`,
);
