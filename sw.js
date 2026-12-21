/* FIELDKIT v2.1.6 — offline navigation reliability.
   App shell only: no IndexedDB/localStorage modification. */
const RELEASE='2.3.23-dev';
const CACHE='fieldkit-dev-shell-v2.3.23-dev';
const PREFIX='fieldkit-dev-shell-';
const ROOT=new URL('./',self.registration.scope).href;
const ENTRY=new URL('index.html',self.registration.scope).href;
const MODULE=new URL('modern-expedition/data-foundation.mjs',self.registration.scope).href;
const LOADOUT=new URL('modern-expedition/loadout-view.js?v=23230',self.registration.scope).href;
const FOOD=new URL('modern-expedition/pantry-sharing.js?v=23230',self.registration.scope).href;
const UI=new URL('modern-expedition/modern-ui.js?v=2316',self.registration.scope).href;
const WORKSPACE=new URL('modern-expedition/workspace-recovery.js?v=23210',self.registration.scope).href;
const DARK=new URL('modern-expedition/dark-refinement.css?v=23190',self.registration.scope).href;
const PHOTOS=new URL('modern-expedition/vehicle-photos.js?v=2330',self.registration.scope).href;
const APPEARANCE=new URL('modern-expedition/appearance-gallery.js?v=23120',self.registration.scope).href;
const CORE=[ENTRY,ROOT,MODULE,LOADOUT,FOOD,UI,WORKSPACE,DARK,PHOTOS,APPEARANCE];
const OPTIONAL=['packhorse-header-logo.png','PACKHORSE_branding_upload_package/apple-touch-icon.png','PACKHORSE_branding_upload_package/icon-192.png','PACKHORSE_branding_upload_package/icon-512.png','PACKHORSE_branding_upload_package/favicon.ico','PACKHORSE_branding_upload_package/favicon-32.png','PACKHORSE_branding_upload_package/favicon-16.png','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','favicon.ico','version.json','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png','icons/favicon-32.png','icons/favicon-16.png','high-country.webp','rocky-creek.webp','misty-eucalypt.webp','ghost-gum.webp','deep-valley-trestle.webp','FIELDKIT-light-mode-exact-recolours/high-country-light.webp','FIELDKIT-light-mode-exact-recolours/rocky-creek-light.webp','FIELDKIT-light-mode-exact-recolours/misty-eucalypt-light.webp','FIELDKIT-light-mode-exact-recolours/ghost-gum-light.webp','FIELDKIT-light-mode-exact-recolours/deep-valley-trestle-light.webp'].map(x=>new URL(x,self.registration.scope).href);
const isGood=r=>r&&r.ok&&r.type!=='opaque';
async function savedEntry(){
 const current=await caches.open(CACHE);
 let result=await current.match(ENTRY);
 if(result)return result;
 result=await current.match(ROOT);
 if(result)return result;
 // Retain old known-good caches as an emergency fallback.
 const names=(await caches.keys()).filter(n=>n.startsWith(PREFIX)&&n!==CACHE).sort().reverse();
 for(const name of names){const c=await caches.open(name);result=await c.match(ENTRY)||await c.match(ROOT);if(result)return result}
 return null;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // The HTML entry is the only critical download. A missing icon cannot block installation.
 const response=await fetch(ENTRY,{cache:'reload'});
 if(!isGood(response)||!(await response.clone().text()).includes("const FK_RELEASE='2.3.23'"))throw Error('FIELDKIT offline entry download failed or release not yet available');
 await cache.put(ENTRY,response.clone());
 await cache.put(ROOT,response.clone());
 // All functionality scripts and CSS must be present before activating this shell.
 await Promise.all(CORE.filter(url=>url!==ENTRY&&url!==ROOT).map(async url=>{
  const r=await fetch(url,{cache:'reload'});if(!isGood(r))throw Error('Offline core download failed: '+url);
  await cache.put(url,r);
 }));
 // Optional files are best-effort; failures must not discard a working app shell.
 await Promise.allSettled(OPTIONAL.map(async url=>{
  const r=await fetch(url,{cache:'reload'});
  if(isGood(r))await cache.put(url,r);
 }));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 if(!await savedEntry())throw Error('FIELDKIT offline shell unavailable');
 // Keep previous shells for recovery, never delete user data or caches during activation.
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 const inScope=url.pathname.startsWith(new URL(self.registration.scope).pathname);
 if(request.mode==='navigate'&&inScope){
  event.respondWith((async()=>{
   // Use a cached entry immediately when offline, without waiting for a network timeout.
   if(self.navigator.onLine===false){const hit=await savedEntry();if(hit)return hit}
   try{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),4500);
    let response;
    try{response=await fetch(request,{cache:'no-store',signal:controller.signal})}finally{clearTimeout(timeout)}
    if(isGood(response)){
     // Cache navigation HTML only for the app's own canonical entry URLs.
     if((url.pathname===new URL(ROOT).pathname||url.pathname===new URL(ENTRY).pathname)&&(await response.clone().text()).includes("const FK_RELEASE='2.3.23'")){
      const cache=await caches.open(CACHE);
      await cache.put(ENTRY,response.clone());
      await cache.put(ROOT,response.clone());
     }
     return response;
    }
   }catch(_){}
   return await savedEntry()||new Response('FIELDKIT offline application files unavailable. Reconnect to reinstall the offline shell.',{status:503,headers:{'Content-Type':'text/plain'}});
  })());return;
 }
 if(url.pathname===new URL('version.json',self.registration.scope).pathname){
  event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>await (await caches.open(CACHE)).match(url.href)||new Response('{}',{headers:{'Content-Type':'application/json'}})));
  return;
 }
 if(CORE.includes(url.href)&&url.href!==ENTRY&&url.href!==ROOT){
  event.respondWith((async()=>{
   const hit=await (await caches.open(CACHE)).match(url.href);if(hit)return hit;
   try{return await fetch(request)}catch(_){return new Response('Module unavailable offline',{status:503})}
  })());return;
 }
 if(OPTIONAL.includes(url.href)){
  event.respondWith((async()=>{
   const cached=await (await caches.open(CACHE)).match(url.href);
   if(cached)return cached;
   try{return await fetch(request)}catch(_){return new Response('',{status:503})}
  })());
 }
});
self.addEventListener('message',event=>{
 const type=event.data?.type;
 if(type==='FIELDKIT_ACTIVATE_UPDATE'){event.waitUntil(self.skipWaiting());return}
 if(type!=='FIELDKIT_OFFLINE_CHECK'&&type!=='FIELDKIT_DIAGNOSTICS')return;
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const entry=await cache.match(ENTRY),root=await cache.match(ROOT);
  const fallback=await savedEntry();
  const data={ready:!!(entry||root),version:RELEASE,cache:CACHE,entryCached:!!entry,rootCached:!!root,fallbackAvailable:!!fallback,scope:self.registration.scope,checkedAt:new Date().toISOString()};
  event.ports?.[0]?.postMessage(data);
 })());
});

