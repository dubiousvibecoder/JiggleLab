import {clamp} from './physics.js'
import {clothNormals} from './clothNormals.js'
import {SelfContact,SurfaceContact} from './selfContact.js'
import {carryStrap,clasp,hasClasp,sideBit} from './fasteners.js'

// Coarsen the material surface for constraints. Edges come from triangles,
// so two nearby but disconnected straps cannot transmit tension to each other.
function lattice(geo,spacing,separable,faces=geo.index.array){
  const xyz=geo.attributes.original.array
  const groups=new Map(),owner=new Uint32Array(xyz.length/3)
  const rest=[],counts=[],near=[],rad=[]
  for(let i=0;i<xyz.length;i+=3){
    // A closed clasp is held by edges, never by a shared solver node.
    const bank=separable&&xyz[i+2]>4&&xyz[i]>0?1:0
    const key=2*(Math.round(xyz[i]/spacing)*65536+Math.round(xyz[i+1]/spacing)*256+Math.round(xyz[i+2]/spacing))+bank
    if(!groups.has(key)){
      groups.set(key,counts.length)
      counts.push(0);rest.push(0,0,0);near.push(new Set())
    }
    const a=owner[i/3]=groups.get(key)
    counts[a]++
    for(let q=0;q<3;q++)rest[3*a+q]+=xyz[i+q]
  }
  for(let i=0;i<rest.length;i++)rest[i]/=counts[Math.floor(i/3)]
  const links=[],bend=[]
  function length(a,b){
    return Math.hypot(rest[a]-rest[b],rest[a+1]-rest[b+1],rest[a+2]-rest[b+2])
  }
  for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
    const a=owner[faces[i+j]],b=owner[faces[i+(j+1)%3]]
    if(a===b||near[a].has(b))continue
    near[a].add(b);near[b].add(a)
    links.push(3*a,3*b,length(3*a,3*b))
  }
  // Second-neighbour chords resist folding across a joint. Retain only
  // nearly opposite pairs, preventing shear locking of the coarse mesh.
  for(let a=0;a<near.length;a++){
    const shell=new Set([a,...near[a]])
    for(const b of near[a])for(const c of near[b]){
      if(shell.has(c))continue
      const d=length(3*a,3*c)
      if(c>a&&d>.96*(length(3*a,3*b)+length(3*b,3*c)))bend.push(3*a,3*c,d)
      if(d<spacing*1.85)shell.add(c)
    }
    rad.push(Array.from(shell))
  }
  // Smooth, compact interpolation of the displacement field, rather than
  // snapping each full-resolution vertex to the closest simulation node.
  const starts=[0],indices=[],weights=[]
  for(let i=0;i<xyz.length;i+=3){
    let sum=0
    for(const j of rad[owner[i/3]]){
      const a=3*j
      const d=(xyz[i]-rest[a])**2+(xyz[i+1]-rest[a+1])**2+(xyz[i+2]-rest[a+2])**2
      const w=Math.max(0,1-d/(spacing*spacing*4))**3
      if(w>.0001){indices.push(a);weights.push(w);sum+=w}
    }
    if(!sum){indices.push(3*owner[i/3]);weights.push(1);sum=1}
    for(let j=starts.at(-1);j<weights.length;j++)weights[j]/=sum
    starts.push(weights.length)
  }
  return {rest:Float32Array.from(rest),counts,owner,links:Float32Array.from(links),bend:Float32Array.from(bend),
    starts:Uint32Array.from(starts),indices:Uint32Array.from(indices),weights:Float32Array.from(weights)}
}

function project(x,edges,stiffness,scale,stress,invMass){
  for(let e=0;e<edges.length;e+=3){
    const a=edges[e],b=edges[e+1],l=edges[e+2]*scale
    const u=x[b]-x[a],v=x[b+1]-x[a+1],w=x[b+2]-x[a+2]
    const d=Math.sqrt(u*u+v*v+w*w)||.0001
    const ma=invMass?invMass[a]:1,mb=invMass?invMass[b]:1
    const correction=stiffness*(1-l/d)/(ma+mb)
    const ca=ma*correction,cb=mb*correction
    x[a]+=u*ca;x[a+1]+=v*ca;x[a+2]+=w*ca
    x[b]-=u*cb;x[b+1]-=v*cb;x[b+2]-=w*cb
    if(stress){
      const strain=d/Math.max(.1,l)-1
      stress[a]=Math.max(stress[a],strain)
      stress[b]=Math.max(stress[b],strain)
    }
  }
}

