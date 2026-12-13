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
writeFileSync(
  "docs/sw.js",
  `const name='training-os-public-'+ '${version}', base=new URL(self.registration.scope).pathname, files=${JSON.stringify(files.map((f) => (f === "/index.html" ? "" : f.slice(1))))}.map(f=>base+f)
self.onmessage=e=>{if(e.data==="TRAINING_BUILD")e.ports[0]?.postMessage("${version}")}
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
}`,
);
