import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group,Raycaster} from 'three'
import {initial} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {createSculpture} from '../src/sculpt.js'
import {outfits} from '../src/wardrobe.js'
import {Drape} from '../src/drape.js'
import {layers} from '../src/layers.js'
import {SkinContact} from '../src/contact.js'
import {TakeOff} from '../src/removal.js'
import {seam} from '../src/fasteners.js'
import {neckline,cutSurface,tailor,patchShape,decals} from '../src/patterns.js'

const bodies=[-1,1].map(s=>new Tissue(initial,s))
const apex=bodies.map(b=>new Vector3().fromArray(b.rest,b.tip))
const model=createSculpture(bodies)
model.update(false)

test('cloth stretches independently, replays and settles when released',()=>{
  const body=model.geo.attributes.position.array.slice()
  const layer=cutSurface(model.geo,neckline(1,-3.6,apex))
  tailor(layer,outfits.sport,apex,-3.6)
  const d=new Drape(layer,outfits.sport)
  d.contact=new SkinContact(model.geo,apex)
  d.contact.update(initial)
  layer.follow()
  d.sample()
  const {original,position,tension}=layer.geo.attributes
  const point=new Vector3()
  let tip=0,min=Infinity
  for(let i=0;i<original.count;i++){
    const dist=point.fromBufferAttribute(original,i).distanceToSquared(apex[1])
    if(dist<min){min=dist;tip=i}
  }
  function advance(n,pull){
    for(let i=0;i<n;i++)d.step(1/120,initial,[0,-981,0],pull)
    d.render(initial)
    assert.ok(position.array.every(Number.isFinite))
    return position.getZ(tip)
  }
  const z=advance(90)
  const pull=d.grab(tip)
  pull.delta=[0,0,6]
  const held=advance(60,pull)
  assert.ok(held>z+1)
  assert.ok(tension.array.filter(v=>v>.12).length>15)
  const saved=d.pack()
  assert.ok(Math.abs(advance(180)-z)<.2)
  d.restore(saved,initial)
  d.render(initial)
  assert.ok(Math.abs(position.getZ(tip)-held)<.2)
  assert.deepEqual(model.geo.attributes.position.array,body)
})

test('censorship removes relief regardless of the height control',()=>{
  assert.equal(initial.censor,true)
  const layer=cutSurface(model.geo,neckline(1,-3.6,apex))
  const d=new Drape(layer,outfits.sport)
  layer.follow()
  d.contact=new SkinContact(model.geo,apex)
  const draw=p=>{
    d.contact.update({...initial,...p})
    d.render({...initial,...p})
    return layer.geo.attributes.position.array.slice()
  }
  const flat=draw({nippleHeight:0})
  assert.deepEqual(draw({nippleHeight:9}),flat)
  assert.notDeepEqual(draw({censor:false,nippleHeight:9}),flat)
  assert.deepEqual(draw({censor:false,nippleHeight:9,pasties:'heart'}),draw({pasties:'heart'}))
})

test('all adhesive patterns are cut on both sides at minimum and maximum size',()=>{
  for(const name of Object.keys(decals))for(const size of [3,8]){
    const layer=cutSurface(model.geo,patchShape(name,size,apex))
    layer.follow()
    assert.ok(layer.geo.index.count>0)
    assert.ok(layer.base.every(Number.isFinite))
    const coords=layer.geo.attributes.original.array
    for(const a of apex){
      let closest=Infinity
      for(let i=0;i<coords.length;i+=3)closest=Math.min(closest,new Vector3().fromArray(coords,i).distanceTo(a))
      assert.ok(closest<.35,name)
    }
  }
})

test('a skirt grab survives a change of garment during playback',()=>{
  const clothing=layers(new Group(),{tint:{value:new Vector3()},heat:{value:0},hem:{value:-3.6},apex:{value:apex}})
  let t=0
  function update(item,swing,pull,replay){
    clothing.update(model.geo,item,initial,swing,t+=1/60,[0,-981,0],pull,replay)
  }
  update(outfits.satin,[3,-2])
  const ray=new Raycaster(new Vector3(0,-36,60),new Vector3(0,0,-1))
  const hit=clothing.pick(ray)
  assert.ok(hit.drape.skirt)
  const grip=hit.drape.grab(hit.index)
  grip.delta=[3,1,6]
  for(let i=0;i<10;i++)update(outfits.satin,[0,0],grip)
  const saved=clothing.snapshot()
  assert.ok(saved.lower.some(v=>v>20))
  update(outfits.lace,[0,0])
  assert.equal(clothing.pick(ray),undefined)
  update(outfits.satin,[0,0],null,saved)
  assert.deepEqual(clothing.snapshot(),saved)
})

