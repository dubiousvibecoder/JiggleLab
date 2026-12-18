import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {initial as p} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {makeHand,joints,captureGrip,gripContacts} from '../src/hand.js'
import {createSculpture} from '../src/sculpt.js'

test('fingers close in opposition and preserve bone length on both sides',()=>{
  for(const side of [-1,1]){
    const chain=curl=>joints({side,radius:7.5,curl})
    const open=chain(0),closed=chain(1)
    assert.equal(closed.length,5)
    for(let i=0;i<5;i++){
      const a=open[i],b=closed[i]
      assert.ok(b[3].z<a[3].z-2)
      assert.equal(Math.sign(b[3].y),i===4?-1:1)
      for(let j=1;j<4;j++)assert.ok(Math.abs(a[j].distanceTo(a[j-1])-b[j].distanceTo(b[j-1]))<1e-6)
    }
  }
})

test('each finger indents the skin, only the selected volume is squeezed and it recovers',()=>{
  const bodies=[-1,1].map(side=>new Tissue(p,side))
  const model=createSculpture(bodies)
  const b=bodies[1],rig=makeHand(new Group()),acc=[0,-981,0]
  function step(contacts,n){
    for(let k=0;k<n;k++)for(const body of bodies)body.step(1/p.hz,p,acc,contacts)
  }
  step([],200)
  model.update(false)
  const start=b.x.slice(),opposite=bodies[0].x.slice()
  const origin=b.marker(),normal=new Vector3(.25,.03,1).normalize()
  const rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),normal)
  const grips=captureGrip(b,origin,rotation,7.6)
  assert.equal(grips.length,5)
  const point=origin.clone().addScaledVector(normal,1.19).toArray()
  const frame={point,side:1,rotation:rotation.toArray(),curl:.85,radius:7.6,pressure:.65,opacity:.6}
  const pads=rig.show(frame)
  assert.deepEqual(rig.show({...frame,opacity:0}),pads)
  assert.equal(rig.show({...frame,pressure:0}).length,0)
  assert.equal(pads.filter(p=>p.tip).length,5)
  step([...gripContacts(grips,1,new Vector3(),.85,.65),...pads],50)
  assert.ok(b.x.some((v,i)=>Math.abs(v-start[i])>.2))
  assert.ok(bodies[0].x.every((v,i)=>Math.abs(v-opposite[i])<.01))
  const pos=model.geo.attributes.position.array
  model.update(true)
  const smooth=pos.slice()
  for(let i=0;i<5;i++){
    model.update(true,pads.filter(pad=>pad.finger===i))
    let depth=0
    for(let j=0;j<pos.length;j++)depth=Math.max(depth,Math.abs(pos[j]-smooth[j]))
    assert.ok(depth>.08,'finger '+i+' relief '+depth)
  }
  step([],240)
  assert.ok(b.x.every((v,i)=>Math.abs(v-start[i])<.025))
})
