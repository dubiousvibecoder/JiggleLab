import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {hipBodies,hipSurface,hipParameters,bendLegs,advanceLegs,contactHips,lowerOutfit} from '../src/hips.js'
import {lowerClothing} from '../src/lowerCloth.js'
import {initial,hipShape,hipPhysics,bottoms,modes} from '../src/settings.js'
import {createSculpture} from '../src/sculpt.js'
import {configurationLink,readConfiguration} from '../src/share.js'
import {motionTarget} from '../src/motion.js'

const p={...initial,region:'both',grid:4}
const drive=[0,-981,0]
const step=(list,params,contacts=[])=>{
  for(const b of list)b.step(1/120,params,drive,contacts)
  contactHips(list)
}

test('original links open the chest, dual links preserve hip controls and clothing',()=>{
  assert.equal(readConfiguration('#jl=1&mode=run').region,'breasts')
  const setup={...p,mode:'lunge',buttSize:133,fat:25,muscle:75,bottom:'sport',bottomTint:'#33aadd'}
  const url=new URL(configurationLink(setup,'https://example.test/'))
  const result=readConfiguration(url.hash)
  for(const key of Object.keys(setup))assert.equal(result[key],setup[key],key)
  assert.equal(readConfiguration('#jl=1&region=other'),null)
  assert.equal(readConfiguration('#jl=1&buttSize=151'),null)
})

test('extreme paired geometry and tissue properties yield finite bound surfaces',()=>{
  for(const end of [2,3]){
    const setup={...p}
    for(const [k,r] of Object.entries({...hipShape,...hipPhysics}))setup[k]=r[end]
    setup.muscle=100-setup.fat
    const pair=hipBodies(setup)
    const model=createSculpture(pair,hipSurface(setup,pair))
    for(let i=0;i<96;i++)step(pair,hipParameters(setup,.4))
    for(const b of pair){
      assert.ok(b.x.every(Number.isFinite))
      assert.ok(b.marker().z< -9)
      assert.ok(b.marker().x*b.form.side>0)
    }
    model.update(true,[],(x,r)=>bendLegs(x,r,[1.2,-.4],0))
    for(const attr of Object.values(model.geo.attributes))assert.ok(attr.array.every(Number.isFinite))
  }
})

test('grip acts on one side, medial contact separates nodes, seat limits descent',()=>{
  const pair=hipBodies(p),[a,b]=pair,params=hipParameters(p)
  const anchor=Array.from(a.rest.slice(a.tip,a.tip+3))
  const contacts=[{side:-1,anchor,target:[anchor[0],anchor[1]+5,anchor[2]]}]
  for(let i=0;i<65;i++)step(pair,params,contacts)
  assert.ok(a.x[a.tip+1]>b.x[b.tip+1]+1)
  a.x[a.tip]=-.1;b.x[b.tip]=.1
  a.x[a.tip+1]=b.x[b.tip+1];a.x[a.tip+2]=b.x[b.tip+2]
  contactHips(pair)
  assert.ok(b.x[b.tip]-a.x[a.tip]>.64)
  for(let i=0;i<45;i++)step(pair,hipParameters(p,1.47,-45))
  for(const body of pair)for(let i=0;i<body.x.length;i+=3){
    if(body.weight[i]&&body.x[i+2]<-7)assert.ok(body.x[i+1]>=-45.001)
  }
})

test('motions transfer weight between legs, sitting flexes both hips',()=>{
  const angles=[0,0]
  for(const mode of Object.keys(modes)){
    const q={...p,mode}
    assert.ok(motionTarget(1.23,q,[0,0,0,0,0,0]).every(Number.isFinite))
    advanceLegs(angles,q,Math.PI,1)
    assert.ok(angles.every(Number.isFinite))
    if(mode==='walk')assert.ok(angles[0]*angles[1]<0)
    if(mode==='sit')assert.ok(angles.every(x=>x>1.4))
  }
})

test('all bottom panels, dresses and bodysuit drape and restore at rest',()=>{
  const pair=hipBodies(p),model=createSculpture(pair,hipSurface(p,pair))
  model.update(false)
  const root=new Group(),wardrobe=lowerClothing(root)
  for(const bottom of [...Object.keys(bottoms).slice(1),'dress','suit']){
    const full=['dress','suit'].includes(bottom)
    const q={...p,bottom:full?'none':bottom,cloth:full,garment:bottom==='suit'?'latex':'satin'}
    assert.equal(lowerOutfit(q),bottom)
    wardrobe.update(model.geo,q,0,drive)
    wardrobe.update(model.geo,q,.016,drive)
    const data=wardrobe.snapshot(false)
    assert.ok(data.data.length>30)
    wardrobe.update(model.geo,q,.032,drive,null,data)
    const geo=root.children[0].geometry
    assert.ok(geo.index.count>100)
    assert.ok(geo.attributes.position.array.every(Number.isFinite))
  }
  wardrobe.reset()
  assert.equal(wardrobe.snapshot(),null)
})

test('posterior prominences sit medial to the hip axes at the default depth',()=>{
  const pair=hipBodies(p),surface=hipSurface(p,pair)
  const v=surface.positions
  for(const body of pair){
    const {side,c,y}=body.form
    let tip=0
    for(let i=0;i<v.length;i+=3){
      if(v[i]*side>0 && v[i+2]<v[tip+2])tip=i
    }
    assert.ok(v[tip]*side>c*.65 && v[tip]*side<c)
    assert.ok(Math.abs(v[tip+1]-y)<2)
    assert.ok(v[tip+2]<-17 && v[tip+2]>-20)
  }
})

test('separated medial nodes retain their approach velocity until contact',()=>{
  const pair=hipBodies(p),[a,b]=pair
  const i=a.tip
  a.x[i]=-.2;b.x[i]=.2
  a.x[i+1]=b.x[i+1]+4
  a.vel[i]=1;b.vel[i]=-1
  contactHips(pair)
  assert.equal(a.vel[i],1)
  assert.equal(b.vel[i],-1)
  a.x[i+1]=b.x[i+1]
  contactHips(pair)
  assert.equal(a.vel[i],b.vel[i])
})