test('a released slide holds in zero gravity and creeps with load and friction',()=>{
  const layer=cutSurface(model.geo,neckline(2,-3.6,apex))
  const d=new Drape(layer,outfits.bra)
  d.contact=new SkinContact(model.geo,apex)
  d.contact.update(initial)
  layer.follow()
  d.sample()
  const point=new Vector3()
  let tip=0,min=Infinity
  for(let i=0;i<layer.geo.attributes.original.count;i++){
    const dist=point.fromBufferAttribute(layer.geo.attributes.original,i).distanceToSquared(apex[1])
    if(dist<min){min=dist;tip=i}
  }
  const pull=d.grab(tip,true),zero=[0,0,0],gravity=[0,-981,0]
  pull.delta=[-2,3,0]
  for(let i=0;i<40;i++)d.step(1/120,initial,zero,pull)
  const start=d.live(),k=pull.center+1
  assert.ok(start.offset[k]>2)
  function drop(drive,params,n=180){
    d.restore(start,initial)
    const p={...initial,...params}
    for(let i=0;i<n;i++)d.step(1/120,p,typeof drive==='function'?drive(i):drive,null)
    return start.offset[k]-d.offset[k]
  }
  assert.ok(Math.abs(drop(zero))<.2)
  assert.ok(Math.abs(drop(gravity,{slipRate:0}))<.2)
  assert.ok(Math.abs(drop(gravity,{},12))<.2)
  const normal=drop(gravity)
  assert.ok(normal>.25&&normal<1.7)
  assert.ok(drop(gravity,{friction:5})>normal)
  assert.ok(drop(gravity,{friction:95})<normal)
  assert.ok(drop(i=>[0,-981+1850*Math.sin(i*.14),0])>normal)
  assert.ok(drop([0,981,0])<0)
})

test('removal can be reversed, cancelled or completed in either direction',()=>{
  for(const dir of [-1,1]){
    const r=new TakeOff(apex[1],300,600)
    assert.ok(r.drag(300-dir*90)<1)
    for(let i=0;i<30;i++)r.advance(1/120)
    assert.ok(r.support<1&&r.support>0)
    r.release()
    for(let i=0;i<120;i++)r.advance(1/120)
    assert.equal(r.amount,0)
    assert.equal(r.support,1)
    for(const cancel of [true,false]){
      const grip=new TakeOff(apex[1],300,600)
      assert.equal(grip.drag(300-dir*180),1)
      grip.advance(.1)
      grip.release(cancel)
      for(let i=0;i<120;i++)grip.advance(1/120)
      assert.equal(grip.amount,cancel?0:dir)
      assert.equal(grip.support,cancel?1:0)
    }
  }
})

test('all ten garments clear the body, including both dress panels',()=>{
  const root=new Group()
  const clothing=layers(root,{tint:{value:new Vector3()},heat:{value:0},hem:{value:-3.6},apex:{value:apex}})
  let time=0
  for(const item of Object.values(outfits)){
    for(const amount of [-1,1]){
      const removal={amount,grab:apex[1].toArray()}
      clothing.update(model.geo,item,initial,[0,0],time+=1/60,[0,-981,0],{removal})
      const panels=root.children.filter(mesh=>mesh.visible)
      assert.equal(panels.length,item.skirt?2:1)
      for(const mesh of panels){
        const p=mesh.geometry.attributes.position
        let min=Infinity
        for(let i=0;i<p.count;i++)min=Math.min(min,p.getY(i)*amount)
        assert.ok(min>31,item.name)
      }
      assert.deepEqual(clothing.snapshot().removal,removal)
    }
    clothing.update(model.geo,null,initial,[0,0],time+=1/60,[0,-981,0])
    assert.equal(clothing.snapshot(),null)
    assert.ok(root.children.every(mesh=>!mesh.visible))
  }
})

