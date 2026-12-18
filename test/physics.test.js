import test from 'node:test'
import assert from 'node:assert/strict'
import {Tissue} from '../src/physics.js'
import {initial,ranges} from '../src/settings.js'
import {createSculpture} from '../src/sculpt.js'

function run(body,p,seconds,contacts=[],acc=[0,-981,0]){
  for(let i=0;i<Math.round(p.hz*seconds);i++)body.step(1/p.hz,p,acc,contacts)
  return body.x[body.tip+1]-body.rest[body.tip+1]
}
test('zero force preserves the rest shape',()=>{
  const b=new Tissue(initial,1)
  run(b,initial,1,[],[0,0,0])
  assert.ok(b.x.every((x,i)=>Math.abs(x-b.rest[i])<1e-6))
})
test('gravity, mass, elasticity and clothing change sag in the expected direction',()=>{
  function sag(patch){
    const p={...initial,...patch}
    return -run(new Tissue(p,1),p,2)
  }
  const rest=sag({})
  assert.ok(rest>0)
  assert.ok(sag({mass:1})>rest)
  assert.ok(sag({elastic:95})<rest)
  assert.ok(sag({cloth:true})<rest)
})
test('grip, release, settling and opposite-side isolation',()=>{
  const p=initial,b=new Tissue(p,1)
  const start=run(b,p,1.5)
  const anchor=Array.from(b.rest.slice(b.tip,b.tip+3)),target=[...anchor]
  target[1]+=3
  const held=run(b,p,.5,[{side:1,anchor,target}])
  assert.ok(held>start+1)
  const released=run(b,p,2,[{side:-1,anchor,target}])
  assert.ok(Math.abs(start-released)<.05)
})
test('pressure displaces surface and fixed nodes remain fixed',()=>{
  const b=new Tissue(initial,-1),p=initial
  run(b,p,1)
  const ball=Array.from(b.x.slice(b.tip,b.tip+3)),before=ball[2]
  ball[2]+=2
  run(b,p,.5,[{ball}])
  assert.ok(b.x[b.tip+2]<before-.5)
  for(let i=0;i<b.x.length;i+=3)if(!b.weight[i])assert.deepEqual(b.x.slice(i,i+3),b.rest.slice(i,i+3))
})
test('integration rates give comparable displacements',()=>{
  const sag=[90,120,240].map(hz=>{
    const p={...initial,hz}
    return run(new Tissue(p,1),p,2)
  })
  assert.ok(Math.max(...sag)-Math.min(...sag)<.25)
})
for(const end of [2,3])test('finite physical and render meshes at range index '+end,()=>{
  const p={...initial,...Object.fromEntries(Object.entries(ranges).map(([k,r])=>[k,r[end]])),cloth:true}
  const bodies=[-1,1].map(side=>new Tissue(p,side))
  const model=createSculpture(bodies)
  for(const b of bodies){
    run(b,p,.3,[],[1500,-3500,1500])
    assert.ok(b.x.every(Number.isFinite))
    assert.ok(b.vel.every(Number.isFinite))
  }
  model.update(true)
  for(const {array} of Object.values(model.geo.attributes))assert.ok(array.every(Number.isFinite))
  model.geo.dispose()
})
