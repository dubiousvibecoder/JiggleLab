import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {initial} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {createSculpture} from '../src/sculpt.js'
import {outfits} from '../src/wardrobe.js'
import {Drape} from '../src/drape.js'
import {SkinContact} from '../src/contact.js'
import {RemovalSurface} from '../src/removal.js'
import {neckline,cutSurface,tailor} from '../src/patterns.js'

// Independent parity test against the actual skin triangles along +Z.
// Include cloth triangle centers to catch edges cutting across the surface.
function countInside(body,cloth){
  const v=body.attributes.position.array,f=body.index.array
  const cells=new Map()
  for(let i=0;i<f.length;i+=3){
    const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3
    if(Math.max(v[a+2],v[b+2],v[c+2])<4)continue
    const x0=Math.floor(Math.min(v[a],v[b],v[c])),x1=Math.floor(Math.max(v[a],v[b],v[c]))
    const y0=Math.floor(Math.min(v[a+1],v[b+1],v[c+1])),y1=Math.floor(Math.max(v[a+1],v[b+1],v[c+1]))
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const key=x+128*y
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(a,b,c)
    }
  }
  let hits=0,worst=0,where=[]
  function check(x,y,z){
    if(z<4||y< -10||y>19)return
    const tris=cells.get(Math.floor(x)+128*Math.floor(y))
    if(!tris)return
    let count=0,min=Infinity
    for(let k=0;k<tris.length;k+=3){
      const a=tris[k],b=tris[k+1],c=tris[k+2]
      const dx=x-v[a],dy=y-v[a+1],u=v[b]-v[a],w=v[b+1]-v[a+1],s=v[c]-v[a],t=v[c+1]-v[a+1]
      const det=u*t-s*w
      if(!det)continue
      const q=(dx*t-dy*s)/det,r=(dy*u-dx*w)/det
      if(q<0||r<0||q+r>1)continue
      const depth=v[a+2]+q*(v[b+2]-v[a+2])+r*(v[c+2]-v[a+2])-z
      if(depth>0)count++
      min=Math.min(min,Math.abs(depth))
    }
    if(count%2){
      hits++
      if(min>worst){worst=min;where=[x,y,z].map(v=>v.toFixed(1))}
    }
  }
  const p=cloth.attributes.position.array,e=cloth.index.array
  for(let i=0;i<p.length;i+=3)check(p[i],p[i+1],p[i+2])
  for(let i=0;i<e.length;i+=3){
    const a=e[i]*3,b=e[i+1]*3,c=e[i+2]*3
    check((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3)
  }
  return {hits,worst,where}
}

const cases=[[55,'sport'],[100,'sport'],[150,'sport'],[100,'bra'],[150,'satin',100]]
for(const [breastSize,garment,sag=initial.sag] of cases)test('pull and slide '+garment+' on curved skin at '+breastSize+'%',()=>{
  const p={...initial,breastSize,cloth:true,garment,sag}
  const bodies=[-1,1].map(s=>new Tissue(p,s))
  const model=createSculpture(bodies)
  const apex=bodies.map(b=>new Vector3().fromArray(b.rest,b.tip))
  const body=model.geo
  const hem=Math.min(-3.6,...bodies.flatMap(b=>Array.from(b.rest.filter((_,i)=>i%3===1),y=>y-2.35)))
  const item=outfits[garment]
  const layer=cutSurface(body,neckline(item.id,hem,apex))
  tailor(layer,item,apex,hem)
  const d=new Drape(layer,item)
  d.contact=new SkinContact(body,apex)
  for(const b of bodies)for(let i=0;i<90;i++)b.step(1/120,p,[0,-981,0])
  model.update(false)
  d.contact.update(p)
  layer.follow()
  d.sample()
  const {original,position}=layer.geo.attributes
  let tip=0,best=Infinity
  for(let i=0;i<original.count;i++){
    const dist=new Vector3().fromBufferAttribute(original,i).distanceToSquared(apex[1])
    if(dist<best){best=dist;tip=i}
  }
  const failures=[]
  for(const [sliding,delta] of [[false,[-8,-3,7]],[true,[6,4,0]],[true,[-7,-4,0]],[false,[-6,1,-6]]]){
    d.offset.fill(0);d.velocity.fill(0);d.slide.fill(0)
    d.stick.fill(0);d.slipVelocity.fill(0)
    const step=pull=>d.step(1/120,p,[0,-981,0],pull)
    for(let i=0;i<15;i++)step()
    d.render(p)
    const start=new Vector3().fromBufferAttribute(position,tip)
    const pull=d.grab(tip,sliding)
    pull.delta=delta
    for(let i=0;i<42;i++){
      step(pull)
      if(i!==9&&i!==41)continue
      d.render(p)
      const result=countInside(body,layer.geo)
      if(result.hits)failures.push({i,delta,...result})
    }
    const end=new Vector3().fromBufferAttribute(position,tip)
    if(sliding)assert.ok((end.x-start.x)*Math.sign(delta[0])>1)
  }
  // Keep a grip near the band while the chest moves relative to the torso.
  const pull=d.grab(tip,true)
  for(let i=0;i<72;i++){
    const drive=[380*Math.cos(i*.1),-981+1900*Math.sin(i*.14),350*Math.cos(i*.14)]
    for(const b of bodies)b.step(1/120,p,drive)
    model.update(false)
    d.contact.update(p)
    layer.follow()
    d.sample()
    pull.delta=[5*Math.sin(i*.1),-5,0]
    d.step(1/120,p,drive,i<55?pull:null)
    if(i%12===11){
      d.render(p)
      const result=countInside(body,layer.geo)
      if(result.hits)failures.push({i, ...result})
    }
  }
  const surface=new RemovalSurface()
  surface.update(d.contact.points)
  for(const amount of [-.02,-.05,-.08,-.25,-.48,-.72,.02,.04,.06,.08,.12,.33,.58,.84]){
    d.render(p,{amount,grab:apex[1].toArray()},surface,item.skirt)
    const result=countInside(body,layer.geo)
    if(result.hits)failures.push({amount,...result})
  }
  assert.equal(failures.length,0,JSON.stringify(failures))
})
