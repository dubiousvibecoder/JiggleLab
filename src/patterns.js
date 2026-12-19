import * as T from 'three'

const {min,max,abs,sin,cos,hypot,atan2}=Math
const smooth=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp
const band=(v,w)=>w-abs(v)

// Positive inside the pattern. Work in material coordinates so cut edges
// and decorations stay on the same triangles during deformation.
export function neckline(id,hem,apex){
  return (px,y,z)=>{
    const x=abs(px),a=apex[+(px>0)],u=x-abs(a.x),dy=y-a.y
    const front=smooth(z,-3,5)
    const arm=mix(21,mix(15.3+4*smooth(z,4,8),12.6,smooth(y,8,19)),smooth(y,2,6))-x
    const neck=mix(16,max(a.y+3,11),front)+.058*x*x
    if(id===1)return min(y-hem,max(neck-y,x-7),arm)
    if(id===2||id===3){
      const shoulder=band(x-10.35,id===3?1.05:.66)
      const cup=mix(hem+3.5-y,3.25-.054*u*u-dy,front)
      const top=cup+front*(id===3?5.5-.9*abs(u-1.5):.24*u)
      const bridge=x-1.2+max(0,-dy-1)*.34
      return min(arm,max(min(y-hem,top,mix(9,bridge,front)),min(shoulder,y-hem-1),band(y-hem-1.28,1.28)))
    }
    if(id===4||id===5){
      const rib=band(y-hem-1.5,1.32),strapX=10+.08*(y-12)
      const strap=band(x-strapX,.74)
      const path=band(abs(dy)-abs(.72*x-4.9),.83)
      const back=band(x-.74*abs(y-10),.86)
      const upper=id===4?band(dy-.17*u*front,1.02):min(strapX-x,mix(back,path,front))
      let harness=max(rib,min(y-hem-1,max(strap,upper)))
      if(id===4)harness=max(harness,min(y-hem,a.y-1.4-y,band(x,.68)))
      else harness=max(harness,band(y+13,1.16),min(band(x-7+.21*(y-hem),.83),hem-y+.5,y+13))
      return min(arm,harness)
    }
    if(id===6)return min(arm,max(mix(10,a.y-2.2+1.43*x,front)-y,x-9.65),y+14.6)
    if(id===7)return min(arm,max(neck+.8-y,x-8.4),y+14.6)
    if(id===8)return min(arm,26-y,y+30.7)
    const top=mix(a.y+.6-y,3.85-.045*u*u-dy,front)
    return min(arm,top,y-(id===9?hem-3:-17+.27*x))
  }
}

export const decals={cross:'Crosses',heart:'Hearts',star:'Stars',flower:'Flowers',circle:'Circles',diamond:'Diamonds',butterfly:'Butterflies'}
export function patchShape(name,size,apex){
  const r=size*.5
  return (px,py,pz)=>{
    const a=apex[+(px>0)],dz=pz-a.z
    if(Math.abs(dz)>r*.95||Math.abs(px-a.x)>r*1.25||Math.abs(py-a.y)>r*1.25)return -2
    const x=abs((px-a.x)/r),y=(py-a.y)/r
    const theta=atan2(y,x),d=hypot(x,y)
    let f
    switch(name){
      case 'cross':f=min(.30-abs(x-abs(y)),1.46-x-abs(y));break
      case 'heart':f=min(.98-x,.36+Math.sqrt(max(0,.25-(x-.48)**2))-y,y+.98-1.03*x);break
      case 'star':{
        const turn=Math.PI/5
        const k=abs((atan2(x,y)+turn)%(2*turn)-turn)
        f=.45*sin(turn)-d*(.45*sin(turn-k)+sin(k))
        break
      }
      case 'flower':f=.85+.14*cos(6*theta)-d;break
      case 'diamond':f=1-x-abs(y);break
      case 'butterfly':f=max(.11-x,.44-hypot(.76*(x-.55),y-.76*x),.36-hypot(x-.46,y+.39));f=min(f,.91-abs(y));break
      default:f=1-d
    }
    return r*f
  }
}

