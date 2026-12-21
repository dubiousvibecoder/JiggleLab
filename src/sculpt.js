import {kernels} from './kernels.js'
import {clothNormals} from './clothNormals.js'
import * as T from 'three'
import {clamp,lateralOffset,projectionAt,widthAt,profileOffset,sectionHeight,padOverlap} from './physics.js'

// Lofted rib cage, waist and pelvis. Height, half-width, depth, forward offset.
const profile=[
  [-36,18,12,0],[-31,17.7,11.7,0],[-26,15.6,10.8,.3],[-19,12.4,9.1,.25],
  [-15,11.7,8.7,0],[-10,12.4,9.1,-.1],[-4,13.7,9.8,0],[3,14.6,10.1,.15],
  [9,15.4,10.4,.1],[14,16.2,9.9,-.2],[18,17.5,9.2,-.6],[20,17.3,8.6,-.8],
  [22,15.2,7.7,-1],[23.4,11.6,6.9,-1.1],[25,7.3,5.7,-1],[27,5.6,5.15,-.7],
  [31,5.05,4.95,-.15],[36,5,5,0]
]
export function section(y){
  let k=1
  while(k<profile.length-1&&profile[k][0]<y)k++
  const a=profile[Math.max(0,k-2)],b=profile[k-1],c=profile[k],d=profile[Math.min(profile.length-1,k+1)]
  const span=c[0]-b[0],t=clamp((y-b[0])/span,0,1)
  return [1,2,3].map(i=>b[i]+(c[i]-b[i])*t*t*(3-2*t)+span*t*(1-t)*((1-t)*(c[i]-a[i])/(c[0]-a[0])-t*(d[i]-b[i])/(d[0]-b[0])))
}
const blend=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k)
const gauss=x=>Math.exp(-x*x)
export function base(x,y,z,[w,d,cz],full=false){
  const f=x/w,g=(z-cz)/d
  let body=(Math.sqrt(f*f+g*g)-1)*d
  if(z>0){
    // Clavicles, sternum, neck tendons and abdomen
    body+=.59*gauss(x/2)*gauss((y-19)/1.7)
    body-=.64*gauss((y-18.65-.19*x-.45*Math.sin(x*.48))/1.02)*gauss((x-8)/7)
    body-=.47*gauss((x-1.8-(y-20)*.27)/.87)*gauss((y-25)/5)
    body+=.29*gauss(x/1.28)*gauss((y-8)/8)
    body+=.28*gauss(x/1.13)*gauss((y+10)/7)
    body-=.38*gauss((x-4.1)/3.5)*gauss((y+11)/7)
    body+=.36*gauss((x-7.8+.014*(y+12)**2)/1.18)*gauss((y+13)/7)
    body+=1.05*gauss(x/.6)*gauss((y+19.7)/.95)
    body+=.3*gauss((y+31-x*.64)/1.1)*gauss((x-10)/5)
    body-=.47*gauss(x/6)*gauss((y+24)/4)
  }else{
    body+=.72*gauss(x/1.65)*gauss((y-1)/22)
    body-=.7*gauss((x-8.4)/5)*gauss((y-10)/7)
  }
  if(!full&&x>9&&y>0){
    const t=clamp((17-y)*.078,0,1)
    const ax=16.7+t*3.8
    let arm=Math.sqrt((x-ax)**2+((z+1.45)*.91)**2+(y-17+t/.078)**2)-(5.55-1.15*t+.38*gauss((t-.22)/.34))
    arm=-blend(-arm,y-6.4-.32*(x-20),.68)
    body=blend(arm,body,2.6)
  }
  return -blend(-body,Math.min(y+31,31-y),.55)
}
const H=.42,NX=133,NY=163,NZ=101,S=NX*NY
const fields=[]
const X=i=>(i-66)*H,Y=j=>(j-81)*H,Z=k=>(k-36)*H
function sculpt(forms,full){
  let field=fields[+full]
  if(!field){
    field=fields[+full]=new Float32Array(S*NZ)
    for(let j=0;j<NY;j++){
      const y=Y(j),r=section(y)
      for(let i=66;i<NX;i++)for(let k=0;k<NZ;k++){
        const offset=k*S+j*NX
        field[offset+i]=field[offset+132-i]=base(X(i),y,Z(k),r,full)
      }
    }
  }
  const values=field.slice()
  for(let k=45;k<NZ;k++)for(let j=39;j<149;j++)for(let i=12;i<121;i++){
    const n=k*S+j*NX+i,x=X(i),y=Y(j),z=Z(k)
    for(const form of forms){
      const {r,d,c,y:cy,side}=form
      if(x*side< -6)continue
      const u=x*side-c,depth=z-7.65+.25*u
      const v=y-cy-profileOffset(form,depth)
      const g=v/sectionHeight(form,depth,v>0),t=clamp(g,-1,1)
      const projection=d*projectionAt(t)
      const dist=(Math.sqrt(((u-.12*depth)/(r*widthAt(t)))**2+g*g+(depth/projection)**2)-1)*r
      values[n]=blend(values[n],dist,1.6+.68*clamp(g,-1,0)+clamp(g+.14,0,1)*4.8)
    }
  }
  return values
}

