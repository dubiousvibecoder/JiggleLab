import test from 'node:test'
import assert from 'node:assert/strict'
import {initial} from '../src/settings.js'
import {gait,armPose,cleanPose,spinePose,poseAt,putKey,defaults} from '../src/performance.js'
import {footTarget} from '../src/skeleton.js'
import {configurationLink,readConfiguration} from '../src/share.js'

test('treadmill travel follows the speed control at walking and running cadences',()=>{
  for(let speed=1;speed<=16;speed+=.5){
    const p=gait({...initial,mode:'treadmill',beltSpeed:speed})
    assert.equal(p.mode,speed>=7.5?'run':'walk')
    assert.ok(p.beltStride<=216)
    assert.ok(Math.abs(p.freq*p.beltStride*.018-speed)<1e-8)
    const phase=4*Math.PI*((p.mode==='walk'?.36:.34)+.14)
    const contact=footTarget(p,phase,1)
    assert.ok(contact.target.toArray().every(Number.isFinite))
  }
  assert.equal(gait(initial),initial)
})

test('arm motion keeps link lengths during strides, overhead reaches and degenerate targets',()=>{
  for(const reach of [88,100,112])for(const side of ['left','right']){
    const p={...initial,reach,breath:0}
    const singular={...defaults,[side+'X']:side==='left'?17.5:-17.5,[side+'Y']:17,[side+'Z']:-1}
    for(const q of [null,singular,defaults,{...defaults,[side+'Y']:74,[side+'X']:70,[side+'Pole']:90}]){
      const {shoulder,elbow,wrist}=armPose(p,side,1,0,q)
      assert.ok(Math.abs(shoulder.distanceTo(elbow)-28*reach/100)<1e-6)
      assert.ok(Math.abs(wrist.distanceTo(elbow)-24.5*reach/100)<1e-6)
    }
  }
})

test('manual targets respect limits, keep an ankle planted and preserve the source pose',()=>{
  const q=cleanPose({leftFootY:-20,rightFootY:18,look:NaN,twist:180,drop:32,spine:30})
  assert.equal(q.look,0)
  assert.equal(q.twist,55)
  const raw=new Float64Array(6),a=spinePose(raw,q)
  assert.equal(raw[1],0)
  assert.equal(a[1],-32)
  assert.equal(a[3],Math.PI/6)
  const p={...initial,mode:'rest'}
  assert.equal(footTarget(p,0,1,a,null,q).lift,0)
  assert.equal(footTarget(p,0,-1,a,null,q).lift,18)
})

test('keyframes replace by time, interpolate without overshoot and hold endpoints',()=>{
  let keys=putKey([],3,{drop:36})
  keys=putKey(keys,1,{drop:12})
  keys=putKey(keys,3,{drop:32})
  assert.deepEqual(keys.map(k=>k.time),[1,3])
  assert.equal(poseAt(keys,0).drop,12)
  assert.equal(poseAt(keys,2).drop,22)
  assert.equal(poseAt(keys,9).drop,32)
  assert.equal(poseAt(keys,1.5).drop,15.125)
  const q=poseAt(keys,1)
  q.drop=8
  assert.equal(keys[0].pose.drop,12)
  assert.deepEqual(poseAt([],1),defaults)
})

test('full body links default to sportswear and round-trip lighting, proportions and treadmill settings',()=>{
  const defaults=readConfiguration('#jl=1&region=full')
  assert.equal(defaults.cloth,true)
  assert.equal(defaults.bottom,'leggings')
  const p={...initial,region:'full',mode:'treadmill',stature:188,warmth:-15,reach:98,incline:3.5,beltSpeed:8}
  assert.deepEqual(readConfiguration(new URL(configurationLink(p,'https://example.test')).hash),{...p,fit:0,peeled:0})
})
