// Positions and distances are in centimetres. Hash solver nodes, then test
// the triangles and edges incident to nearby nodes. An edge alone is a valid
// collision primitive (some narrow ribbons are one node wide).
const pitch=2.65,mask=32767
const hash=(x,y,z)=>(x+y*37+z*1369)&mask
const unit=t=>Math.max(0,Math.min(1,t))

export class SelfContact {
  constructor(parts){
    this.parts=parts
    const n=parts.reduce((sum,d)=>sum+d.rest.length,0)
    this.pos=new Float32Array(n)
    this.old=new Float32Array(n)
    this.rest=new Float32Array(n)
    this.mass=new Float32Array(n)
    this.head=new Int32Array(mask+1)
    this.next=new Int32Array(n)
    this.edges=new Array(n)
    this.faces=new Array(n)
    this.boundary=parts[0].rest.length
    this.changed=new Uint8Array(n)
    this.split=parts[0].split
    let start=0
    for(const d of parts){
      this.rest.set(d.rest,start)
      for(let a=0;a<d.rest.length;a+=3){
        this.edges[start+a]=[]
        this.faces[start+a]=[]
      }
      for(let j=0;j<d.links.length;j+=3){
        const a=d.links[j]+start,b=d.links[j+1]+start
        this.edges[a].push(b)
        this.edges[b].push(a)
      }
      const index=d.layer.geo.index.array,seen=new Set()
      for(let j=0;j<index.length;j+=3){
        const a=start+3*d.owner[index[j]],b=start+3*d.owner[index[j+1]],c=start+3*d.owner[index[j+2]]
        if(a===b||a===c||b===c)continue
        const lo=Math.min(a,b,c),hi=Math.max(a,b,c)
        const mid=a+b+c-lo-hi
        const key=(lo*n+mid)*n+hi
        if(seen.has(key))continue
        seen.add(key)
        this.faces[a].push(b,c)
        this.faces[b].push(c,a)
        this.faces[c].push(a,b)
      }
      start+=d.rest.length
    }
  }

  // Solve one mass-weighted unilateral constraint between two material
  // points. Use their previous separation to resist crossing in a substep.
  separate(a,b,c,d,u,v,w,t){
    const {pos:x,old,mass,changed,gap}=this
    let nx=u*x[a]+v*x[b]+w*x[c]+t*x[d]
    let ny=u*x[a+1]+v*x[b+1]+w*x[c+1]+t*x[d+1]
    let nz=u*x[a+2]+v*x[b+2]+w*x[c+2]+t*x[d+2]
    const dist2=nx*nx+ny*ny+nz*nz
    if(dist2>this.range2)return
    let ox=u*old[a]+v*old[b]+w*old[c]+t*old[d]
    let oy=u*old[a+1]+v*old[b+1]+w*old[c+1]+t*old[d+1]
    let oz=u*old[a+2]+v*old[b+2]+w*old[c+2]+t*old[d+2]
    // A pose loaded with coincident points has no previous contact normal.
    if(ox*ox+oy*oy+oz*oz<1e-12){
      const r=this.rest
      ox=u*r[a]+v*r[b]+w*r[c]+t*r[d]
      oy=u*r[a+1]+v*r[b+1]+w*r[c+1]+t*r[d+1]
      oz=u*r[a+2]+v*r[b+2]+w*r[c+2]+t*r[d+2]
    }
    const dot=nx*ox+ny*oy+nz*oz
    let distance=Math.sqrt(dist2)
    if(dot<=0){
      const len=Math.sqrt(ox*ox+oy*oy+oz*oz)
      if(len<1e-6)return
      nx=ox/len;ny=oy/len;nz=oz/len
      distance=dot/len
    }else{
      if(distance>=gap)return
      nx/=distance;ny/=distance;nz/=distance
    }
    const ma=mass[a]*u,mb=mass[b]*v,mc=mass[c]*w,md=mass[d]*t
    const denom=u*ma+v*mb+w*mc+t*md
    if(denom<1e-8)return
    // A fast crossing needs enough correction to recover the original
    // side even if penetration already exceeds the usual relaxation cap.
    const scale=(Math.min(.45,gap-Math.max(0,distance))-Math.min(0,distance))/denom
    for(let j=0;j<3;j++){
      const move=scale*(j===0?nx:j===1?ny:nz)
      x[a+j]+=move*ma;x[b+j]+=move*mb
      x[c+j]+=move*mc;x[d+j]+=move*md
    }
    changed[a]=changed[b]=changed[c]=changed[d]=1
    this.contacts++
  }

