import test from 'node:test'
import assert from 'node:assert/strict'
import {SelfContact,SurfaceContact} from '../src/selfContact.js'

function panel(rest,edges,faces=[],split=false){
  const n=rest.length
  const original=Float32Array.from(rest)
  const geo={index:{array:faces},attributes:{original:{array:original},position:{array:original.slice()}}}
  return {rest:original,links:edges.flatMap(([a,b])=>[a*3,b*3,1]),split,
    layer:{geo,base:original},owner:Array.from({length:n/3},(_,i)=>i)}
}

function solve(parts,x,old=x){
  const contact=new SelfContact(parts)
  contact.mass.fill(1)
  contact.pos.set(x)
  contact.old.set(old)
  contact.solve(.68,1.15)
  assert.ok(contact.pos.every(Number.isFinite))
  return contact
}

test('two crossed strap segments repel even when their endpoints are far apart',()=>{
  const rest=[-1,0,0, 1,0,0, 0,-1,6, 0,1,6]
  const ribbon=panel(rest,[[0,1],[2,3]])
  const x=[-1,0,0, 1,0,0, 0,-1,.18, 0,1,.18]
  const {pos,contacts}=solve([ribbon],x)
  assert.ok(contacts>0)
  assert.ok(pos[8]-pos[2]>.65)
  assert.ok(Math.abs(pos[8]+pos[2]-.18)<1e-5)
})

test('a fast edge crossing preserves layer order, including a coincident start',()=>{
  const rest=[-1,0,0, 1,0,0, 0,-1,6, 0,1,6]
  const ribbon=panel(rest,[[0,1],[2,3]])
  const pose=z=>[-1,0,0, 1,0,0, 0,-1,z, 0,1,z]
  for(const contact of [solve([ribbon],pose(-.95),pose(.6)),solve([ribbon],pose(0))]){
    assert.ok(contact.pos[8]>contact.pos[2])
  }
})

test('a fold moving through a triangle returns to its original side',()=>{
  const tri=[-1,-1,0, 1,-1,0, 0,1,0]
  const fold=panel([...tri,0,0,7],[[0,1],[1,2],[2,0]],[0,1,2])
  const {pos}=solve([fold],[...tri,0,0,-.2],[...tri,0,0,.5])
  assert.ok(pos[11]>.05)
  assert.ok(pos[8]<0)
})

test('a split seam permits contact between formerly adjacent material points',()=>{
  const rest=[-.6,-.5,8, -.6,.5,8, .6,0,8, 1.1,0,8]
  const x=[0,-.5,8, 0,.5,8, .1,0,8, .6,0,8]
  const edges=[[0,1],[2,3]]
  assert.equal(solve([panel(rest,edges)],x).contacts,0)
  assert.ok(solve([panel(rest,edges,[],true)],x).contacts>0)
  const connected=panel(rest,[...edges,[0,2],[1,2],[0,3],[1,3]],[],false)
  assert.equal(solve([connected],x).contacts,0)
})

test('dress panels collide away from the sewn waist and retain the waistband overlap',()=>{
  const x=[-1,0,0, 1,0,0, 0,-1,.1, 0,1,.1]
  const bodice=panel([-1,-13,0,1,-13,0],[[0,1]])
  const skirt=y=>panel([0,y,5,0,y+1,5],[[0,1]])
  assert.equal(solve([bodice,skirt(-14)],x).contacts,0)
  assert.ok(solve([bodice,skirt(-24)],x).contacts>0)
})

test('surface pass separates wrinkle samples but leaves neighbours sewn together',()=>{
  const mesh=panel([0,0,0, .2,0,0, 5,0,0],[])
  const x=mesh.layer.geo.attributes.position.array
  const surface=new SurfaceContact([mesh])
  assert.equal(surface.project(true),0)
  x[6]=0;x[8]=.1
  assert.ok(surface.project(true)>0)
  assert.ok(Math.hypot(x[6]-x[0],x[7]-x[1],x[8]-x[2])>.35)
  assert.ok(Math.hypot(x[6]-x[3],x[7]-x[4],x[8]-x[5])>.35)
  assert.ok(x.every(Number.isFinite))
})
