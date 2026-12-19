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

export function hipParameters(p,angle=0,seat=0,drive,index=0){
  const flex=Math.sin(angle),load=drive?.load[index]??0
  const activation=p.tone*.004+load*(.35+.005*p.muscle)
  const stretchHip=1-Math.cos(Math.max(angle,0))
  const support={none:0,skirt:.05,dress:.09,harness:.16,thong:.15,briefs:.65,suit:.8}
  return {...p,mass:p.buttMass*(7.5**3*1.18)/(9.5*10.6*11.9),density:p.buttDensity,elastic:p.buttElastic+32*activation,
    gland:p.muscle,ligament:45+p.tone*.65+42*load,skin:p.buttSkin,drag:p.drag+p.buttDamping,
    viscosity:p.buttViscosity,rigidity:p.buttRigidity,stretch:p.buttStretch,compress:p.buttCompress,
    volume:p.buttVolume,hipSupport:(support[lowerOutfit(p)]??1)*p.bottomSupport/100,activation,flex,seat,stretchHip,load}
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

// One cycle is two footfalls. Time is measured from ipsilateral contact.
// The shape-preserving segments separate the long stance from swing recovery.
const rad=Math.PI/180
// Angles in degrees. Running targets use Fig. 5 in A Little Bit Faster.
// Intermediate keys and timing are procedural. See MOTION.md for scope.
const walk=[[0,28],[.10,24],[.30,8],[.52,-10.5],[.63,-4],[.79,23],[.91,30],[1,28]]
const run=[[0,39],[.045,40.1],[.21,16],[.36,-8.0],[.47,-1],[.65,32],[.82,49],[1,39]]
function sampleAngle(keys,t){
  let j=1
  while(keys[j][0]<t)j++
  const [a,x]=keys[j-1],[b,y]=keys[j]
  const u=(t-a)/(b-a)
  function slope(i){
    const [t0,v0]=keys[i], [ta,va]=keys[i?i-1:keys.length-2], [tb,vb]=keys[i===keys.length-1?1:i+1]
    const l=(v0-va)/(t0-ta+(i===0?1:0)),r=(vb-v0)/(tb-t0+(i===keys.length-1?1:0))
    return l*r>0?2*l*r/(l+r):0
  }
  return x+(y-x)*u*u*(3-2*u)+(b-a)*u*(1-u)*((1-u)*slope(j-1)-u*slope(j))
}
export function newHipDrive(){
  return {pitch:0,yaw:0,roll:0,counter:0,sacrum:0,spread:0,load:[0,0]}
}
export function advanceLegs(legs,p,phase,dt,drive=newHipDrive()){
  const stride=Math.sin(phase/2),dip=(1-Math.cos(phase))/2
  const gait=p.mode==='walk'||p.mode==='run',running=p.mode==='run',squat=p.mode==='squat'
  const amp=p.amplitude/100,rate=p.freq*p.speed
  const contact=running ? .34 : .36
  const cycle=phase/(4*Math.PI)-contact
  const follow=1-Math.exp(-dt*32)
  const sway=amp*p.sway/5
  let pitch=0,yaw=0,roll=0
  if(gait){
    pitch=amp*(running?-.075:.046)
    yaw=-sway*(running ? .056 : .036)*Math.cos(2*Math.PI*(cycle+.04))
    roll=sway*(running ? .065 : .039)*Math.sin(2*Math.PI*(cycle+.015))
  }
  if(squat){
    // The trunk keeps leaning as the pelvis rolls back near the bottom.
    pitch=-Math.min(amp,1.15)*(.235*dip+.515*dip**6)
  }
  // Keep the pelvis continuous across motion changes, including replay.
  const otherGait=p.mode==='stairs'||p.mode==='lunge'
  const blend=1-Math.exp(-dt*13)
  drive.counter+=((gait?1:otherGait?1.36:0)-drive.counter)*blend
  drive.sacrum+=((gait?(running?2.5:5.65):0)-drive.sacrum)*blend
  drive.spread+=((squat ? .23*Math.min(amp*dip,1) : 0)-drive.spread)*follow
  drive.yaw+=(yaw-drive.yaw)*follow
  drive.pitch+=(pitch-drive.pitch)*follow
  drive.roll+=(roll-drive.roll)*follow
  for(let i=0;i<2;i++){
    const step=i?stride:-stride
    const t=(cycle+(i?1:1.5))%1
    let angle=0,load=0
    if(gait){
      const predicted=(t+rate*.5*Math.max(0,1/38-dt/2))%1
      angle=rad*sampleAngle(running?run:walk,predicted)
      const distance=Math.sin(Math.PI*(t-.008))
      load=(running ? .94 : .35)*Math.exp(-distance*distance/(running ? .088 : .137))
    }else if(squat){
      // Near full depth the pelvis rolls under the trunk. Hip flexion
      // peaks slightly earlier than knee elevation in the world frame.
      angle=rad*(119*dip-22*dip**14)
      load=.6*dip+.33*Math.max(0,-Math.sin(phase))*Math.sqrt(dip)
    }else{
      angle=({stairs:.39+.58*step,lunge:dip*(.34+.72*step),jump:.28*dip,dance:.18+.29*step,
        bend:-.5*Math.sin(phase),sit:1.47}[p.mode]||0)
    }
    const target=clamp(angle*(p.mode==='sit'?1:amp),-.85,squat?1.9:1.52)
    legs[i]+=(target-legs[i])*(1-Math.exp(-dt*(gait?38:p.mode==='sit'?6:23)))
    const stimulus=clamp(load*amp,0,1)
    const gain=1-Math.exp(-dt*(stimulus>drive.load[i]?32:16))
    drive.load[i]+=(stimulus-drive.load[i])*gain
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

export function bendLegs(pos,rest,legs,seat,inverse,spread=0){
  const turn=Math.sin(spread),reach=Math.cos(spread)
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
    if(spread){
      // Knee tracks outward as the thigh flexes. Preserve the continuous
      // surface across the midline and the posterior attachment.
      const q=w*smooth(Math.abs(rest[i])/4),side=k?1:-1
      const u=pos[i]-side*9.35,v=pos[i+2]
      pos[i]+=q*((reach-1)*u+side*turn*v)
      pos[i+2]+=q*((reach-1)*v-side*turn*u)
    }
    if(seat&&pos[i+2]<23&&pos[i+1]<seat){
      const spread=(seat-pos[i+1])*.14
      pos[i]+=Math.sign(pos[i])*spread
      pos[i+2]-=spread
      pos[i+1]=seat
    }
  }
}

export function positionRig(root,pelvis,a,turn,prefs,drive){
 root.position.fromArray(a)
 const k=prefs.region!=='breasts'?rad:0
 root.rotation.set(a[3],a[4],a[5],'YXZ')
 root.quaternion.premultiply(turn)
 if(k){
   // Rotate around the pelvis so the hip joints stay centered in the rear view.
   // During a stride the two girdles counter-rotate. Manual adjustments
   // operate on the pelvis alone, independently of model and camera turns.
   const yaw=drive.yaw-drive.counter*a[4],roll=drive.roll-drive.counter*a[5]
   pelvis.rotation.set(prefs.tilt*k+drive.pitch,prefs.hipTurn*k+yaw,prefs.hipRoll*k+roll,'YXZ')
   const r=pelvis.matrix.makeRotationFromQuaternion(pelvis.quaternion).elements
   // Rotate the girdle around the sacrum, behind the segment origin.
   // This keeps the lower back from swinging in a wide arc under the waist.
   const {sacrum}=drive
   pelvis.position.set(34*r[4]+sacrum*r[8],34*(r[5]-1),34*r[6]+sacrum*(r[10]-1))
   const m=root.matrix.makeRotationFromQuaternion(root.quaternion).elements
   root.position.x+=36*m[4];root.position.y+=36*(m[5]-1);root.position.z+=36*m[6]
 }
 root.updateMatrixWorld()
}
