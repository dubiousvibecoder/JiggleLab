import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {BufferAttribute,BufferGeometry,Matrix4,Vector3} from 'three'
import {readPack,decodePack,validatePack,packName} from '../src/hdPack.js'
import {segmentMatrix} from '../src/athlete.js'
import {refine,microSurface,templeLocks} from '../src/finish.js'
import {pixelScale,pixelRatio,renderBudget} from '../src/renderBudget.js'
import {readConfiguration} from '../src/share.js'

const bytes=readFileSync('assets/'+packName)
const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)
test('only verified pack bytes are accepted, including after offline storage',async()=>{
  const digest=createHash('sha256').update(bytes).digest('hex')
  assert.equal(await validatePack(buffer,bytes.length,digest),buffer)
  await assert.rejects(validatePack(buffer.slice(0,-1),bytes.length,digest),/size/)
  const broken=buffer.slice(0)
  new Uint8Array(broken)[380]^=1
  await assert.rejects(validatePack(broken,bytes.length,digest),/version/)
})
test('the fixed training suit and hair pack fits the rig and the 16-bit indices',()=>{
  const {parts}=decodePack(buffer)
  assert.deepEqual(Object.keys(parts),['athlete','eyes','lashes','pony','bun','bob'])
  for(const {position,normal,index,uv,texture,blinkDelta} of Object.values(parts)){
    const count=position.length/3
    assert.equal(normal.length,position.length)
    assert.equal(uv.length,2*count)
    assert.ok(position.every(Number.isFinite)&&normal.every(Number.isFinite))
    assert.equal(index.length%3,0)
    assert.ok(index.every(i=>i<count))
    assert.equal(new TextDecoder().decode(texture.subarray(8,12)),'WEBP')
    if(blinkDelta)assert.equal(blinkDelta.length,position.length)
  }
  const {skinWeight,skinIndex,position}=parts.athlete
  assert.equal(skinWeight.length,position.length*4/3)
  assert.equal(skinIndex.length,skinWeight.length)
  assert.ok(skinIndex.every(i=>i<11))
  for(let i=0;i<skinWeight.length;i+=4){
    assert.ok(Math.abs(skinWeight[i]+skinWeight[i+1]+skinWeight[i+2]+skinWeight[i+3]-1)<1e-6)
  }
})
test('HD segments preserve both joint positions under stretch and rotation',()=>{
  const {joints}=decodePack(buffer)
  for(const [a,b] of [['shoulder','elbow'],['elbow','hand'],['upper-leg','knee'],['knee','ankle']]){
    const from=new Vector3(...joints['l-'+a]),to=new Vector3(...joints['l-'+b])
    const start=new Vector3(-21,4,-17),end=new Vector3(1,-4,5)
    const m=segmentMatrix(new Matrix4(),from,to,start,end,1.25)
    assert.ok(from.applyMatrix4(m).distanceTo(start)<1e-6)
    assert.ok(to.applyMatrix4(m).distanceTo(end)<1e-6)
  }
})
test('scene links allow the neutral sweep but cannot trigger a pack download',()=>{
  assert.equal(readConfiguration('#jl=1&region=full&locationSet=neutral').locationSet,'neutral')
  assert.equal(readConfiguration('#jl=1&hd=true'),null)
})
test('auto resolution reacts to device targets and recovers after sustained headroom',()=>{
  const phone=renderBudget(true),pc=renderBudget(false)
  assert.equal(phone.target,30)
  assert.equal(pc.target,60)
  assert.equal(phone.sample(30),1)
  assert.ok(pc.sample(30)<1)
  for(let i=0;i<8;i++)pc.sample(8)
  assert.equal(pc.sample(8),.65)
  for(let i=0;i<3;i++)assert.equal(pc.sample(60),.65)
  assert.ok(pc.sample(60)>.65)
  pc.reset()
  assert.equal(pc.sample(60),1)
  assert.equal(pixelScale('fine',.65),1.2)
  assert.equal(pixelScale('eco',1),.72)
  assert.equal(pixelScale('auto',.73),.73)
  assert.ok(pixelRatio(3840,2160,2,false,1)**2*3840*2160<=2300001)
  assert.ok(pixelRatio(390,844,3,true,1)<=1.5)
})
test('HD visibility and refined edges preserve the athlete rig, seams and blink offsets',()=>{
  const {parts:{athlete}}=decodePack(buffer)
  const baked=readFileSync('assets/visibility.bin')
  assert.equal(baked.length,athlete.position.length/3)
  assert.ok(baked.some(v=>v<80)&&baked.some(v=>v>240))
  const source=new BufferGeometry()
  source.setIndex(new BufferAttribute(athlete.index,1))
  source.setAttribute('visibility',new BufferAttribute(Float32Array.from(baked,v=>v/255),1))
  for(const [key,width] of Object.entries({position:3,normal:3,skinWeight:4,skinIndex:4,blinkDelta:3,uv:2,makeupUV:2})){
    source.setAttribute(key,new BufferAttribute(athlete[key],width))
  }
  const fine=refine(source),count=fine.attributes.position.count
  assert.equal(fine.index.count,source.index.count*4)
  assert.ok(count<65536&&fine.index.array.every(i=>i<count))
  for(const [key,attr] of Object.entries(fine.attributes)){
    assert.equal(attr.count,count)
    assert.ok(attr.array.every(Number.isFinite))
    const src=source.attributes[key].array
    if(key!=='normal')assert.deepEqual(attr.array.subarray(0,src.length),src)
  }
  const {skinWeight,skinIndex,visibility}=fine.attributes
  assert.ok(skinIndex.array.every(i=>i<11))
  assert.ok(visibility.array.every(v=>v>=0&&v<=1))
  const weight=new Vector3()
  for(let i=0;i<count;i++){
    assert.ok(Math.abs(weight.fromBufferAttribute(skinWeight,i).manhattanLength()+skinWeight.getW(i)-1)<1e-6)
  }
  // The diagonal of a quad must receive one shared midpoint.
  source.setIndex([0,1,2,2,1,3])
  assert.equal(refine(source).attributes.position.count,baked.length+5)
})
test('the HD fabric and skin fields are deterministic and filtered at distance',()=>{
  const a=microSurface(),b=microSurface()
  assert.equal(a.generateMipmaps,true)
  assert.deepEqual(a.image.data,b.image.data)
  assert.ok(a.image.data.some(x=>x!==a.image.data[0]))
})

