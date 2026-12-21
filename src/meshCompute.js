import {smoothMesh} from './sculpt.js'

// On shape edits the worker can smooth the dense mesh while the CPU settles
// the new simulation cages. Read back once per edit, never per animation frame.
const code=`
@group(0) @binding(0) var<storage,read> source: array<f32>;
@group(0) @binding(1) var<storage,read> ring: array<u32>;
@group(0) @binding(2) var<storage,read_write> result: array<f32>;

@compute @workgroup_size(64)
fn smoothVertices(@builtin(global_invocation_id) id: vec3u){
  let i=id.x;
  if(i*3u>=arrayLength(&source)){return;}
  let start=ring[i];
  let end=ring[i+1u];
  var sum=vec3f(0.);
  for(var j=start;j<end;j++){
    let k=ring[j]*3u;
    sum+=vec3f(source[k],source[k+1u],source[k+2u]);
  }
  let mean=sum/f32(max(1u,end-start));
  for(var c=0u;c<3u;c++){
    let k=i*3u+c;
    result[k]=source[k]+0.66*(mean[c]-source[k]);
  }
}`

// Preserve face order so each vertex sums exactly the same directed edges.
export function adjacency(count,faces){
  const ring=new Uint32Array(count+1+faces.length)
  ring[0]=count+1
  for(const a of faces)ring[a+1]++
  for(let i=1;i<=count;i++)ring[i]+=ring[i-1]
  const next=ring.slice(0,count)
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2]
    ring[next[a]++]=b;ring[next[b]++]=c;ring[next[c]++]=a
  }
  return ring
}

export async function meshCompute(gpu){
  const adapter=await gpu?.requestAdapter()
  if(!adapter||adapter.info?.isFallbackAdapter)return null
  const device=await adapter.requestDevice()
  const pipeline=await device.createComputePipelineAsync({
    layout:'auto',compute:{module:device.createShaderModule({code}),entryPoint:'smoothVertices'}
  })
  let lost=false
  device.lost.then(()=>{lost=true})
  return async(mesh,passes)=>{
    if(lost)return smoothMesh(mesh,passes)
    const {positions,faces}=mesh,size=positions.byteLength,buffers=[]
    const buffer=(size,usage)=>{
      const b=device.createBuffer({size,usage})
      buffers.push(b)
      return b
    }
    try{
      const U=GPUBufferUsage,ring=adjacency(positions.length/3,faces)
      const links=buffer(ring.byteLength,U.STORAGE|U.COPY_DST)
      const pair=[0,1].map(()=>buffer(size,U.STORAGE|U.COPY_SRC|U.COPY_DST))
      const download=buffer(size,U.MAP_READ|U.COPY_DST)
      device.queue.writeBuffer(links,0,ring)
      device.queue.writeBuffer(pair[0],0,positions)
      const groups=pair.map((src,i)=>device.createBindGroup({
        layout:pipeline.getBindGroupLayout(0),
        entries:[src,links,pair[1-i]].map((buffer,binding)=>({binding,resource:{buffer}}))
      }))
      const commands=device.createCommandEncoder()
      const pass=commands.beginComputePass()
      pass.setPipeline(pipeline)
      for(let i=0;i<passes;i++){
        pass.setBindGroup(0,groups[i%2])
        pass.dispatchWorkgroups(Math.ceil(positions.length/192))
      }
      pass.end()
      commands.copyBufferToBuffer(pair[passes%2],0,download,0,size)
      device.queue.submit([commands.finish()])
      await download.mapAsync(GPUMapMode.READ)
      const output=new Float32Array(download.getMappedRange())
      if(lost||!output.some(v=>v!==0)||!output.every(Number.isFinite))throw Error('Invalid GPU surface')
      positions.set(output)
      download.unmap()
      return mesh
    }catch{
      lost=true
      return smoothMesh(mesh,passes)
    }finally{
      for(const b of buffers)b.destroy()
    }
  }
}
