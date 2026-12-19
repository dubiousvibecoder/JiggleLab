const prefix='jigglelab:'+self.registration.scope+':'
const version=prefix+'cb85c7cfe517b1c2'
const urls=["./","apple-touch-icon.png","favicon.ico","favicon.svg","icon-192.png","icon-512.png","maskable-512.png","site.webmanifest"].map(path=>new URL(path,self.registration.scope).href)
const home=urls[0]

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version)
    await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
    // Static hosts sometimes return the SPA fallback for missing assets.
    for(const url of urls.slice(1)){
      const response=await cache.match(url)
      if(response.headers.get('content-type')?.includes('text/html')){
        await caches.delete(version)
        throw new Error('Missing app asset: '+url)
      }
    }
    await self.skipWaiting()
  })())
})

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==version).map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const url=new URL(request.url)
  url.search=''
  url.hash=''
  const entry=request.mode==='navigate' && (url.href===home||url.href===home+'index.html')
  if(!entry&&!urls.includes(url.href))return
  event.respondWith((async()=>{
    const cached=await caches.match(entry?home:url.href,{cacheName:version})
    return cached||fetch(request)
  })())
})