// Clip triangles on the zero contour, welding shared intersections. Each
// generated vertex retains its two skin indices and interpolation weight.
export function cutSurface(source,field,spacing=0){
  const p=source.attributes.original.array,faces=source.index.array
  const sign=new Float32Array(p.length/3),map=new Int32Array(sign.length).fill(-1)
  const coords=[],from=[],to=[],mixes=[],edge=[],triangles=[],crossings=new Map()
  for(let i=0;i<sign.length;i++)sign[i]=field(p[3*i],p[3*i+1],p[3*i+2])
  // Merge interior samples of broad panels while keeping the exact cut
  // boundary and the original skin attachments on the retained vertices.
  const clusters=new Map()
  function add(i,j,t){
    if(spacing&&i===j&&sign[i]>.65){
      const key=Math.round(p[3*i]/spacing)*65536+Math.round(p[3*i+1]/spacing)*256+Math.round(p[3*i+2]/spacing)
      if(clusters.has(key))return clusters.get(key)
      clusters.set(key,from.length)
    }
    const id=from.length
    from.push(3*i);to.push(3*j);mixes.push(t);edge.push(i===j?sign[i]:0)
    for(let q=0;q<3;q++)coords.push(mix(p[3*i+q],p[3*j+q],t))
    return id
  }
  function boundary(i,j){
    const key=min(i,j)*sign.length+max(i,j)
    if(!crossings.has(key))crossings.set(key,add(i,j,sign[i]/(sign[i]-sign[j])))
    return crossings.get(key)
  }
  const poly=[]
  for(let f=0;f<faces.length;f+=3){
    if(sign[faces[f]]<=0&&sign[faces[f+1]]<=0&&sign[faces[f+2]]<=0)continue
    poly.length=0
    for(let k=0;k<3;k++){
      const i=faces[f+k],j=faces[f+(k+1)%3]
      if(sign[i]>0){
        if(map[i]<0)map[i]=add(i,i,0)
        poly.push(map[i])
      }
      if((sign[i]>0)!==(sign[j]>0))poly.push(boundary(i,j))
    }
    for(let k=2;k<poly.length;k++)triangles.push(poly[0],poly[k-1],poly[k])
  }
  const geo=new T.BufferGeometry()
  if(spacing){
    let n=0
    for(let i=0;i<triangles.length;i+=3){
      const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
      if(a===b||b===c||a===c)continue
      triangles[n++]=a;triangles[n++]=b;triangles[n++]=c
    }
    triangles.length=n
  }
  geo.setIndex(triangles)
  geo.setAttribute('original',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('edge',new T.Float32BufferAttribute(edge,1))
  geo.setAttribute('tension',new T.BufferAttribute(new Float32Array(edge.length),1))
  geo.computeVertexNormals()
  const a=Uint32Array.from(from),b=Uint32Array.from(to),t=Float32Array.from(mixes)
  const base=new Float32Array(coords.length),normal=base.slice()
  function follow(){
    const x=source.attributes.position.array,n=source.attributes.normal.array
    for(let id=0;id<a.length;id++){
      const u=a[id],v=b[id],s=t[id]
      for(let j=0;j<3;j++){
        base[3*id+j]=x[u+j]+s*(x[v+j]-x[u+j])
        normal[3*id+j]=n[u+j]+s*(n[v+j]-n[u+j])
      }
    }
  }
  return {geo,base,normal,follow}
}

// A closed front is cut to span the gap between the cups. The two apex
// displacements drive the unsupported fabric between them. Lower panels
// descend towards the waistband instead of tracing the inframammary fold.
export function tailor(layer,item,apex,hem){
  const stretch=[0,.96,.08,.12,0,0,.76,.91,.63,.42,.53][item.id]
  if(!stretch)return
  const {base,normal,geo,follow}=layer,rest=geo.attributes.original.array
  const edge=geo.attributes.edge.array,near=[0,0],best=[Infinity,Infinity]
  const span=[],lift=[],ratio=[],mixY=[]
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i],y=rest[i+1],z=rest[i+2],side=+(x>0)
    if(z<5)continue
    const a=apex[side],dy=y-a.y,dx=x-a.x
    const distance=dx*dx+dy*dy+(z-a.z)**2
    if(distance<best[side]){best[side]=distance;near[side]=i}
    const r=abs(x/a.x)
    const bridge=(1-smooth(r,.12,.89))*smooth(z,6,9)
    const extent=max(5,a.y-hem-1.4),depth=max(0,-dy/extent)
    const bulge=max(0,1-.022*dy*dy)
    const front=9.7+(a.z-9.7)*bulge
    const chest=max(0,front-z)*bridge
    const under=max(0,a.z-.59*dx*dx/8-depth*(a.z-8.8)-z)
    const lower=smooth(depth,.24,.66)*(1-smooth(depth,.8,1))*smooth(z,5.5,8)
    const gap=stretch*max(chest,lower*under)
    if(gap<.001)continue
    span.push(i)
    lift.push(gap*(item.id===6?smooth(edge[i/3],0,1):1))
    ratio.push(Math.max(0,Math.min(1,(x-apex[0].x)/(apex[1].x-apex[0].x))))
    mixY.push(bridge*bulge*stretch)
  }
  layer.follow=()=>{
    follow()
    const [l,r]=near
    const dyL=base[l+1]-rest[l+1],dyR=base[r+1]-rest[r+1]
    const dzL=base[l+2]-rest[l+2],dzR=base[r+2]-rest[r+2]
    for(let k=0;k<span.length;k++){
      const i=span[k],blend=mixY[k],t=ratio[k]
      base[i+1]+=blend*(mix(dyL,dyR,t)+rest[i+1]-base[i+1])
      base[i+2]+=max(0,lift[k]+blend*(mix(dzL,dzR,t)+rest[i+2]-base[i+2]))
      normal[i]*=1-blend;normal[i+1]*=1-blend;normal[i+2]=mix(normal[i+2],1,blend)
    }
  }
}
