// This cache is independent of the app shell. No HD request during install or link parsing.
export const packName='athlete-v1.bin'
export async function validatePack(bytes,size,digest){
  if(bytes.byteLength!==size)throw Error('Wrong athlete pack size')
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Wrong athlete pack version')
  return bytes
}
export function decodePack(bytes){
  const n=new DataView(bytes).getUint32(0,true)
  const {version,joints,parts}=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)))
  if(version!==1)throw Error('Unknown athlete format')
  for(const attrs of Object.values(parts)){
    for(const [key,[offset,size]] of Object.entries(attrs)){
      const Type=key==='index'?Uint16Array:key==='texture'||key==='makeup'||key==='skinIndex'?Uint8Array:Float32Array
      attrs[key]=new Type(bytes,4+n+offset,size/Type.BYTES_PER_ELEMENT)
    }
  }
  return {joints,parts}
}
export async function readPack(file,{cacheOnly=false}={}){
  const verify=b=>validatePack(b,HD_SIZE,HD_HASH)
  const portable=!/^https?:/.test(document.baseURI)
  // Cache Storage requires an HTTP(S) key even for locally imported files.
  // Never fetch the placeholder URL.
  const url=new URL(packName,portable?'https://jigglelab.invalid/':document.baseURI)
  const key=url.href+'?v='+HD_HASH
  let cache
  try{
    cache=await caches.open('jl-athlete:'+url.href)
    if(!file){
      const hit=await cache.match(key)
      if(hit)return {bytes:await verify(await hit.arrayBuffer()),cached:true}
    }
  }catch{/* Storage may be disabled, evicted or corrupt. */}
  if(cacheOnly)return null
  let bytes
  if(file){
    if(file.size!==HD_SIZE)throw Error('Choose the matching athlete pack')
    bytes=await verify(await file.arrayBuffer())
  }else{
    if(portable)throw Error('Choose a local athlete pack')
    const response=await fetch(key,{cache:'no-store'})
    if(!response.ok)throw Error('HD download failed')
    bytes=await verify(await response.arrayBuffer())
  }
  try{
    if(cache){
      await cache.put(key,new Response(bytes))
      for(const old of await cache.keys())if(old.url!==key)await cache.delete(old)
      return {bytes,cached:true}
    }
  }catch{/* Keep the live model when persistence is unavailable. */}
  return {bytes,cached:false}
}
