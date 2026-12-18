import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion} from 'three'
import {initial} from '../src/settings.js'
import {Tissue,tissueMass} from '../src/physics.js'
import {ModelTurn,TorsoFrame} from '../src/motion.js'

test('sag changes the resting profile with fixed attachments and nominal mass',()=>{
  for(const breastSize of [55,100,150]){
    const p={...initial,breastSize}
    const bodies=[0,50,100].map(sag=>new Tissue({...p,sag},1))
    const [high,middle,low]=bodies
    const mass=tissueMass(p,high.form)
    for(const b of bodies){
      assert.equal(tissueMass(p,b.form),mass)
      for(let i=0;i<b.x.length;i+=3){
        if(!b.weight[i])assert.equal(b.rest[i+1],high.rest[i+1])
        assert.equal(b.rest[i],high.rest[i])
        assert.equal(b.rest[i+2],high.rest[i+2])
      }
      for(let i=0;i<150;i++)b.step(1/p.hz,p,[0,-981,0])
    }
    const y=high.tip+1
    assert.ok(high.x[y]>middle.x[y]&&middle.x[y]>low.x[y])
    assert.ok(high.x[y]-low.x[y]>high.form.h*.4)
  }
})
test('lower fullness reshapes the underside without lowering the front tip',()=>{
  for(const breastSize of [55,100,150]){
    const p={...initial,breastSize}
    const [lean,full]=[0,100].map(fullness=>new Tissue({...p,fullness},1))
    assert.equal(tissueMass(p,full.form),tissueMass(p,lean.form))
    assert.equal(lean.rest[lean.tip+1],full.rest[full.tip+1])
    let maxDrop=0
    for(let i=1;i<lean.rest.length;i+=3)maxDrop=Math.max(maxDrop,lean.rest[i]-full.rest[i])
    assert.ok(maxDrop>lean.form.h*.15)
  }
})

test('upper size range grows in width and keeps a rounded, supported profile',()=>{
  for(const side of [-1,1]){
    const p={...initial,breastSize:150}
    const b=new Tissue(p,side),base=new Tissue(initial,side)
    const {r,d,h,y}=b.form
    assert.ok(r>base.form.r&&h>base.form.h&&d>base.form.d)
    assert.ok(d/r<1.25)
    for(let i=0;i<180;i++)b.step(1/120,p,[0,-981,0])
    assert.ok(Math.abs(b.x[b.tip+1]-y)<.25*h)
  }
})

test('a quarter turn causes inertial displacement, overshoot and settling',()=>{
  const turn=new ModelTurn(),torso=new TorsoFrame(),camera=new Quaternion()
  const p={...initial,breastSize:150},body=new Tissue(p,1)
  const dt=1/p.hz,orientation=new Matrix4()
  let start,lag=0,overshoot=0
  for(let i=-180;i<240;i++){
    if(i===0)start=body.x[body.tip]
    if(i>=0&&i<30)turn.drag(Math.PI/(60*.009),0,camera)
    const frame=torso.sample(orientation.makeRotationFromQuaternion(turn.advance(dt)),dt,p)
    body.step(dt,p,frame.drive,[],frame)
    if(i>=0&&i<30)lag=Math.max(lag,start-body.x[body.tip])
    if(i>=30)overshoot=Math.max(overshoot,body.x[body.tip]-start)
  }
  assert.ok(lag>.5&&overshoot>.5)
  assert.ok(Math.abs(body.x[body.tip]-start)<.05)
  assert.ok(Math.abs(turn.current.angleTo(camera)-Math.PI/2)<1e-5)
  turn.reset()
  assert.equal(turn.advance(dt).angleTo(camera),0)
})

test('larger sizes increase mass, static sag and response to identical acceleration',()=>{
  let prev={mass:0,sag:0,span:0}
  for(const breastSize of [55,100,150]){
    const p={...initial,breastSize}
    const b=new Tissue(p,1),dy=[]
    for(let i=0;i<360;i++){
      b.step(1/120,p,[0,-981+170*Math.sin(i*1.7*Math.PI/60),0])
      if(i>180)dy.push(b.rest[b.tip+1]-b.x[b.tip+1])
    }
    const mass=tissueMass(p,b.form)
    const sag=dy.reduce((sum,v)=>sum+v,0)/dy.length
    const span=Math.max(...dy)-Math.min(...dy)
    assert.ok(mass>prev.mass&&sag>prev.sag&&span>prev.span)
    prev={mass,sag,span}
  }
})

test('uniform translation adds no inertial force after start',()=>{
  const torso=new TorsoFrame()
  for(let i=0;i<4;i++){
    const f=torso.sample(new Matrix4().makeTranslation(i,0,0),1/120,initial)
    if(i>1)assert.ok(Math.abs(f.drive[0])<1e-8)
  }
})
test('rotating frame has radial acceleration and angular rate in local coordinates',()=>{
  const torso=new TorsoFrame(),dt=1/120
  let frame
  for(let i=0;i<5;i++)frame=torso.sample(new Matrix4().makeRotationY(2*i*dt),dt,initial)
  assert.ok(Math.abs(frame.rate[6]-2)<.01)
  assert.ok(Math.abs(frame.accel[0]+4)<.01)
  assert.ok(Math.abs(frame.accel[8]+4)<.01)
  assert.equal(frame.accel[4],0)
})
test('angular acceleration transfers opposite vertical loads across the torso',()=>{
  const p={...initial,gravity:0,asym:0}
  const torso=new TorsoFrame(),dt=1/120
  torso.sample(new Matrix4(),dt,p)
  const f=torso.sample(new Matrix4().makeRotationZ(.002),dt,p)
  const sides=[-1,1].map(s=>{
    const b=new Tissue(p,s)
    b.step(dt,p,f.drive,[],f)
    return b.vel[b.tip+1]
  })
  assert.ok(sides[0]>0&&sides[1]<0)
})
