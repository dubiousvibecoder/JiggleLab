import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Matrix4,Vector3} from 'three'
import {decodePack,validatePack,packName} from '../src/hdPack.js'
import {segmentMatrix} from '../src/athlete.js'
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
  assert.deepEqual(Object.keys(parts),['athlete','eyes','brows','lashes','pony','bun','bob'])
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
