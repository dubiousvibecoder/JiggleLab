import test from 'node:test'
import assert from 'node:assert/strict'
import {HipLayers,BodyDynamics} from '../src/dynamics.js'
import {initial} from '../src/settings.js'
import {hipParameters,hipBodies} from '../src/hips.js'

test('a foot strike propagates up the tissue and the two layers have different responses',()=>{
  const layers=new HipLayers(),p={...hipParameters(initial),activation:0}
  const advance=(load=0)=>layers.step(1/120,{...p,load},[0,0,0],0,1,1)
  advance(1)
  assert.ok(layers.sample(-1,0,1)>0)
  assert.equal(layers.sample(0,0,1),0)
  advance()
  assert.ok(layers.sample(0,0,1)>0)
  assert.equal(layers.sample(1,1,1),0)
  advance()
  assert.ok(layers.sample(1,1,1)>0)
  assert.notEqual(layers.sample(-1,0,1),layers.sample(-1,1,1))
  for(let i=0;i<240;i++)advance()
  assert.ok(layers.x.every(x=>Math.abs(x)<.00001))
})

test('contraction lifts the muscle, a seat compresses the lower station and layer response stays bounded',()=>{
  const p=hipParameters(initial)
  for(const hz of [90,120,240]){
    const layers=new HipLayers()
    for(let j=0;j<hz;j++)layers.step(1/hz,p,[0,0,0],0,1,1)
    const lift=layers.sample(-1,0,1)
    assert.ok(layers.sample(1,0,1)>lift)
    for(let j=0;j<hz;j++)layers.step(1/hz,{...p,seat:-46},[0,0,0],0,1,1)
    assert.ok(layers.sample(-1,0,1)>lift)
    for(let j=0;j<3*hz;j++)layers.step(1/hz,{...p,fat:100,load:1},[5000,-8500,1700],1,-1,2)
    assert.ok(layers.x.every(x=>Number.isFinite(x)&&Math.abs(x)<=2.4))
    layers.reset()
    assert.ok(layers.x.every(x=>x===0)&&layers.v.every(x=>x===0))
  }
})

test('leg inertia drives the corresponding thigh and calf while the opposite side rests',()=>{
  const dynamics=new BodyDynamics(),pair=hipBodies(initial)
  const still={translation:[0,0,0],accel:Array(9).fill(0)}
  const step=angle=>dynamics.step(1/120,initial,still,still,[angle,0],pair)
  step(0);step(.1)
  assert.ok(dynamics.x[5]<0&&dynamics.x[8]<0)
  assert.ok(dynamics.x.slice(9,15).every(v=>v===0))
  dynamics.reset()
  dynamics.step(1/120,initial,{...still,translation:[100,0,-100]},still,[0,0],pair)
  assert.ok(dynamics.x[0]>0&&dynamics.x[15]<0)
  assert.ok(Math.abs(dynamics.x[18])<Math.abs(dynamics.x[15]))
  dynamics.reset();step(.1)
  assert.ok(dynamics.x.every(x=>x===0))
})

test('a leg extending backwards lifts the tissue near the fold and leaves attachments fixed',()=>{
  const [a,b]=hipBodies({...initial,buttAsym:0})
  const p=hipParameters(initial,-.6)
  for(const body of [a,b]){
    body.step(1/120,p,[0,-981,0])
    for(let i=0;i<body.x.length;i+=3){
      if(!body.weight[i])assert.deepEqual(body.x.slice(i,i+3),body.rest.slice(i,i+3))
      assert.ok(Number.isFinite(body.x[i+1]))
    }
  }
  assert.ok(a.offset.some((v,i)=>i%3===1&&v>0))
})
