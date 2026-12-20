import {HipLayers} from './dynamics.js'
import {outfit,garmentWeights} from './wardrobe.js'
import {restraint} from './fasteners.js'

export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))

// Signed overlap along the pad normal. A rounded falloff extends the
// footprint on the coarse cage, while the surface resolves finger width.
export function padOverlap(x,y,z,pad,spread){
  const {center:c,normal:n,radius:r}=pad
  const u=x-c[0],v=y-c[1],w=z-c[2]
  const d=u*n[0]+v*n[1]+w*n[2]
  if(d<=-r||d>=3*r)return 0
  const t=(u*u+v*v+w*w-d*d)/(spread*spread*r*r)
  if(t>=1)return 0
  return Math.min(d+r,1.6*r)*(1-t)**2*clamp(3-d/r,0,1)
}
export function shape(p,side){
  const size=p.size*(1+side*p.asym/100),s=p.breastSize/100
  // Distribute growth over the footprint too. The chest wall limits medial expansion.
  const growth=Math.max(0,s-1)
  const c=p.spacing/2+.85*growth
  const r=Math.min(c+.48,size*s**.47)
  const h=Math.min(10.6,size*p.roundness/100*s**.65/(1+.32*growth))
  const d=Math.min(1.4*r,12.3,size*p.depth/100*s/(1+.61*growth))
  return {side,c,y:p.height,r,h,d,sag:p.sag/100,fullness:p.fullness/100}
}

export function tissueMass(p,{r,h,d}){
  return p.mass*p.density/1000*(r*h*d)/(7.5**3*1.18)
}

// The same cross-sections drive the simulation cage and the rendered surface.
export function projectionAt(g){
  return 1-.046*g-.18*Math.max(g,0)**2
}
// The posterior prominence sits medial to the femur. The broad upper
// attachment runs out towards the hip, the lower fibres taper inward.
export function lateralOffset(form,depth,g){
  if(!form.rear)return .12*depth
  return form.r*(.115*g-.145*clamp(depth/form.d,0,1)**2)
}
export function widthAt(g,form){
  // Narrow towards the iliac crest above the greater trochanter.
  return 1-.065*g-(form?.rear ? .16*Math.max(0,g)**2 : 0)
}
// Vertical shear leaves the attachment fixed. For each depth the offset
// is independent of height, so changing sag preserves cross-sectional area.
export function profileOffset(form,depth){
  const t=clamp(depth/form.d,0,1)
  const drop=form.sag-.25
  // Settle the midsection along with the tip instead of stretching just the front.
  const arc=drop>0 ? 1-(1-t)**2.4 : t*t*(3-2*t)
  return (form.rear?-.045:.085)*depth-form.h*.56*drop*arc
}

// Transfer fullness towards the lower pole between wall and apex.
export function sectionHeight(form,depth,upper){
  const t=clamp(depth/form.d,0,1)
  const transfer=.25*form.fullness*4*t*(1-t)*(1.25-.5*t)
  if(form.rear)return form.h*(upper?1+.32*form.upper:.71+.24*form.fullness)
  return form.h*(upper?1.29-transfer*.72:.91+transfer)
}

// Signed volume times six. Coordinates are in cm, time in seconds.
function volume(x,a,b,c,d){
  const u=x[b]-x[a],v=x[b+1]-x[a+1],w=x[b+2]-x[a+2]
  const i=x[c]-x[a],j=x[c+1]-x[a+1],k=x[c+2]-x[a+2]
  const l=x[d]-x[a],m=x[d+1]-x[a+1],n=x[d+2]-x[a+2]
  return u*(j*n-k*m)+v*(k*l-i*n)+w*(i*m-j*l)
}