// Surface nets, one vertex per cell crossed by the implicit boundary.
const offsets=[0,1,NX,NX+1,S,S+1,S+NX,S+NX+1],steps=[1,NX,S]
export function extract(values,grid,compact=false){
  return smoothMesh(rawSurface(values,grid,compact),compact?2:7)
}
function rawSurface(values,grid,compact){
  const [nx,ny,nz,x,y,z,neighbors,axes]=grid||[NX,NY,NZ,X,Y,Z,offsets,steps]
  return surfaceNet(values,nx,ny,nz,x,y,z,neighbors,axes,compact?2:1)
}
function surfaceNet(values,NX,NY,NZ,X,Y,Z,offsets,steps,stride){
  // Sample the same implicit field at half density for the wider view.
  // All three grid dimensions are odd, so both meshes reach the same ends.
  offsets=offsets.map(s=>s*stride)
  steps=steps.map(s=>s*stride)
  const S=NX*NY
  const ids=new Int32Array(values.length),vertices=[],faces=[]
  for(let k=0;k<NZ-1;k+=stride)for(let j=0;j<NY-1;j+=stride)for(let i=0;i<NX-1;i+=stride){
    const n=k*S+j*NX+i,inside=values[n]<0
    let q=1
    while(q<8&&(values[n+offsets[q]]<0)===inside)q++
    if(q===8)continue
    let dx=0,dy=0,dz=0,count=0
    for(let a=0;a<8;a++)for(let b=1;b<=4;b*=2){
      if(a&b)continue
      const f=values[n+offsets[a]],g=values[n+offsets[a|b]]
      if((f<0)===(g<0))continue
      const t=f/(f-g)
      dx+=(a&1)+(b===1?t:0);dy+=((a>>1)&1)+(b===2?t:0);dz+=(a>>2)+(b===4?t:0)
      count++
    }
    const id=ids[n]=vertices.length/3
    vertices.push(X(i+stride*dx/count),Y(j+stride*dy/count),Z(k+stride*dz/count))
    for(let a=0;a<3;a++){
      if((values[n+steps[a]]<0)===inside)continue
      const u=steps[(a+1)%3],v=steps[(a+2)%3]
      const b=ids[n-u],c=ids[n-u-v],d=ids[n-v]
      if(inside)faces.push(id,b,c,id,c,d)
      else faces.push(id,d,c,id,c,b)
    }
  }
  const Index=vertices.length/3>65535?Uint32Array:Uint16Array
  return {positions:Float32Array.from(vertices),faces:Index.from(faces)}
}
export function smoothMesh(mesh,passes){
  const {positions:pos,faces}=mesh,avg=pos.slice(),count=new Uint16Array(pos.length)
  for(let t=0;t<passes;t++){
    avg.fill(0);count.fill(0)
    for(let i=0;i<faces.length;i+=3){
      for(let j=0;j<3;j++){
        const a=3*faces[i+j],b=3*faces[i+(j+1)%3]
        count[a]++
        for(let f=0;f<3;f++)avg[a+f]+=pos[b+f]
      }
    }
    for(let i=0;i<pos.length;i++)pos[i]+=.66*(avg[i]/count[i-i%3]-pos[i])
  }
  return mesh
}

