import {Tissue,clamp,profileOffset,sectionHeight,widthAt,projectionAt} from './physics.js'
import {base,section,extract,bind} from './sculpt.js'
import {outfit} from './wardrobe.js'

export function lowerOutfit(p){
  const top=p.region==='both'&&outfit(p)
  return top?.skirt?'dress':top?.id===8?'suit':p.bottom
}

export function hipForm(p,side){
  const scale=p.buttSize/100*(1+side*p.buttAsym/100)
  const c=p.buttSpacing/2*(p.pelvis/100)**.56
  return {side,rear:true,c,y:-36+p.buttHeight,
    r:Math.min(c+1.9,9.5*scale**.39*p.buttWidth/100),
    d:Math.min(17.8,11.9*scale**.64*p.buttDepth/100),
    h:Math.min(14,10.6*scale**.35*p.buttRound/100),
    sag:p.buttSag/100,fullness:p.buttLower/100,upper:p.buttUpper/100}
}

export function hipBodies(p){
  return [-1,1].map(side=>new Tissue(p,side,hipForm(p,side)))
}

export function hipParameters(p,angle=0,seat=0){
  const flex=Math.sin(angle),activation=(p.tone/100)*clamp(.48-.62*flex+.35*Math.abs(angle),0,1)
  const support={none:0,skirt:.05,dress:.09,harness:.16,thong:.15,briefs:.65,suit:.8}
  return {...p,mass:p.buttMass*(7.5**3*1.18)/(9.5*10.6*11.9),density:p.buttDensity,elastic:p.buttElastic+20*activation,
    gland:p.muscle,ligament:40+p.tone*.65,skin:p.buttSkin,drag:p.drag+p.buttDamping,
    viscosity:p.buttViscosity,rigidity:p.buttRigidity,stretch:p.buttStretch,compress:p.buttCompress,
    volume:p.buttVolume,hipSupport:(support[lowerOutfit(p)]??1)*p.bottomSupport/100,activation,flex,seat}
}

// Resolve opposing medial surface nodes, sharing the normal impulse.
export function contactHips([a,b]){
  for(let i=0;i<a.x.length;i+=3){
    if(!a.skin[i]||!a.weight[i]||b.x[i]-a.x[i]>.65)continue
    const dy=b.x[i+1]-a.x[i+1],dz=b.x[i+2]-a.x[i+2]
    const push=(.65-b.x[i]+a.x[i])*.5*clamp(1-(dy*dy+dz*dz)/9,0,1)
    a.x[i]-=push;b.x[i]+=push
    const impulse=Math.max(0,a.vel[i]-b.vel[i])*.5
    a.vel[i]-=impulse;b.vel[i]+=impulse
  }
}

export function advanceLegs(legs,p,phase,dt){
  const stride=Math.sin(phase/2),dip=(1-Math.cos(phase))/2
  for(let i=0;i<2;i++){
    const step=i?stride:-stride
    const angle=({walk:.31*step,run:.23+.65*step,stairs:.39+.58*step,
      lunge:dip*(.34+.72*step),squat:1.03*dip,jump:.28*dip,dance:.18+.29*step,
      bend:-.5*Math.sin(phase),sit:1.47}[p.mode]||0)
    const target=clamp(angle*(p.mode==='sit'?1:p.amplitude/100),-.85,1.52)
    legs[i]+=(target-legs[i])*(1-Math.exp(-dt*(p.mode==='sit'?6:23)))
  }
}

const blend=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k)
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
export function hipSurface(p,bodies){
  const nx=81,ny=111,nz=73,S=nx*ny,H=.68
  const X=i=>(i-40)*H,Y=j=>-85+j*H,Z=k=>(k-44)*H
  const field=new Float32Array(S*nz)
  for(let j=0;j<ny;j++){
    const y=Y(j),r=section(y),scale=1+(p.pelvis/100-1)*smooth((-y-17)/16)
    const taper=smooth((-y-46)/39),thick=Math.sqrt(p.thigh/100)
    const axis=9.35*scale-.6*taper,rx=Math.min(axis+.1,(9.25-3.4*taper)*thick)
    const rz=(10.35-4.1*taper)*thick
    for(let k=0;k<nz;k++){
      const z=Z(k),depth=-z-6
      for(let i=0;i<nx;i++){
        const x=Math.abs(X(i))
        let dist=y>-26?base(x/scale,y,z,r):(Math.sqrt((x/(scale*r[0]))**2+((z-r[2])/r[1])**2+(Math.min(y+32,0)/12)**2)-1)*r[1]
        if(y<-27){
          const leg=(Math.sqrt(((x-axis)/rx)**2+((z-.9-1.8*taper)/rz)**2+(Math.max(0,y+43)/12)**2)-1)*rx
          dist=blend(dist,leg,4.3)
        }
        if(depth>-5&&y>-60){
          const f=bodies[i<40?0:1].form,v=y-f.y-profileOffset(f,depth)
          const g=v/sectionHeight(f,depth,v>0),t=clamp(g,-1,1)
          const glute=(Math.sqrt(((x-f.c)/(f.r*widthAt(t)))**2+g*g+(depth/(f.d*projectionAt(t)))**2)-1)*f.r
          dist=blend(dist,glute,1.25+4.6*smooth(g+.57))
          dist+=p.crease*.018*Math.exp(-((x/1.15)**2)-((y+38)/8)**2)*smooth(depth/6)
        }
        field[k*S+j*nx+i]=-blend(-dist,Math.min(y+83,-14-y),.64)
      }
    }
  }
  const surface=extract(field,[nx,ny,nz,X,Y,Z,[0,1,nx,nx+1,S,S+1,S+nx,S+nx+1],[1,nx,S]])
  return {...surface,bindings:bodies.map(b=>bind(surface.positions,b))}
}

export function bendLegs(pos,rest,legs,seat,inverse){
  const sin=legs.map(Math.sin),cos=legs.map(Math.cos)
  for(let i=0;i<pos.length;i+=3){
    // Keep the waist ring in the torso frame while the pelvis rotates.
    if(inverse&&rest[i+1]>-31){
      const w=smooth((rest[i+1]+31)/14),x=pos[i],y=pos[i+1],z=pos[i+2]
      for(let j=0;j<3;j++)pos[i+j]+=w*(inverse[j]*x+inverse[j+4]*y+inverse[j+8]*z+inverse[j+12]-pos[i+j])
    }
    if(rest[i+1]>-29)continue
    const k=+(rest[i]>0),y=pos[i+1]+39,z=pos[i+2]
    const w=smooth((-rest[i+1]-30)/19)*smooth((rest[i+2]+16)/12+(-rest[i+1]-49)*.12)
    pos[i+1]+=w*((cos[k]-1)*y+sin[k]*z)
    pos[i+2]+=w*((cos[k]-1)*z-sin[k]*y)
    if(seat&&pos[i+2]<23&&pos[i+1]<seat){
      const spread=(seat-pos[i+1])*.14
      pos[i]+=Math.sign(pos[i])*spread
      pos[i+2]-=spread
      pos[i+1]=seat
    }
  }
}
