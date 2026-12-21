// Optional, synchronous SIMD-free kernels. Mirror the JS arithmetic with a
// single reusable scratch buffer per view. No shared-memory or server headers.
export function createKernels(bytes){
  let api
  try{
    api=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  }catch{return null}
  const base=65536
  function reserve(bytes){
    const extra=base+bytes-api.memory.buffer.byteLength
    if(extra>0){
      try{api.memory.grow(Math.ceil(extra/65536))}catch{return null}
    }
    return api.memory.buffer
  }
  function normals(geo,smooth=false){
    const pos=geo.attributes.position.array,indices=geo.index.array
    const n=geo.attributes.normal
    if(pos.length<3000)return false
    const size=indices.length*4,offset=base+pos.byteLength+size
    const buffer=reserve(offset-base+pos.byteLength*(smooth?2:1))
    if(!buffer)return false
    new Float32Array(buffer,base,pos.length).set(pos)
    new Uint32Array(buffer,base+pos.byteLength,indices.length).set(indices)
    api.normals(base,base+pos.byteLength,offset,pos.length,size,smooth)
    n.array.set(new Float32Array(buffer,offset,pos.length))
    n.needsUpdate=true
    return true
  }
  function skin(pos,rest,bodies,bindings){
    let largest=0
    for(let i=0;i<bodies.length;i++){
      const b=bindings[i]
      largest=Math.max(largest,b.ids.byteLength+b.starts.byteLength+b.coeff.byteLength+
        b.influence.byteLength+bodies[i].x.byteLength+8)
    }
    const buffer=reserve(rest.byteLength+largest)
    if(!buffer)return false
    const out=new Float32Array(buffer,base,rest.length)
    out.set(rest)
    for(let i=0;i<bodies.length;i++){
      const {x,rest:nodes}=bodies[i],{ids,starts,coeff,influence}=bindings[i]
      const a=base+rest.byteLength,b=a+ids.byteLength,c=b+starts.byteLength,d=c+coeff.byteLength
      const e=(d+influence.byteLength+7)&~7
      new Uint32Array(buffer,a,ids.length).set(ids)
      new Uint32Array(buffer,b,starts.length).set(starts)
      new Float32Array(buffer,c,coeff.length).set(coeff)
      new Uint16Array(buffer,d,influence.length).set(influence)
      const delta=new Float64Array(buffer,e,x.length)
      for(let j=0;j<x.length;j++)delta[j]=x[j]-nodes[j]
      api.skin(base,a,b,d,c,e,ids.byteLength)
    }
    pos.set(out)
    return true
  }
  return {skin,normals}
}

export const kernels=typeof KERNELS==='string'
  ?createKernels(Uint8Array.from(atob(KERNELS),c=>c.charCodeAt(0))):null