// Interpolate displacement, with a smooth transition into the stationary chest wall.
export function bind(rest,body){
  const {r,y,c,h,d,side}=body.form, nodes=body.rest
  const ids=[],influence=[],coeff=[],starts=[0],sigma=Math.max(r*.45,d*.33)
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i]*side,u=x-c,z=body.form.rear?-rest[i+2]-6:rest[i+2]-7.65+.25*u,v=rest[i+1]-y-profileOffset(body.form,z)
    if(x<=0||z<=-.14*d||Math.abs(u)>r*1.6||Math.abs(v)>h*2)continue
    const g=v/sectionHeight(body.form,z,v>0),a=clamp(g,-1,1)
    const radius=Math.sqrt(((u-lateralOffset(body.form,z,a))/(r*widthAt(a,body.form)))**2+g*g+(z/(d*projectionAt(a)))**2)
    // The cage already accounts for depth. Blend only the attachment margin
    // into the adjacent torso, keeping the upper and lower poles mobile.
    const t=clamp((1.6-radius)/.59,0,1)*clamp((z/d+.14)/.52,0,1)*clamp(x/2.3,0,1)
    if(t<.001)continue
    let sum=0
    for(let j=0;j<nodes.length;j+=3){
      if(!body.skin[j]||!body.weight[j])continue
      const dd=((rest[i]-nodes[j])**2+(rest[i+1]-nodes[j+1])**2+(rest[i+2]-nodes[j+2])**2)/(sigma*sigma)
      if(dd>4)continue
      const val=(1-dd/4)**4
      influence.push(j);coeff.push(val);sum+=val
    }
    if(!sum)continue
    for(let j=starts.at(-1);j<coeff.length;j++)coeff[j]*=t*t*(3-2*t)/sum
    ids.push(i);starts.push(coeff.length)
  }
  return {ids:Uint32Array.from(ids),starts:Uint32Array.from(starts),influence:Uint16Array.from(influence),coeff:Float32Array.from(coeff)}
}
// Refine only near the two anatomical landmarks. A shared edge gets one
// midpoint on both incident triangles, including along the patch boundary.
function refineLandmarks({positions,faces},bodies){
  const vertices=Array.from(positions)
  const centers=bodies.map(b=>new T.Vector3().fromArray(b.rest,b.tip))
  const point=new T.Vector3()
  for(const radius of [1.65,1.03]){
    const near=new Uint8Array(vertices.length/3)
    for(let i=0;i<near.length;i++){
      point.fromArray(vertices,i*3)
      if(point.z>7 && point.distanceToSquared(centers[+(point.x>0)])<radius*radius)near[i]=1
    }
    const next=[],middle=new Map()
    function midpoint(a,b){
      const key=Math.min(a,b)*near.length+Math.max(a,b)
      if(!middle.has(key)){
        middle.set(key,vertices.length/3)
        for(let j=0;j<3;j++)vertices.push((vertices[3*a+j]+vertices[3*b+j])*.5)
      }
      return middle.get(key)
    }
    for(let i=0;i<faces.length;i+=3){
      let a=faces[i],b=faces[i+1],c=faces[i+2]
      if(!near[a]&&!near[b]&&!near[c]){next.push(a,b,c);continue}
      if(!near[a]){
        if(near[b])[a,b,c]=[b,c,a]
        else [a,b,c]=[c,a,b]
      }
      const ab=midpoint(a,b),ac=midpoint(a,c)
      next.push(a,ab,ac)
      if(near[b]||near[c]){
        const bc=midpoint(b,c)
        next.push(ab,b,bc,ac,bc,c,ab,bc,ac)
      }else next.push(ab,b,c,ab,c,ac)
    }
    faces=next
  }
  const Index=vertices.length/3>65535?Uint32Array:Uint16Array
  return {positions:Float32Array.from(vertices),faces:Index.from(faces)}
}
export function surfaceLevels(bodies,field,grid,levels){
  function bound(mesh){
    const {positions,faces}=grid?mesh:refineLandmarks(mesh,bodies)
    return {positions,faces,bindings:bodies.map(b=>bind(positions,b))}
  }
  const dense=rawSurface(field,grid,false)
  const finish=mesh=>{
    const surface=bound(mesh)
    if(levels)surface.compact=bound(extract(field,grid,true))
    return surface
  }
  // Only resize jobs are asynchronous. Initial loads and offline tools do
  // not wait for an adapter or need a graphics context.
  if(typeof levels==='function')return levels(dense,7).then(finish)
  return finish(smoothMesh(dense,7))
}
export function prepareSurface(bodies,full=false,levels=false){
  return surfaceLevels(bodies,sculpt(bodies.map(b=>b.form),full),null,levels)
}
// Follow one material point on the rendered surface. The graph and the
// headless comparison use the same interpolation as the visible mesh.
export function surfaceMarker(body,{ids,starts,influence,coeff},positions){
  const target=new T.Vector3().fromArray(body.rest,body.tip),tmp=new T.Vector3()
  let best=Infinity,k=0
  for(let j=0;j<ids.length;j++){
    const distance=target.distanceToSquared(tmp.fromArray(positions,ids[j]))
    if(distance<best){best=distance;k=j}
  }
  const origin=new T.Vector3().fromArray(positions,ids[k])
  return (nodes=body.x)=>{
    const v=origin.clone()
    const velocity=nodes===body.vel
    if(velocity)v.set(0,0,0)
    for(let j=starts[k];j<starts[k+1];j++){
      const a=influence[j],f=coeff[j]
      tmp.fromArray(nodes,a)
      if(!velocity){
        tmp.x-=body.rest[a];tmp.y-=body.rest[a+1];tmp.z-=body.rest[a+2]
      }
      v.addScaledVector(tmp,f)
    }
    return v
  }
}
export function createSculpture(bodies,surface=prepareSurface(bodies),full=false,compact=false){
  const {positions,faces,bindings}=compact?surface.compact:surface
  const geo=new T.BufferGeometry()
  geo.userData.compact=compact
  geo.setIndex(new T.BufferAttribute(faces,1))
  geo.setAttribute('position',new T.BufferAttribute(surface.compact?positions.slice():positions,3))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=12
  geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(positions.length),3))
  const pos=geo.attributes.position,rest=surface.compact?positions:pos.array.slice(),strain=new Float32Array(rest.length/3)
  geo.setAttribute('original',new T.BufferAttribute(rest,3))
  geo.setAttribute('strain',new T.BufferAttribute(strain,1))
  const normals=bodies[0].form.rear||full?surfaceNormals(geo):normalUpdater(geo,bindings)
  bodies.forEach((body,i)=>{body.marker=surfaceMarker(body,surface.bindings[i],surface.positions)})
  function update(heat,pads=[],deform){
    if(!heat&&!pads.length&&kernels?.skin(pos.array,rest,bodies,bindings)){
      if(deform)deform(pos.array,rest)
      pos.needsUpdate=true
      normals()
      return
    }
    for(let b=0;b<2;b++){
      const {ids,starts,influence,coeff}=bindings[b],body=bodies[b]
      if(heat)body.measureStress()
      const {x,rest:nodes,stress}=body
      const active=pads.filter(pad=>pad.side===body.form.side)
      for(let k=0;k<ids.length;k++){
        const i=ids[k]
        let u=0,v=0,w=0,s=0
        for(let j=starts[k];j<starts[k+1];j++){
          const a=influence[j],f=coeff[j]
          u+=f*(x[a]-nodes[a]);v+=f*(x[a+1]-nodes[a+1]);w+=f*(x[a+2]-nodes[a+2])
          if(heat)s+=f*stress[a]
        }
        pos.array[i]=rest[i]+u;pos.array[i+1]=rest[i+1]+v;pos.array[i+2]=rest[i+2]+w
        if(active.length){
          // Resolve the residual penetration after skin interpolation. Use
          // the deepest pad at each vertex to avoid stacking joint pressures.
          let depth=0,normal
          for(const pad of active){
            const d=padOverlap(pos.array[i],pos.array[i+1],pos.array[i+2],pad,1.68)*pad.pressure
            if(d>depth){depth=d;normal=pad.normal}
          }
          if(depth>0){
            for(let j=0;j<3;j++)pos.array[i+j]-=normal[j]*depth
            s+=depth*.09
          }
        }
        strain[i/3]=s
      }
    }
    if(deform)deform(pos.array,rest)
    pos.needsUpdate=true
    if(heat)geo.attributes.strain.needsUpdate=true
    normals()
  }
  return {geo,update}
}