  // Barycentric coordinates of the point projected onto the triangle.
  pointFace(a,b,c,d){
    const x=this.pos
    const px=x[a]-x[b],py=x[a+1]-x[b+1],pz=x[a+2]-x[b+2]
    const ux=x[c]-x[b],uy=x[c+1]-x[b+1],uz=x[c+2]-x[b+2]
    const vx=x[d]-x[b],vy=x[d+1]-x[b+1],vz=x[d+2]-x[b+2]
    const uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz
    const pu=px*ux+py*uy+pz*uz,pv=px*vx+py*vy+pz*vz
    const det=uu*vv-uv*uv
    if(det<1e-8)return
    const s=(pu*vv-pv*uv)/det,t=(pv*uu-pu*uv)/det
    // Each face appears in three fans. Its largest weight owns the test.
    if(s>=0&&t>=0&&1-s-t>=Math.max(s,t))this.separate(a,b,c,d,1,s+t-1,-s,-t)
  }

  edgePair(a,b,c,d){
    const x=this.pos
    const ux=x[b]-x[a],uy=x[b+1]-x[a+1],uz=x[b+2]-x[a+2]
    const vx=x[d]-x[c],vy=x[d+1]-x[c+1],vz=x[d+2]-x[c+2]
    const px=x[c]-x[a],py=x[c+1]-x[a+1],pz=x[c+2]-x[a+2]
    const uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz
    if(uu<1e-8||vv<1e-8)return
    const pu=px*ux+py*uy+pz*uz,pv=px*vx+py*vy+pz*vz
    const det=uu*vv-uv*uv
    let s=det>1e-8?unit((pu*vv-pv*uv)/det):0
    const t=unit((uv*s-pv)/vv)
    s=unit((pu+uv*t)/uu)
    if(s<=.5&&t<=.5)this.separate(a,b,c,d,1-s,s,t-1,-t)
  }

  pair(a,b){
    const r=this.rest
    const dx=r[a]-r[b],dy=r[a+1]-r[b+1],dz=r[a+2]-r[b+2]
    const apart=this.split&&r[a+2]>4&&r[b+2]>4&&(r[a]>0)!==(r[b]>0)
    // Exclude local folds within one stencil and the sewn waist overlap.
    // The open front is topologically separate even at zero rest distance.
    if(!apart&&dx*dx+dy*dy+dz*dz<8.41)return
    if(a>=this.boundary&&b<this.boundary&&r[a+1]>-16&&r[b+1]<-11)return
    const ea=this.edges[a],eb=this.edges[b]
    if(ea.includes(b))return
    const fa=this.faces[a],fb=this.faces[b]
    for(let k=0;k<fa.length;k+=2)this.pointFace(b,a,fa[k],fa[k+1])
    for(let k=0;k<fb.length;k+=2)this.pointFace(a,b,fb[k],fb[k+1])
    for(const c of ea)for(const d of eb)if(c!==d)this.edgePair(a,c,b,d)
  }

  solve(gap,range){
    const {pos:x,head,next}=this
    this.gap=gap;this.range2=range*range
    this.contacts=0
    this.changed.fill(0)
    head.fill(-1)
    for(let a=0;a<x.length;a+=3){
      const i=Math.floor(x[a]/pitch),j=Math.floor(x[a+1]/pitch),k=Math.floor(x[a+2]/pitch)
      for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(let w=k-1;w<=k+1;w++){
        for(let b=head[hash(u,v,w)];b>=0;b=next[b]){
          const dx=x[a]-x[b],dy=x[a+1]-x[b+1],dz=x[a+2]-x[b+2]
          if(dx*dx+dy*dy+dz*dz<pitch*pitch)this.pair(a,b)
        }
      }
      const key=hash(i,j,k)
      next[a]=head[key];head[key]=a
    }
    return this.contacts
  }

  capture(){
    let start=0
    for(const d of this.parts){
      if(d.hasPrevious)this.old.set(d.x,start)
      else for(let i=0;i<d.x.length;i++)this.old[start+i]=d.base[i]+d.offset[i]
      start+=d.x.length
    }
  }