export class Tissue {
  constructor(p,side,form=shape(p,side)){
    const {r,h,d,c,y}=this.form=form
    const N=p.grid, L=Math.ceil(N/2), row=N+1, plane=row*row
    this.count=(L+1)*plane
    const x=this.x=new Float64Array(this.count*3)
    this.vel=x.slice()
    this.prev=x.slice()
    this.weight=x.slice()
    this.skin=x.slice()
    this.stress=x.slice()
    const edges=[],cells=[],seen=new Set()
    const addEdge=(i,j)=>{
      const key=Math.min(i,j)*x.length+Math.max(i,j)
      if(seen.has(key))return
      seen.add(key)
      edges.push(i,j,Math.hypot(x[i]-x[j],x[i+1]-x[j+1],x[i+2]-x[j+2]),0,this.skin[i]*this.skin[j])
    }
    for(let k=0;k<=L;k++)for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
      const a=3*(i+j*row+k*plane), u=2*i/N-1,v=2*j/N-1,t=k/L
      const f=u*Math.sqrt(1-v*v/2),g=v*Math.sqrt(1-u*u/2)
      const z=t*d*Math.sqrt(Math.max(.038,1-f*f-g*g))*projectionAt(g)
      const lateral=r*f*widthAt(g,form)+lateralOffset(form,z,g)
      x[a]=side*(form.rear?Math.max(.16,c+lateral):c+lateral)
      x[a+1]=y+g*sectionHeight(this.form,z,g>0)+profileOffset(this.form,z)
      x[a+2]=form.rear?-6-z:7.65+z-.25*lateral
      this.weight[a]=k?1:0
      this.skin[a]=k===L||i===0||j===0||i===N||j===N?1:0
      if(i*j*k===0)continue
      const b=a-3,e=a-row*3,f0=a-plane*3,o=b+e+f0-2*a
      const ring=[b,b+e-a,e,e+f0-a,f0,b+f0-a,b]
      for(let q=0;q<6;q++){
        const m=ring[q],n=ring[q+1]
        cells.push(o,m,n,a,volume(x,o,m,n,a),0)
        addEdge(o,m); addEdge(m,n); addEdge(m,a)
      }
      addEdge(o,a)
    }
    this.rest=x.slice()
    this.edges=Float64Array.from(edges)
    // Larger gland fractions progressively stiffen edges from the core outwards.
    this.core=new Float32Array(edges.length)
    for(let i=0;i<edges.length;i+=5){
      const a=edges[i],b=edges[i+1]
      const u=((x[a]+x[b])*.5*side-c)/r
      const v=((x[a+1]+x[b+1])*.5-y)/h
      const w=(form.rear?-(x[a+2]+x[b+2])*.5-6:(x[a+2]+x[b+2])*.5-7.65)/d-.38
      this.core[i]=clamp((u*u+v*v+1.75*w*w)**1.5,0,1)
    }
    this.cells=Float64Array.from(cells)
    this.volumeScale=new Float64Array(cells.length/6)
    for(let i=0;i<cells.length;i+=6)this.volumeScale[i/6]=Math.abs(cells[i+4])**(4/3)
    this.tip=3*(L*plane+Math.floor(N/2)*(row+1))
    this.mean=[0,0,0]
    this.force=[0,0,0]
    if(form.rear)this.layers=new HipLayers()
    this.slide=new Float64Array(3)
    this.slideSpeed=new Float64Array(3)
    this.offset=x.slice().fill(0)
    this.offsetSpeed=x.slice().fill(0)
    this.mobility=x.slice().fill(0)
    for(let a=0;a<x.length;a+=3){
      const depth=(form.rear?-x[a+2]-6:x[a+2]-7.65+.25*(side*x[a]-c))/d
      // Transfer shear through the whole mobile volume. The wall stays fixed,
      // but even the middle layer moves almost as far as the front surface.
      this.mobility[a]=this.weight[a]*(1-(1-clamp(depth,0,1))**6)
    }
  }

  resetSlide(){
    this.layers?.reset()
    this.slide.fill(0);this.slideSpeed.fill(0)
    this.offset.fill(0);this.offsetSpeed.fill(0)
  }

  // Three compliant modes describe collective shear and compression about the
  // gravity-loaded shape. XPBD handles the remaining local strain and contacts.
  advanceSlide(dt,p,rotation,stiff,support){
    const {slide:s,slideSpeed:v,form:{side,c,y,d,r,h}}=this
    const drive=[0,0,0]
    if(rotation){
      const {translation,accel}=rotation
      for(let q=0;q<3;q++){
        drive[q]=clamp(translation[q]-accel[q]*side*c-accel[q+3]*y-accel[q+6]*(this.form.rear?-6-.65*d:7.65+.65*d),-4200,4200)
      }
    }
    const compliance=stiff/1.42*(.65+.35*p.ligament/52)
    const damping=(this.form.rear?20+11*p.activation:5)+p.viscosity*.18+p.drag*.055+support*14
    const rear=this.form.rear
    const k=rear?[820,1480,1340]:[105,183,123],limits=rear?[.26*r,.36*h,.24*d]:[.48*r,.62*h,.3*d]
    // Oblique support converts vertical stretch and recovery into a lateral
    // restoring load, so radial movement can peak before vertical movement.
    const radial=rear?54*compliance*s[1]+1.2*v[1]:80*compliance*s[1]+2*v[1]
    const load=[drive[0]-side*radial,drive[1]+.13*side*drive[0]+.13*drive[2],drive[2]+(rear?-.12:.18)*drive[1]]
    for(let q=0;q<3;q++){
      const stretch=s[q]/limits[q]
      const spring=k[q]*compliance*(1+1.3*stretch**4)+support*(q===0?710:540)
      const a=clamp(.83*load[q],-3500,3500)-spring*s[q]
      v[q]=(v[q]+dt*a)/(1+dt*damping)
      s[q]+=dt*v[q]
      if(Math.abs(s[q])>limits[q]){
        s[q]=Math.sign(s[q])*limits[q];v[q]=0
      }
    }
    return drive
  }

  step(dt,p,acc,contacts=[],rotation=null,supportScale=1){
    const {x,rest,prev,vel,weight,form,skin,edges,cells}=this
    const mass=tissueMass(p,form)
    // Attachment area grows with size too. Bound explicit stiffness at very low masses.
    const area=form.r*form.h/56.25
    const stiff=(.48+p.elastic/80+p.gland/350)*clamp((.5*area/mass)**.8,.32,2.6)
    const item=form.rear?null:outfit(p),support=form.rear?p.hipSupport:item?p.support/100*supportScale*restraint(p,this.form.side):0
    if(item!==this.worn){
      this.worn=item
      this.coverage=item&&item.id!==1?garmentWeights(this,item):null
    }
    const {coverage}=this
    const decay=Math.exp(-dt*(p.viscosity*.22+1.7+p.drag*.095+support*9))
    const dt2=dt*dt
    const {offset,offsetSpeed,slide,mobility}=this
    const collective=this.advanceSlide(dt,p,rotation,stiff,support)
    if(form.rear)this.layers.step(dt,p,collective,support,form.side,stiff)
    // Hip flexion stretches the posterior envelope over the femur.
    // A reciprocal depth scale redistributes bulk into width and length.
    // The attachment stays fixed and the material solver handles local strain.
    const widen=form.rear ? .072*p.stretchHip:0
    const lengthen=form.rear ? .095*p.stretchHip-.032*p.activation:0
    const retract=1-1/((1+widen)*(1+lengthen))
    prev.set(x)
    for(let a=0;a<x.length;a+=3){
      let dx=0,dy=0,dz=0,band=0,blend=0,outerWeight=0
      if(form.rear){
        const height=clamp((rest[a+1]-form.y)/form.h,-1,1)
        // Load shortens and thickens the upper, lateral region most.
        // Inferior fibres track the thigh more closely through swing.
        const outer=(form.side*rest[a]-form.c)/form.r
        band=height
        const depth=clamp((-rest[a+2]-6)/form.d,0,1)
        outerWeight=clamp((depth-.5+p.fat*.006)*1.6,0,1)
        blend=(p.layerMotion??100)*.0016*(.64+.72*outerWeight)
        const contraction=p.activation*(1+.42*height+.28*outer)
        dx=widen*(rest[a]-form.side*form.c*.46)+form.side*.19*contraction
        dy=(rest[a+1]-form.y)*lengthen-(.43-.38*height)*p.flex-.46*p.stretchHip+.47*contraction
        dz=(-rest[a+2]-6)*retract-.46*contraction
        // Approximate the posterior thigh as a capsule. Only correct
        // additional compression beyond the overlap in the neutral pose.
        if(height<-.2&&p.flex<0){
          const below=-39-rest[a+1],back=-rest[a+2]
          const along=below*Math.sqrt(1-p.flex*p.flex)-p.flex*back
          const radius2=(rest[a]-form.side*form.c)**2+below*below+back*back
          const neutral=Math.min(10.5,Math.sqrt(radius2-Math.max(0,below)**2))
          const gap=Math.sqrt(Math.max(0,radius2-Math.max(0,along)**2))
          const push=Math.max(0,neutral-gap)*(-height-.2)*.55
          dy+=.38*push;dz-=push
        }
      }
      for(let q=0;q<3;q++){
        const i=a+q
        x[i]-=offset[i]
        vel[i]-=offsetSpeed[i]
        const shear=blend?blend*(this.layers.sample(band,outerWeight,q)-slide[q]):0
        const next=mobility[a]*(slide[q]+shear+(q===0?dx:q===1?dy:dz))
        offsetSpeed[i]=(next-offset[i])/dt
        offset[i]=next
      }
    }
    let sx=0,sy=0,sz=0,total=0
    const driveSum=[0,0,0]
    for(let a=0;a<x.length;a+=3){
      if(!weight[a])continue
      const depth=clamp((form.rear?-rest[a+2]-6:rest[a+2]-7.65+.25*(rest[a]*form.side-form.c))/form.d,0,1)
      const ligament=p.ligament*clamp(.61+1.08*(rest[a+1]-form.y)/form.h,.06,1.8)
      const tension=Math.max(0,(rest[a+1]-x[a+1])/form.h-.28)
      const localSupport=coverage?support*coverage[a]:support
      const spring=stiff*((form.rear?245:60)+ligament*4.8+localSupport*1200+1400*tension*tension)
      const rx=x[a],ry=x[a+1],rz=x[a+2]
      for(let q=0;q<3;q++){
        const i=a+q
        const bias=form.rear?depth*(q===1?p.activation*.68-.35*p.flex:q===2?1.3*localSupport-.4*p.activation:0):(q===2?-p.compression*.021:q===1?1.05:0)*Math.min(1,localSupport)*depth
        const delta=x[i]-rest[i]
        let drive=acc[q]
        if(rotation){
          // In local coordinates subtract R^T (R'' x + 2 R' v).
          const {rate,accel}=rotation
          drive-=accel[q]*rx+accel[q+3]*ry+accel[q+6]*rz+
            2*(rate[q]*vel[a]+rate[q+3]*vel[a+1]+rate[q+6]*vel[a+2])
        }
        const f=clamp(drive-.83*collective[q],-5500,5500)-spring*(delta-bias)
        if(skin[a])driveSum[q]+=f
        x[i]+=vel[i]*decay*dt+f*dt2
      }
    }
    for(let i=3;i<edges.length;i+=5)edges[i]=0
    for(let i=5;i<cells.length;i+=6)cells[i]=0
    const resolution=(6/p.grid)**2
    const compliance=.00057*resolution*(p.stretch/50+.18)/(stiff*dt2*(.4+p.rigidity*.012))
    const volCompliance=.00017*(.05+p.compress/50)*(1.01-p.volume/100)/(stiff*dt2)
    for(let iter=0;iter<p.iterations;iter++){
      for(let i=0;i<edges.length;i+=5){
        const a=edges[i],b=edges[i+1],len=edges[i+2],w=weight[a],v=weight[b]
        if(w+v===0)continue
        const dx=x[a]-x[b],dy=x[a+1]-x[b+1],dz=x[a+2]-x[b+2]
        const l=Math.sqrt(dx*dx+dy*dy+dz*dz)||.0001
        // Fabric spans skin nodes. It resists extension more than buckling.
        const fabric=support*(l>len?5:1.2)*(coverage?(coverage[a]+coverage[b])*.5:1)
        const gland=clamp((p.gland*.01-this.core[i]) * 4,0,1)
        const alpha=compliance/(.85+.65*gland+edges[i+4]*(p.skin*.021+fabric))
        const dl=(len-l-alpha*edges[i+3])/(w+v+alpha)
        edges[i+3]+=dl
        const u=dl*w/l,t=dl*v/l
        x[a]+=dx*u;x[a+1]+=dy*u;x[a+2]+=dz*u
        x[b]-=dx*t;x[b+1]-=dy*t;x[b+2]-=dz*t
      }
      this.solveVolume(volCompliance)
      for(const contact of contacts)this.contact(contact,p,dt)
      for(let i=0;i<x.length;i+=3){
        if(!weight[i])continue
        const dx=x[i]-rest[i],dy=x[i+1]-rest[i+1],dz=x[i+2]-rest[i+2]
        const limit=2+form.h*(.24+.005*p.stretch)
        const len2=dx*dx+dy*dy+dz*dz
        if(len2>limit*limit){
          const s=limit/Math.sqrt(len2)
          x[i]=rest[i]+dx*s;x[i+1]=rest[i+1]+dy*s;x[i+2]=rest[i+2]+dz*s
        }
        x[i]=form.side*Math.max(.08,form.side*(x[i]+offset[i]))-offset[i]
        if(form.rear){
          x[i+2]=Math.min(x[i+2],-5.6-offset[i+2])
          if(p.seat&&x[i+2]<-6)x[i+1]=Math.max(x[i+1],p.seat-offset[i+1])
        }else x[i+2]=Math.max(x[i+2],7.5-.25*((x[i]+offset[i])*form.side-form.c)-offset[i+2])
      }
    }
    for(let a=0;a<x.length;a+=3){
      if(!weight[a])continue
      for(let q=a;q<a+3;q++){
        x[q]+=offset[q]
        vel[q]=clamp((x[q]-prev[q])/dt,-250,250)
      }
      if(skin[a]){
        sx+=x[a]-rest[a];sy+=x[a+1]-rest[a+1];sz+=x[a+2]-rest[a+2];total++
      }
    }
    this.mean=[sx/total,sy/total,sz/total]
    this.force=driveSum.map(v=>mass*v/(100*total))
  }

  solveVolume(alpha0){
    const {cells:t,x,weight:w}=this
    for(let q=0;q<t.length;q+=6){
      const a=t[q],b=t[q+1],c=t[q+2],d=t[q+3]
      const u=x[b]-x[a],v=x[b+1]-x[a+1],s=x[b+2]-x[a+2]
      const i=x[c]-x[a],j=x[c+1]-x[a+1],k=x[c+2]-x[a+2]
      const l=x[d]-x[a],m=x[d+1]-x[a+1],n=x[d+2]-x[a+2]
      const bx=j*n-k*m,by=k*l-i*n,bz=i*m-j*l
      const cx=m*s-n*v,cy=n*u-l*s,cz=l*v-m*u
      const dx=v*k-s*j,dy=s*i-u*k,dz=u*j-v*i
      const ax=-bx-cx-dx,ay=-by-cy-dy,az=-bz-cz-dz
      const sum=w[a]*(ax*ax+ay*ay+az*az)+w[b]*(bx*bx+by*by+bz*bz)+w[c]*(cx*cx+cy*cy+cz*cz)+w[d]*(dx*dx+dy*dy+dz*dz)
      const alpha=alpha0*this.volumeScale[q/6]
      const dl=(t[q+4]-(u*bx+v*by+s*bz)-alpha*t[q+5])/(sum+alpha+.000001)
      t[q+5]+=dl
      const A=w[a]*dl,B=w[b]*dl,C=w[c]*dl,D=w[d]*dl
      x[a]+=ax*A;x[a+1]+=ay*A;x[a+2]+=az*A
      x[b]+=bx*B;x[b+1]+=by*B;x[b+2]+=bz*B
      x[c]+=cx*C;x[c+1]+=cy*C;x[c+2]+=cz*C
      x[d]+=dx*D;x[d+1]+=dy*D;x[d+2]+=dz*D
    }
  }

  contact(contact,p,dt){
    const {side,anchor,target,ball,radius,hold=1}=contact
    const {x,rest,skin,weight}=this
    if(side&&side!==this.form.side)return
    const R=radius||p.radius
    for(let i=0;i<x.length;i+=3){
      if(!skin[i]||!weight[i])continue
      if(contact.finger!==undefined){
        const depth=padOverlap(x[i]+this.offset[i],x[i+1]+this.offset[i+1],x[i+2]+this.offset[i+2],contact,2.25)
        if(depth>0){
          const amount=depth*contact.pressure*.52
          for(let j=0;j<3;j++)x[i+j]-=contact.normal[j]*amount
        }
        continue
      }
      const pos=ball?x:rest, center=ball||anchor
      const u=pos[i]-center[0]+(ball?this.offset[i]:0)
      const v=pos[i+1]-center[1]+(ball?this.offset[i+1]:0)
      const w=pos[i+2]-center[2]+(ball?this.offset[i+2]:0)
      const d2=u*u+v*v+w*w
      if(d2>=R*R*(ball?1:4))continue
      if(ball){
        const d=Math.sqrt(d2)||.001
        const s=(R-d)/d*(p.pressure*.0092)
        x[i]+=s*u;x[i+1]+=s*v;x[i+2]+=s*w
        for(let j=i;j<i+3;j++)x[j]+=(this.prev[j]-x[j]-this.offset[j])*p.friction*.001
      }else{
        const falloff=Math.max(0,1-d2/(R*R))**2+.14*(1-d2/(4*R*R))**3
        const t=falloff*(.15+p.friction*.0085)*p.grip*.0044*dt*120*hold
        for(let j=0;j<3;j++)x[i+j]+=(target[j]+rest[i+j]-anchor[j]-x[i+j]-this.offset[i+j])*t
      }
    }
  }
  measureStress(){
    this.stress.fill(0)
    const {edges:e,x,stress}=this
    for(let i=0;i<e.length;i+=5){
      const a=e[i],b=e[i+1]
      const strain=Math.abs(Math.hypot(x[a]-x[b],x[a+1]-x[b+1],x[a+2]-x[b+2])/e[i+2]-1)
      stress[a]=Math.max(stress[a],strain);stress[b]=Math.max(stress[b],strain)
    }
  }
}