// The entire lower mesh articulates. Average over one ring to avoid
// diagonal bands from uneven surface-net cells under the studio lights.
function surfaceNormals(geo){
  // Full-body shaping moves vertices outside the tissue bindings.
  const n=geo.attributes.normal.array,avg=n.slice()
  return ()=>{
    if(kernels?.normals(geo,true))return
    clothNormals(geo)
    const faces=geo.index.array
    avg.set(n)
    for(let i=0;i<faces.length;i++){
      const a=3*faces[i],b=3*faces[i%3===2?i-2:i+1]
      avg[a]+=n[b];avg[a+1]+=n[b+1];avg[a+2]+=n[b+2]
    }
    for(let i=0;i<n.length;i+=3){
      const scale=1/(Math.sqrt(avg[i]**2+avg[i+1]**2+avg[i+2]**2)||1)
      n[i]=avg[i]*scale;n[i+1]=avg[i+1]*scale;n[i+2]=avg[i+2]*scale
    }
  }
}

// Only faces adjoining the moving region need new normals. Average across
// adjacent triangles to remove highlights from uneven surface-net cells.
function normalUpdater(geo,bindings){
  const attr=geo.attributes.normal,n=attr.array,p=geo.attributes.position.array
  const faces=geo.index.array,mask=new Uint8Array(n.length)
  for(const binding of bindings)for(const i of binding.ids)mask[i]=1
  const part=[]
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
    if(mask[a]||mask[b]||mask[c])part.push(a,b,c)
  }
  const active=Uint32Array.from(part)
  const fixed=new Float32Array(n.length),avg=fixed.slice()
  function accumulate(dest,a,b,c){
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u
    dest[a]+=i;dest[a+1]+=j;dest[a+2]+=k
    dest[b]+=i;dest[b+1]+=j;dest[b+2]+=k
    dest[c]+=i;dest[c+1]+=j;dest[c+2]+=k
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
    if(!mask[a]&&!mask[b]&&!mask[c])accumulate(fixed,a,b,c)
  }
  function normalize(i){
    const f=1/(Math.sqrt(n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])||1)
    n[i]*=f;n[i+1]*=f;n[i+2]*=f
  }
  // Smooth only the affected one-ring neighbourhood on subsequent frames.
  // Normals outside this set stay constant for the lifetime of the mesh.
  const moving=Uint32Array.from(new Set(active))
  for(const i of moving)mask[i]=1
  n.set(fixed)
  for(let i=0;i<n.length;i+=3){
    if(mask[i])n[i]=n[i+1]=n[i+2]=0
    else normalize(i)
  }
  const base=n.slice(),links=[],affected=new Set(moving)
  for(let i=0;i<faces.length;i+=3){
    for(let j=0;j<3;j++){
      const a=faces[i+j]*3,b=faces[i+(j+1)%3]*3
      if(mask[b]){links.push(a,b);affected.add(a)}
      else for(let k=0;k<3;k++)base[a+k]+=n[b+k]
    }
  }
  const smooth=Uint32Array.from(links),dirty=Uint32Array.from(affected)
  n.set(base)
  for(let i=0;i<n.length;i+=3)normalize(i)
  return ()=>{
    for(const i of moving){
      n[i]=fixed[i];n[i+1]=fixed[i+1];n[i+2]=fixed[i+2]
    }
    for(let i=0;i<active.length;i+=3)accumulate(n,active[i],active[i+1],active[i+2])
    avg.set(base)
    for(const i of moving){
      normalize(i)
      avg[i]+=n[i];avg[i+1]+=n[i+1];avg[i+2]+=n[i+2]
    }
    for(let i=0;i<smooth.length;i+=2){
      const a=smooth[i],b=smooth[i+1]
      avg[a]+=n[b];avg[a+1]+=n[b+1];avg[a+2]+=n[b+2]
    }
    for(const i of dirty){
      n[i]=avg[i];n[i+1]=avg[i+1];n[i+2]=avg[i+2]
      normalize(i)
    }
    attr.needsUpdate=true
  }
}