  project(pull){
    let start=0
    for(const part of this.parts){
      const {x,invMass,anchor,free,grip}=part
      this.pos.set(x,start)
      for(let a=0;a<x.length;a+=3){
        const held=pull?.drape===part&&!pull.removal?grip[a]:0
        this.mass[start+a]=invMass[a]*(free[a]?1:1-.9*anchor[a])*(1-.95*held)
      }
      start+=x.length
    }
    if(!this.solve(.68,1.5))return
    start=0
    for(const part of this.parts){
      const {x,contact,nodeContact}=part
      for(let a=0;a<x.length;a+=3){
        if(!this.changed[start+a])continue
        for(let k=a;k<a+3;k++)x[k]=this.pos[start+k]
        contact.project(x,a,part.free[a] ? .13:0,nodeContact)
      }
      start+=x.length
    }
  }
}

// A final short-range pass accounts for interpolated positions, procedural
// wrinkles and the hand-guided motion before a strap leaves the shoulder.
// Only the render surface is corrected here. Momentum comes from the lattice.
export class SurfaceContact {
  constructor(parts){
    this.parts=parts
    const n=parts.reduce((sum,d)=>sum+d.layer.base.length,0)
    this.boundary=parts[0].layer.base.length
    this.head=new Int32Array(65536)
    this.next=new Int32Array(n)
    this.pos=new Float32Array(n)
    this.rest=new Float32Array(n)
    this.owner=new Uint32Array(n)
    this.changed=new Uint8Array(n)
    let start=0,base=0
    for(const d of parts){
      this.rest.set(d.layer.geo.attributes.original.array,start)
      for(let j=0;j<d.owner.length;j++)this.owner[start+3*j]=base+3*d.owner[j]
      base+=d.rest.length
      start+=d.layer.base.length
    }
  }

  project(detached){
    const {head,next,pos:x,rest:r,owner,changed,parts,boundary}=this
    const split=parts[0].split
    const gap=.36,cell=2*gap
    head.fill(-1)
    changed.fill(0)
    let start=0
    for(const d of parts){
      x.set(d.layer.geo.attributes.position.array,start)
      start+=d.layer.base.length
    }
    let contacts=0
    for(let a=0;a<x.length;a+=3){
      const ax=x[a],ay=x[a+1],az=x[a+2]
      const i=Math.floor((ax-gap)/cell),j=Math.floor((ay-gap)/cell),k=Math.floor((az-gap)/cell)
      // Eight buckets cover the full clearance cube. Keep the correction
      // symmetric so neither side of a folded sheet is privileged.
      for(let u=i;u<=i+1;u++)for(let v=j;v<=j+1;v++)for(let w=k;w<=k+1;w++){
        const key=(u+v*53+w*2809)&65535
        for(let b=head[key];b>=0;b=next[b]){
          if(owner[a]===owner[b])continue
          const dx=x[a]-x[b],dy=x[a+1]-x[b+1],dz=x[a+2]-x[b+2]
          const d2=dx*dx+dy*dy+dz*dz
          if(d2>=gap*gap)continue
          const rx=r[a]-r[b],ry=r[a+1]-r[b+1],rz=r[a+2]-r[b+2]
          const apart=split&&r[a+2]>4&&r[b+2]>4&&(r[a]>0)!==(r[b]>0)
          if(!apart&&rx*rx+ry*ry+rz*rz<2.25)continue
          if(a>=boundary&&b<boundary&&r[a+1]>-16&&r[b+1]<-11)continue
          const d=Math.sqrt(d2),scale=.5*(gap-d)/(d||Math.sqrt(rx*rx+ry*ry+rz*rz)||1)
          const mx=(d?dx:rx)*scale,my=(d?dy:ry)*scale,mz=(d?dz:rz)*scale
          x[a]+=mx;x[a+1]+=my;x[a+2]+=mz
          x[b]-=mx;x[b+1]-=my;x[b+2]-=mz
          changed[a]=changed[b]=1
          contacts++
        }
      }
      const key=(Math.floor(ax/cell)+53*Math.floor(ay/cell)+2809*Math.floor(az/cell))&65535
      next[a]=head[key];head[key]=a
    }
    if(!contacts)return 0
    start=0
    for(const d of parts){
      const vertices=d.layer.geo.attributes.position.array
      for(let a=0;a<vertices.length;a+=3){
        if(!changed[start+a])continue
        for(let j=a;j<a+3;j++)vertices[j]=x[start+j]
        if(!detached)d.contact.project(vertices,a,.21,d.surfaceContact)
      }
      start+=vertices.length
    }
    return contacts
  }
}