test('portrait texture coordinates and loose strands fit the blinking mesh',()=>{
  const {parts:{athlete:{position,makeup,makeupUV}}}=decodePack(buffer)
  assert.deepEqual(Array.from(makeup.slice(0,8)),[137,80,78,71,13,10,26,10])
  assert.equal(makeupUV.length,position.length*2/3)
  assert.ok(makeupUV.every(n=>n>=0&&n<=1))
  const {geometry}=templeLocks({value:new Vector3()})
  const {freedom,normal}=geometry.attributes
  assert.equal(freedom.count,normal.count)
  assert.ok(freedom.array.every(v=>v>=0&&v<.1))
  assert.ok(normal.array.every(Number.isFinite))
  assert.ok(geometry.index.array.every(i=>i<normal.count))
})

test('HD auto-restore cannot download missing or damaged assets',async t=>{
  const digest=createHash('sha256').update(bytes).digest('hex')
  const document={baseURI:'https://example.org/lab/'}
  const store=new Map()
  const cache={match:key=>store.get(key)?.clone(),put:(k,v)=>store.set(k,v),keys:()=>[]}
  const globals={document,caches:{open:async()=>cache},HD_HASH:digest,HD_SIZE:bytes.length}
  Object.assign(globalThis,globals)
  t.after(()=>{for(const key of Object.keys(globals))delete globalThis[key]})
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
  const restore=()=>readPack(undefined,{cacheOnly:true})
  assert.equal(await restore(),null)
  assert.equal((await readPack()).cached,true)
  assert.equal((await restore()).cached,true)
  const [key]=store.keys()
  store.set(key,new Response(new Uint8Array(bytes.length)))
  assert.equal(await restore(),null)
  store.clear()
  document.baseURI='file:///tmp/JiggleLab.html'
  assert.equal(await restore(),null)
  assert.equal((await readPack(new Blob([bytes]))).cached,true)
  assert.equal((await restore()).cached,true)
  assert.equal(fetch.mock.callCount(),1)
})