export class Drape {
  constructor(layer,item,skirt=false,spacing){
    this.layer=layer
    this.skirt=skirt
    this.id=item.id
    this.spacing=spacing??(skirt?1.95:1.48)
    this.closed=lattice(layer.geo,this.spacing,hasClasp(item.id))
    Object.assign(this,this.closed)
    this.fit=0
    this.free=new Uint8Array(this.rest.length)
    this.invMass=new Float32Array(this.rest.length).fill(1)
    for(const key of ['offset','velocity','base','x','stress','grip','anchor'])this[key]=new Float32Array(this.rest.length)
    this.fold=new Float32Array(layer.base.length/3)
    this.nodeContact=new Int32Array(this.rest.length).fill(-1)
    this.surfaceContact=new Int32Array(layer.base.length).fill(-1)
    this.slide=new Float32Array(this.rest.length)
    this.stick=new Float32Array(this.rest.length/3)
    this.slipVelocity=new Float32Array(this.rest.length)
    const coords=layer.geo.attributes.original.array
    for(let i=0;i<coords.length;i+=3){
      const x=coords[i],y=coords[i+1],z=coords[i+2]
      const phase=skirt?Math.atan2(x,z)*16+.16*y:1.67*y+.52*Math.abs(x)+.41*z+Math.sin(.71*x+.28*y)
      const wave=.5+.5*Math.sin(phase)
      this.fold[i/3]=(.09+.64*wave*wave)*(.72+.28*Math.cos(x*.78-z*.26))
    }
    this.rigid=[4,5,10].includes(item.id)
    this.slack=[0,.52,.3,.65,.12,.12,1,.8,.24,.21,.18][item.id]
    for(let i=0;i<this.rest.length;i+=3){
      const y=this.rest[i+1]
      this.anchor[i]=skirt?clamp((y+17)/3,0,1):Math.max(clamp((y-17)/5,0,1),item.skirt?clamp((-y-11)/2,0,1):0)
    }
  }
  configure(p,action,replay=false){
    if(!this.join)return
    const fit=p.fit||0,changed=this.fit^fit
    const opening=action?.kind==='clasp'?action.progress:0
    this.open=fit&clasp?1:opening
    const split=this.open>.02
    // Cancel a partial unclasp without stretching a newly reconnected edge.
    if(!replay&&split&&!(fit&clasp)&&!this.preview)this.preview=this.live()
    if(this.preview&&(!split||fit&clasp||replay)){
      if(!split&&!replay)this.restore(this.preview,p)
      this.preview=null
    }
    if(split!==this.split){
      // Rebuild neighbours, bending chords AND render interpolation on
      // the cut surface. Both layouts share identical material node IDs.
      if(split&&!this.opened)this.opened=lattice(this.layer.geo,this.spacing,true,this.join.split.array)
      Object.assign(this,split?this.opened:this.closed)
      this.layer.geo.setIndex(split?this.join.split:this.join.closed)
      this.split=split
    }
    this.hand=action?.kind==='strap'?action:null
    this.fit=fit
    if(!changed)return
    this.hasPrevious=false
    const r=this.rest,o=this.offset
    for(let a=0;a<r.length;a+=3){
      const bit=sideBit(r[a]),y=r[a+1]
      const axis=this.id>=4?10+.08*(y-12):10.35
      const strap=y>13||(y>9&&Math.abs(Math.abs(r[a])-axis)<1.6)
      this.free[a]=strap&&(fit&bit)?1:0
      // Narrow ribbons have less mass per solver node than reinforced cups.
      this.invMass[a]=this.free[a]?3.5:1
      if(replay)continue
      if(!fit){
        o.fill(0,a,a+3)
        this.slide.fill(0,a,a+3)
        this.slipVelocity.fill(0,a,a+3)
        this.velocity.fill(0,a,a+3)
        this.stick[a/3]=0
        continue
      }
      if((changed&bit)&&y>8){
        if(fit&bit)carryStrap(o,a,r,this.id,1)
        else o.fill(0,a,a+3)
      }else if(!(changed&clasp)||r[a+2]<=4||this.free[a])continue
      this.velocity.fill(0,a,a+3)
      this.slide.fill(0,a,a+3)
      this.stick[a/3]=0
      if((changed&clasp)&&!(fit&clasp))o.fill(0,a,a+3)
    }
  }
  sample(){
    this.lastSlide=null
    const {base,owner,counts,layer}=this
    base.fill(0)
    for(let j=0;j<owner.length;j++){
      const a=3*owner[j]
      for(let q=0;q<3;q++){
        base[a+q]+=layer.base[3*j+q]
      }
    }
    for(let a=0;a<base.length;a+=3){
      for(let q=0;q<3;q++)base[a+q]/=counts[a/3]
    }
  }
  grab(index,sliding=false){
    const center=this.owner[index]*3,{rest,grip}=this
    const r=sliding?(this.rigid?9:12):(this.rigid?2.45:3.45)
    for(let a=0;a<rest.length;a+=3){
      if(this.split&&rest[a+2]>4&&rest[center+2]>4&&sideBit(rest[a])!==sideBit(rest[center])){
        grip[a]=0
        continue
      }
      const d=(rest[a]-rest[center])**2+(rest[a+1]-rest[center+1])**2+(rest[a+2]-rest[center+2])**2
      grip[a]=Math.max(0,1-d/(r*r))**2
    }
    return {drape:this,center,sliding,start:this.offset.slice(),target:this.offset.slice(),delta:[0,0,0]}
  }
  // Follow curvature in short increments. A long straight translation
  // would lift the fabric off the far side of the breast or shoulder.
  slideTargets(pull){
    const {start,target,delta}=pull
    // Substeps share the same sampled body and pointer target.
    if(this.lastSlide===pull&&delta[0]===this.lastX&&delta[1]===this.lastY&&delta[2]===this.lastZ)return
    this.lastSlide=pull
    this.lastX=delta[0];this.lastY=delta[1];this.lastZ=delta[2]
    const steps=Math.max(1,Math.ceil(Math.hypot(...delta)/.55))
    for(let a=0;a<this.base.length;a+=3){
      if(!this.grip[a])continue
      const fraction=Math.min(1,this.grip[a]*1.45)/steps
      for(let j=0;j<3;j++)target[a+j]=this.base[a+j]+start[a+j]
      for(let k=0;k<steps;k++){
        for(let j=0;j<3;j++)target[a+j]+=fraction*delta[j]
        if(!this.skirt)this.contact.project(target,a,0,null,true)
      }
    }
  }
  // After a slide, the contact reference stays in material coordinates.
  // Only tangential load in excess of static friction moves it. A finite
  // travel budget represents restraint by seams and neighbouring panels.
  slip(a,dt,p,drive,tight){
    const ref=this.slide,speed=this.slipVelocity
    if(!p.slipRate){
      speed[a]=speed[a+1]=speed[a+2]=0
      return
    }
    const {n}=this.contact,j=this.nodeContact[a]
    const nx=j>=0?n[j]:0,ny=j>=0?n[j+1]:0,nz=j>=0?n[j+2]:0
    const normal=drive[0]*nx+drive[1]*ny+drive[2]*nz
    const u=drive[0]-normal*nx,v=drive[1]-normal*ny,w=drive[2]-normal*nz
    const force=Math.sqrt(u*u+v*v+w*w)
    const friction=.01*p.friction
    const threshold=friction*(420+640*tight+.38*Math.max(0,-normal))
    const excess=Math.max(0,force-threshold)
    const speedScale=(p.slipRate*.01)*(1.3-.86*tight)*(1-friction*.65)
    const flow=speedScale*Math.min(5,excess*.00145*(1+excess/2400))/(force||1)
    const blend=1-Math.exp(-dt*6)
    speed[a]+=(flow*u-speed[a])*blend
    speed[a+1]+=(flow*v-speed[a+1])*blend
    speed[a+2]+=(flow*w-speed[a+2])*blend
    const mobility=dt*this.stick[a/3]*(1-this.anchor[a])
    for(let k=a;k<a+3;k++){
      const step=speed[k]*mobility
      ref[k]+=step*Math.max(0,1-Math.max(0,Math.sign(step)*ref[k]/11)**3)
    }
  }
  step(dt,p,drive,pull,inertia,skirt){
    const topology=this.split?this.opened:this.closed
    if(!topology.collision||topology.collision.parts[1]!== (skirt??undefined)){
      topology.collision=new SelfContact(skirt?[this,skirt]:[this])
    }
    topology.collision.capture()
    this.predict(dt,p,drive,pull,inertia)
    if(skirt)skirt.predict(dt,p,drive,pull,inertia)
    topology.collision.project(pull)
    this.commit(dt)
    if(skirt)skirt.commit(dt)
  }
  predict(dt,p,drive,pull,inertia){
    const {x,velocity:v,offset:o,base,stress,anchor,grip}=this
    const tension=p.taut/100,folds=p.folds/100
    const tight=this.rigid ? .88 : .27+.59*tension
    const damping=Math.exp(-dt*(9+8*tight))
    const stretch=1+(folds*.042*this.slack-.044*tension)
    const pulling=pull?.drape===this&&!pull.removal
    const sliding=pulling&&pull.sliding
    if(sliding)this.slideTargets(pull)
    this.moved=sliding&&Math.hypot(...pull.delta)>.15
    stress.fill(0)
    const freeDrag=Math.exp(-dt*(1.5+.045*p.drag))
    const {rest:r,fit,open}=this
    const accel=inertia?.accel,rate=inertia?.rate
    for(let a=0;a<x.length;a+=3){
      const side=r[a]>0?1:-1
      const loose=this.free[a]
      if(!loose&&this.stick[a/3]&&!(sliding&&grip[a]))this.slip(a,dt,p,drive,tight)
      // The elastic band recoils toward each side seam. As tension is
      // released the fronts rotate outwards, leaving the back attached.
      const panel=open?open*clamp((r[a+2]-3)/5,0,1)*clamp((15-r[a+1])/6,0,1):0
      const arm=14-Math.abs(r[a]),depth=r[a+2]-6
      const angle=panel*(1.12+.32*tight)
      const sin=Math.sin(angle),cos=Math.cos(angle)
      const k=loose?0:(74+136*tight)*(1-.28*panel)+anchor[a]*780
      const px=base[a]+o[a],py=base[a+1]+o[a+1],pz=base[a+2]+o[a+2]
      const vx=v[a],vy=v[a+1],vz=v[a+2]
      for(let j=0;j<3;j++){
        const i=a+j
        let force=drive[j]
        if((loose||panel||this.contact.lower)&&accel){
          force-=accel[j]*px+accel[3+j]*py+accel[6+j]*pz
          force-=2*(rate[j]*vx+rate[3+j]*vy+rate[6+j]*vz)
        }
        const recoil=j===0?side*(arm*(1-cos)+depth*sin):j===2?arm*sin+depth*(cos-1):0
        const gravity=loose?1:.16+.24*panel
        v[i]=v[i]*(loose?freeDrag:damping)+dt*(clamp(force,-4500,4500)*gravity-k*(o[i]-this.slide[i]-recoil))
        x[i]=base[i]+o[i]+v[i]*dt
      }
    }
    const passes=fit||open?6:3
    const mass=(fit&3)?this.invMass:null
    const stiffness=passes>3 ? .78+.18*tight : .28+.52*tight
    for(let pass=0;pass<passes;pass++){
      project(x,this.links,stiffness,stretch,pass===passes-1?stress:null,mass)
      project(x,this.bend,.04+.25*tight,1,null,mass)
      for(let a=0;a<x.length;a+=3){
        const loose=this.free[a]
        const held=pulling&&grip[a]>0
        const hold=this.stick[a/3]
        if(hold&&!held&&!loose){
          const weight=hold*(.66+.003*p.friction)
          for(let i=a;i<a+3;i++)x[i]+=(base[i]+this.slide[i]-x[i])*weight
        }
        if(held){
          const weight=grip[a]*(sliding ? .38 : .78)*(loose?1:1-anchor[a]*.82)
          for(let j=0;j<3;j++){
            const i=a+j
            const goal=sliding?pull.target[i]:base[i]+pull.start[i]+pull.delta[j]
            x[i]+=(goal-x[i])*weight
          }
        }
        // Bound the travel from the previous material position even on
        // abrupt pointer jumps. A node cannot skip the collision band.
        const pin=loose?0:anchor[a]*.34
        const dx=(x[a]-base[a])*(1-pin)-o[a]
        const dy=(x[a+1]-base[a+1])*(1-pin)-o[a+1]
        const dz=(x[a+2]-base[a+2])*(1-pin)-o[a+2]
        const t=Math.min(1,Math.min(loose?1:.48,dt*(loose?185:85))/Math.sqrt(dx*dx+dy*dy+dz*dz))
        x[a]=base[a]+o[a]+dx*t
        x[a+1]=base[a+1]+o[a+1]+dy*t
        x[a+2]=base[a+2]+o[a+2]+dz*t
        this.contact.project(x,a,loose ? .13:0,this.nodeContact)
        if(loose&&pass===passes-1&&this.nodeContact[a]>=0){
          // Friction acts only on a ribbon bearing against the skin.
          const n=this.contact.n,j=this.nodeContact[a],q=this.contact.points
          const h=(x[a]-q[j])*n[j]+(x[a+1]-q[j+1])*n[j+1]+(x[a+2]-q[j+2])*n[j+2]
          if(h<.145){
            const w=p.friction*.004
            for(let k=a;k<a+3;k++)x[k]+=w*(base[k]+o[k]-x[k])
            this.contact.project(x,a,.13,this.nodeContact)
          }
        }
      }
    }
  }
  commit(dt){
    this.hasPrevious=true
    const {x,base,offset:o,velocity:v,grip,moved,fit,open}=this
    const limit=fit||open?72:12
    for(let i=0;i<x.length;i++){
      const next=clamp(x[i]-base[i],-limit,limit)
      v[i]=clamp((next-o[i])/dt,-110,110)
      o[i]=next
      x[i]=base[i]+next
      if(moved&&grip[i-i%3]){
        this.slide[i]=next
        this.slipVelocity[i]=0
        if(i%3===0)this.stick[i/3]=Math.max(this.stick[i/3],Math.min(1,grip[i]*2))
      }
    }
  }
  render(p,removal,surface,dress,skirt){
    this.interpolate(p,removal,surface,dress)
    skirt?.interpolate(p,removal,surface,dress)
    if(!this.surfaceSolver||this.surfaceSolver.parts[1]!== (skirt??undefined)){
      this.surfaceSolver=new SurfaceContact(skirt?[this,skirt]:[this])
    }
    this.surfaceSolver.project(removal&&Math.abs(removal.amount)>=.1)
    for(const part of this.surfaceSolver.parts){
      const {geo}=part.layer
      geo.attributes.tension.needsUpdate=geo.attributes.position.needsUpdate=true
      clothNormals(geo)
      geo.boundingSphere=null
    }
  }
  interpolate(p,removal,surface,dress){
    const {base,normal:n,geo}=this.layer
    const {indices,weights,starts,offset,stress}=this
    const pos=geo.attributes.position.array
    const tension=geo.attributes.tension.array
    const slack=this.slack*p.folds*.01*(1-.74*p.taut*.01)
    const thickness=this.skirt ? .03 : this.contact.lower ? .36 : this.rigid ? .29 : .2
    for(let i=0;i<pos.length;i+=3){
      const k=i/3
      let u=0,v=0,w=0,s=0
      for(let j=starts[k];j<starts[k+1];j++){
        const a=indices[j],f=weights[j]
        u+=offset[a]*f;v+=offset[a+1]*f;w+=offset[a+2]*f;s+=stress[a]*f
      }
      const ease=slack*clamp(1-2.5*s,0,1)
      const fold=ease*this.fold[k]
      // Preserve clearance at the actual attachment between samples of
      // the coarse cloth lattice. A shifted panel uses live contacts instead.
      const aligned=this.contact.lower&&!this.skirt&&!this.stick[this.owner[k]]
      const inward=aligned?Math.min(0,u*n[i]+v*n[i+1]+w*n[i+2]):0
      const gap=thickness+fold-inward
      pos[i]=base[i]+u+n[i]*gap
      pos[i+1]=base[i+1]+v+n[i+1]*gap
      pos[i+2]=base[i+2]+w+n[i+2]*gap
      tension[k]=s
    }
    if(this.hand){
      const r=geo.attributes.original.array
      for(let i=0;i<pos.length;i+=3){
        if(sideBit(r[i])===this.hand.bit)carryStrap(pos,i,r,this.id,this.hand.progress)
      }
    }
    if(removal?.amount)surface.move(pos,removal,dress)
    // Once the garment wraps the outer clearance surface, its original
    // skin contacts are obsolete and can pull it into the wrong fold.
    if(!removal||Math.abs(removal.amount)<.1){
      for(let i=0;i<pos.length;i+=3)this.contact.project(pos,i,this.contact.lower ? .36 : .21,this.surfaceContact)
    }
  }
  pack(){
    const data=this.fit||this.open?new Int16Array(this.offset.length):new Int8Array(this.offset.length)
    for(let i=0;i<data.length;i++)data[i]=Math.round(this.offset[i]*10)
    return data
  }
  live(){
    return {offset:this.offset.slice(),velocity:this.velocity.slice(),stick:this.stick.slice(),
      slide:this.slide.slice(),slipVelocity:this.slipVelocity.slice()}
  }
  restore(data,p){
    this.hasPrevious=false
    if(data?.offset){
      if(data.offset.length!==this.offset.length)return
      for(const key of ['offset','velocity','stick','slide','slipVelocity'])this[key].set(data[key])
    }else{
      if(data?.length!==this.offset.length)return
      for(let i=0;i<data.length;i++)this.offset[i]=data[i]*.1
    }
    for(let i=0;i<this.x.length;i++)this.x[i]=this.base[i]+this.offset[i]
    this.stress.fill(0)
    project(this.x,this.links,0,1+(p.folds*.00042*this.slack-.00044*p.taut),this.stress)
  }
}
