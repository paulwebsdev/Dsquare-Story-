const CACHE="dsquare-offline-shell-v3";
const OFFLINE="/offline";
const OFFLINE_WRITE="/offline/write";
const PUBLIC_NAV=/^\/(?:$|discover\/?$|offline(?:\/write)?\/?$|story\/[a-z0-9-]+\/?$)/i;
const STATIC_PREFIX="/_next/static/";
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(async cache=>{
  try{await cache.add(new Request(OFFLINE,{cache:"reload"}));}catch{}
  try{await cache.add(new Request(OFFLINE_WRITE,{cache:"reload"}));}catch{}
 }).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("dsquare-offline-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(url.pathname.startsWith("/api/")||url.pathname.startsWith("/auth/")||url.pathname.startsWith("/admin")||url.pathname.startsWith("/wallet")||url.pathname.startsWith("/write")||url.pathname.startsWith("/profile")||url.pathname.startsWith("/notifications"))return;
 if(url.pathname.startsWith(STATIC_PREFIX)){
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();void caches.open(CACHE).then(cache=>cache.put(request,copy));}
   return response;
  })));
  return;
 }
 if(request.mode==="navigate"){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response.ok&&PUBLIC_NAV.test(url.pathname)){
     const copy=response.clone();
     const cache=await caches.open(CACHE);
     await cache.put(request,copy);
    }
    return response;
   }catch{
    if(url.pathname===OFFLINE_WRITE){const writerShell=await caches.match(OFFLINE_WRITE);if(writerShell)return writerShell;}
    if(PUBLIC_NAV.test(url.pathname)){
     const cached=await caches.match(request);
     if(cached)return cached;
    }
    return await caches.match(OFFLINE)||Response.error();
   }
  })());
 }
});
self.addEventListener("message",event=>{
 if(event.data?.type==="CLEAR_OFFLINE_SHELL")event.waitUntil(caches.delete(CACHE));
});