test('the front clasp and both shoulder straps can be picked and released independently',()=>{
  const clothing=layers(new Group(),{tint:{value:new Vector3()},heat:{value:0},hem:{value:-3.6},apex:{value:apex}})
  const p={...initial,fit:0}
  const pick=(x,y)=>clothing.pick(new Raycaster(new Vector3(x,y,60),new Vector3(0,0,-1)),p)
  for(const item of [outfits.bra,outfits.lace,outfits.leather,outfits.cross,outfits.corset,outfits.bustier]){
    const update=fit=>{p.fit=fit;clothing.update(model.geo,item,p,[0,0],0,[0,0,0])}
    update(0)
    assert.equal(pick(0,-2.2)?.action?.kind,'clasp',item.name)
    if(item.id<=5){
      assert.equal(pick(-10.4,17)?.action?.bit,1,item.name)
      assert.equal(pick(10.4,17)?.action?.bit,2,item.name)
      update(1)
      assert.notEqual(pick(-10.4,17)?.action?.kind,'strap')
      assert.equal(pick(10.4,17)?.action?.kind,'strap')
    }
    update(4)
    assert.notEqual(pick(0,-2.2)?.action?.kind,'clasp')
    update(0)
    assert.equal(pick(0,-2.2)?.action?.kind,'clasp')
  }
})

function fitted(item){
  const layer=cutSurface(model.geo,neckline(item.id,-3.6,apex))
  tailor(layer,item,apex,-3.6)
  const d=new Drape(layer,item)
  d.join=seam(layer.geo,-3.6)
  d.contact=new SkinContact(model.geo,apex)
  d.contact.update(initial)
  layer.follow()
  d.sample()
  return d
}

test('released straps hang under gravity, swing with acceleration and replay without clipping',()=>{
  for(const item of [outfits.bra,outfits.lace,outfits.leather,outfits.cross]){
    const d=fitted(item),p={...initial,fit:2}
    d.configure(p)
    let tip=0,other=0
    for(let i=0;i<d.rest.length;i+=3){
      if(d.rest[i]>0&&d.rest[i+1]>d.rest[tip+1])tip=i
      if(d.rest[i]<0&&d.rest[i+1]>d.rest[other+1])other=i
    }
    function advance(n,drive){
      for(let i=0;i<n;i++)d.step(1/120,p,drive)
      assert.ok(d.x.every(Number.isFinite))
    }
    advance(60,[0,0,0])
    const floating=d.x[tip+1]
    advance(120,[0,-981,0])
    assert.ok(d.x[tip+1]<floating-10,item.name)
    assert.ok(d.x[other+1]>19,item.name)
    const hanging=d.x[tip],height=d.x[tip+1],saved=d.pack()
    advance(45,[900,-981,0])
    assert.ok(d.x[tip]>hanging+4,item.name)
    d.restore(saved,p)
    assert.ok(Math.abs(d.x[tip+1]-height)<.06)
    d.configure(initial)
    assert.ok(d.offset.every(v=>v===0))
  }
})

test('opening releases front constraints but retains the back and allows cancellation',()=>{
  for(const item of [outfits.bra,outfits.lace,outfits.leather,outfits.cross,outfits.bustier,outfits.corset]){
    const d=fitted(item),p={...initial,fit:4},g=[0,-981,0]
    const crosses=(edges,front)=>{
      const r=d.rest
      for(let i=0;i<edges.length;i+=3){
        const a=edges[i],b=edges[i+1]
        if((r[a]>0)!==(r[b]>0)&&front*r[a+2]>5&&front*r[b+2]>5)return true
      }
      return false
    }
    assert.ok(crosses(d.links,1))
    const closed=d.pack()
    d.configure(initial,{kind:'clasp',progress:.65})
    for(let i=0;i<20;i++)d.step(1/120,initial,g)
    d.configure(initial)
    assert.deepEqual(d.pack(),closed)
    d.configure(p)
    assert.ok(!crosses(d.links,1)&&!crosses(d.bend,1))
    assert.ok(crosses(d.links,-1))
    for(let i=0;i<90;i++)d.step(1/120,p,g)
    d.render(p)
    const position=d.layer.geo.attributes.position
    const [a,b]=d.join.anchors
    assert.ok(position.getX(b)-position.getX(a)>8,item.name)
    d.configure(initial)
    assert.ok(crosses(d.links,1))
  }
})

test('each pastie can be peeled independently without a garment',()=>{
  const clothing=layers(new Group(),{tint:{value:new Vector3()},heat:{value:0},hem:{value:-3.6},apex:{value:apex}})
  for(const pasties of Object.keys(decals)){
    const p={...initial,pasties,peeled:0}
    const update=()=>clothing.update(model.geo,null,p,[0,0],0,[0,0,0])
    const pick=i=>clothing.pick(new Raycaster(new Vector3(apex[i].x,apex[i].y,60),new Vector3(0,0,-1)),p)
    update()
    assert.equal(pick(0)?.action?.kind,'peel',pasties)
    assert.equal(pick(1)?.action?.bit,2,pasties)
    p.peeled=2
    update()
    assert.equal(pick(1),undefined)
    assert.equal(pick(0)?.action?.bit,1)
  }
})
