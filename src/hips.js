import {combined} from './settings.js'
import {Tissue,clamp,lateralOffset,profileOffset,sectionHeight,widthAt,projectionAt} from './physics.js'
import {base,section,extract,bind} from './sculpt.js'
import {heelTransfer,jumpCycle,sampleAngle,reverseLunge} from './motion.js'
import {outfit} from './wardrobe.js'

export function lowerOutfit(p){
  const top=combined(p.region)&&outfit(p)
  return top?.skirt?'dress':top?.id===8?'suit':p.bottom
}

export function hipForm(p,side){
  const scale=p.buttSize/100*(1+side*p.buttAsym/100)
  const c=p.buttSpacing/2*(p.pelvis/100)**.56
  return {side,rear:true,c,y:-36+p.buttHeight,
    r:Math.min(c+1.9,9.5*scale**.39*p.buttWidth/100),
    d:Math.min(17.8,10.2*scale**.64*p.buttDepth/100),
    h:Math.min(14,10.6*scale**.35*p.buttRound/100),
    sag:p.buttSag/100,fullness:p.buttLower/100,upper:p.buttUpper/100}
}

export function hipBodies(p){
  return [-1,1].map(side=>new Tissue(p,side,hipForm(p,side)))
}

export function hipParameters(p,angle=0,seat=0,drive,index=0){
  const flex=Math.sin(angle),load=drive?.load[index]??0
  const muscle=p.region==='full'?clamp(p.muscle+.55*(p.leanMass-36)-.5*(p.bodyFat-26),0,100):p.muscle
  const activation=p.tone*.004+load*(.35+.005*muscle)
  const stretchHip=1-Math.cos(Math.max(angle,0))
  const support={none:0,skirt:.05,dress:.09,harness:.16,thong:.15,briefs:.65,suit:.8}
  return {...p,mass:p.buttMass*(7.5**3*1.18)/(9.5*10.6*11.9),density:p.buttDensity,elastic:p.buttElastic+32*activation,
    gland:muscle,fat:100-muscle,ligament:45+p.tone*.65+42*load,skin:p.buttSkin,drag:p.drag+p.buttDamping,
    viscosity:p.buttViscosity,rigidity:p.buttRigidity,stretch:p.buttStretch,compress:p.buttCompress,
    volume:p.buttVolume,hipSupport:(support[lowerOutfit(p)]??1)*p.bottomSupport/100,activation,flex,seat,stretchHip,load}
}

// Resolve opposing medial surface nodes, sharing the normal impulse.
export function contactHips([a,b]){
  for(let i=0;i<a.x.length;i+=3){
    if(!a.skin[i]||!a.weight[i]||b.x[i]-a.x[i]>.65)continue
    const dy=b.x[i+1]-a.x[i+1],dz=b.x[i+2]-a.x[i+2]
    const push=(.65-b.x[i]+a.x[i])*.5*clamp(1-(dy*dy+dz*dz)/9,0,1)
    if(!push)continue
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
// Shorter terminal stance and less extension in the stylized heel walk.
const heels=[[0,24],[.12,20],[.3,8],[.49,-5],[.61,0],[.8,22],[.91,26],[1,24]]
const stairs=[[0,61],[.16,44],[.38,13],[.56,6],[.7,32],[.85,68],[1,61]]
const walk=[[0,28],[.10,24],[.30,8],[.52,-10.5],[.63,-4],[.79,23],[.91,30],[1,28]]
const run=[[0,39],[.045,40.1],[.21,16],[.36,-8.0],[.47,-1],[.65,32],[.82,49],[1,39]]
export function newHipDrive(){
  return {footStart:null,footBlend:1,pitch:0,yaw:0,roll:0,counter:0,sacrum:0,spread:0,bank:0,narrow:0,seatZ:0,load:[0,0]}
}
export function advanceLegs(legs,p,phase,dt,drive=newHipDrive(),transition){
  const stride=Math.sin(phase/2),dip=(1-Math.cos(phase))/2
  const high=p.mode==='heels',climb=p.mode==='stairs'
  const heelMix=high?Math.min(1,p.heelHeight/8):0
  const gait=high||p.mode==='walk'||p.mode==='run',running=p.mode==='run',squat=p.mode==='squat'
  const amp=p.amplitude/100,rate=p.freq*p.speed
  const contact=running ? .34 : .36
  const cycle=phase/(4*Math.PI)-contact
  const follow=1-Math.exp(-dt*32)
  const sway=amp*p.sway/5
  let pitch=0,yaw=0,roll=0
  if(gait&&heelMix<1){
    pitch=amp*(running?-.075:.046)
    yaw=-sway*(running ? .056 : .045)*Math.cos(2*Math.PI*(cycle+(running ? .04 : .084)))
    // The unsupported side drops during loading. Recover towards
    // double support, with a shorter weight transfer than single stance.
    const loadPhase=2*Math.PI*(cycle+.15)
    roll=sway*(running ? .065*Math.sin(loadPhase)
      : .086*Math.sin(loadPhase)-.018*Math.sin(3*loadPhase))
  }
  const support=heelTransfer(phase)
  let bank=0
  if(high){
    pitch+=heelMix*(amp*(.078+.009*Math.sin(phase))-pitch)
    yaw+=heelMix*(-sway*.078*Math.cos(2*Math.PI*(cycle+.045))-yaw)
    roll+=heelMix*(sway*(.085*support+.016*Math.sin(2*Math.PI*cycle+.82))-roll)
    bank=heelMix*(-roll-.05*amp*support)
  }else if(running){
    bank=-.72*roll
  }else if(climb){
    pitch=-.065*amp
    roll=.052*sway*support
    yaw=-.048*sway*Math.cos(2*Math.PI*cycle)
    bank=-roll-.045*amp*support
  }else if(p.mode==='bend'){
    pitch=-.31*amp*dip
  }else if(p.mode==='hips'||p.mode==='circle'||p.mode==='dance'){
    const dance=p.mode==='dance',shift=dance?stride:Math.sin(phase)
    roll=.105*sway*shift
    yaw=-sway*(dance ? .14*stride : .068*Math.cos(phase))
    pitch=amp*(p.mode==='circle' ? .17*Math.cos(phase) : dance ? .065*Math.sin(phase) : 0)
    bank=-roll-.095*amp*shift
  }
  if(squat){
    // The trunk keeps leaning as the pelvis rolls back near the bottom.
    pitch=-Math.min(amp,1.15)*(.215*dip+.13*dip**6)
  }
  // Keep the pelvis continuous across motion changes, including replay.
  const independent=gait||climb||['hips','circle','dance'].includes(p.mode)
  const blend=1-Math.exp(-dt*13)
  drive.counter+=((independent?1:p.mode==='lunge'?1.36:0)-drive.counter)*blend
  drive.sacrum+=((gait?(running?2.5:5.65):0)-drive.sacrum)*blend
  drive.spread+=((squat ? .23*Math.min(amp*dip,1) : 0)-drive.spread)*follow
  drive.bank+=(clamp(bank,-.32,.32)-drive.bank)*follow
  drive.narrow+=(.046*heelMix*Math.min(1,amp)-drive.narrow)*follow
  drive.yaw+=(yaw-drive.yaw)*follow
  drive.pitch+=(pitch-drive.pitch)*follow
  drive.roll+=(roll-drive.roll)*follow
  const tBlend=transition?.progress??1
  const ease=tBlend*tBlend*(3-2*tBlend)
  drive.footBlend=ease
  if(ease===1)drive.footStart=null
  const compression=p.mode==='jump'?jumpCycle(phase,p).compression:0
  for(let i=0;i<2;i++){
    const step=i?stride:-stride
    const t=(cycle+(i?1:1.5))%1
    let angle=0,load=0
    if(gait||climb){
      const predicted=(t+rate*.5*Math.max(0,1/38-dt/2))%1
      angle=rad*sampleAngle(climb?stairs:running?run:walk,predicted)
      if(high)angle+=heelMix*(rad*sampleAngle(heels,predicted)-angle)
      const distance=Math.sin(Math.PI*(t-(climb ? .095 : .008)))
      load=(running ? .94 : climb ? .74 : .35+.11*heelMix)*Math.exp(-distance*distance/(running ? .088 : .137))
    }else if(squat){
      // Near full depth the pelvis rolls under the trunk. Hip flexion
      // peaks slightly earlier than knee elevation in the world frame.
      angle=rad*(119*dip-22*dip**14)
      load=.6*dip+.33*Math.max(0,-Math.sin(phase))*Math.sqrt(dip)
    }else if(p.mode==='jump'){
      angle=.055+.78*compression
      load=.78*compression
    }else if(p.mode==='lunge'){
      angle=reverseLunge(phase).depth*(.64+.95*step)
      load=dip*(.43+.33*step)
    }else if(p.mode==='bend'){
      angle=.97*dip
      load=.35*dip+.23*Math.max(0,-Math.sin(phase))*dip
    }else if(p.mode==='dance'){
      angle=.2+.16*step-.11*Math.sin(phase)
      load=.2*(1+step)
    }else if(p.mode==='circle'||p.mode==='hips'){
      angle=.07+.06*(i?1:-1)*Math.sin(phase)+(p.mode==='circle' ? .17*Math.cos(phase) : 0)
      load=.16*(1+(i?1:-1)*Math.sin(phase))
    }else if(p.mode==='sit'){
      angle=1.47
      load=.46*Math.sin(Math.PI*ease)
    }
    const goal=clamp(angle*(p.mode==='sit'?1:amp),-.85,squat?1.9:1.52)
    const target=ease<1?transition.legs[i]*(1-ease)+goal*ease:goal
    legs[i]+=(target-legs[i])*(1-Math.exp(-dt*(gait||climb?38:23)))
    const stimulus=clamp(load*amp,0,1)
    const gain=1-Math.exp(-dt*(stimulus>drive.load[i]?32:16))
    drive.load[i]+=(stimulus-drive.load[i])*gain
  }
}

const blend=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k)
const bell=t=>Math.exp(-t*t)
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
export function hipSurface(p,bodies){
  const nx=81,ny=177,nz=73,S=nx*ny,H=.68
  const X=i=>(i-40)*H,Y=j=>-85+(j-66)*H,Z=k=>(k-44)*H
  const field=new Float32Array(S*nz)
  for(let j=0;j<ny;j++){
    const y=Y(j),r=section(y),scale=1+(p.pelvis/100-1)*smooth((-y-17)/16)
    const taper=smooth((-y-46)/39),thick=Math.sqrt(p.thigh/100)
    const axis=9.35*scale-.6*taper
    // Blend the distal thigh into the patella, calf belly and ankle.
    const knee=smooth((-y-68)/14),calf=bell((y+96)/11),ankle=bell((y+122)/2.4)
    const rx=Math.min(axis+.1,((9.25-3.4*taper)*(1-knee)+knee*(4.38+1.16*calf-1.42*smooth((-y-99)/19)+.38*ankle))*thick)
    const rz=((10.35-4.1*taper+.86*bell((y+48)/9))*(1-knee)+knee*(4.84+1.58*calf-1.48*smooth((-y-99)/18)))*thick
    const centerZ=(.9+1.8*taper)*(1-knee)+knee*(.76*bell((y+82)/4)-1.24*calf)
    for(let k=0;k<nz;k++){
      const z=Z(k),depth=-z-6
      for(let i=0;i<nx;i++){
        const x=Math.abs(X(i))
        let dist=y>-26?base(x/scale,y,z,r):(Math.sqrt((x/(scale*r[0]))**2+((z-r[2])/r[1])**2+(Math.min(y+32,0)/12)**2)-1)*r[1]
        if(y<-27){
          const leg=(Math.sqrt(((x-axis)/rx)**2+((z-centerZ)/rz)**2+(Math.max(0,y+43)/12)**2)-1)*rx
          dist=blend(dist,leg,4.3)
          // The lateral thigh meets the pelvis at the greater trochanter.
          dist-=.73*bell((y+41)/7)*smooth((x-axis)/rx)
        }
        if(depth>-5&&y>-60){
          const f=bodies[i<40?0:1].form,v=y-f.y-profileOffset(f,depth)
          const g=v/sectionHeight(f,depth,v>0),t=clamp(g,-1,1)
          const u=(x-f.c-lateralOffset(f,depth,t))/(f.r*widthAt(t,f))
          const glute=(Math.sqrt(u*u+g*g+(depth/(f.d*projectionAt(t)))**2)-1)*f.r
            +1.45*smooth(u/.92)*bell((g-.24)/.62)
          // Blend into the outer thigh, retaining a short medial fold.
          const outer=smooth((x/f.c-.72)/.96)
          const join=2.1+3.7*smooth(g+.65)+1.8*outer-1.6*smooth(g-.04)
          const attachment=smooth((depth+5)/8)*smooth((1.35-g)/.85)
          dist+=(blend(dist,glute,join)-dist)*attachment
          const posterior=smooth(depth/5),upper=smooth((v+2)/10)
          const fold=v+sectionHeight(f,depth,false)-.5-.059*(x-.69*f.c)**2
          const cleft=bell(x/1.05)*bell((v+3)/7)
          const crease=bell(fold/1.18)*bell((x/f.c-.68)/.58)
          // Sacral plane and paired shallow depressions at the lower back.
          dist-=.68*smooth((depth+4)/7)*bell((y+21)/4)*smooth((-y-15)/5)
          dist+=posterior*(p.crease*.01*(1.6*cleft+.76*crease)
            +upper*(.39*bell((x-4.5*scale)/1.6)*bell((v-10)/2)
            -1.35*bell(x/5)*bell((v-7)/5)))
        }
        field[k*S+j*nx+i]=-blend(-dist,Math.min(y+126,-14-y),.64)
      }
    }
  }
  const surface=extract(field,[nx,ny,nz,X,Y,Z,[0,1,nx,nx+1,S,S+1,S+nx,S+nx+1],[1,nx,S]])
  return {...surface,bindings:bodies.map(b=>bind(surface.positions,b))}
}

export function bendLegs(pos,rest,legs,seat,inverse,spread=0,bank=0,narrow=0,seatZ=0,rig=null){
  const turn=Math.sin(spread),reach=Math.cos(spread)
  const sinBank=Math.sin(bank),cosBank=Math.cos(bank)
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
    if(rig){
      const {hip,knee,thigh:a,calf:b}=rig.legs[k]
      const x=pos[i]-hip.x
      // Blend the thigh into the pelvis, then interpolate the two rotations
      // around their common knee. Preserve the patella through deep flexion.
      const q=smooth((-rest[i+1]-76)/12),v=y+43
      const lateral=w*smooth(Math.abs(rest[i])/6+Math.max(0,-rest[i+1]-48)*.08)
      for(let j=0;j<3;j++){
        const origin=j===0?hip.x:j===1?-39:0
        const thigh=origin+a[j]*x+a[j+4]*y+a[j+8]*z
        const calf=knee.getComponent(j)+b[j]*x+b[j+4]*v+b[j+8]*z
        const weight=j===0?lateral:w
        pos[i+j]+=weight*(thigh+q*(calf-thigh)-pos[i+j])
      }
    }else{
      // Linear skinning shortens the radius at a flexed joint. Recover
      // part of that loss under the fold, fading out over the hamstrings.
      const lift=1+.65*w*(1-w)*(1-cos[k])*smooth(-rest[i+2]/8)
      pos[i+1]=(y+w*((cos[k]-1)*y+sin[k]*z))*lift-39
      pos[i+2]=(z+w*((cos[k]-1)*z-sin[k]*y))*lift
      // Steer about each hip, tapering the inward angle towards the knee
      // to keep the upper thighs apart during the support transfer.
      if(bank||narrow){
        const side=k?1:-1,u=pos[i]-side*9.35,v=pos[i+1]+39
        const q=smooth((-rest[i+1]-40)/23)
        const inward=side*narrow*smooth((-rest[i+1]-54)/25)
        pos[i]+=q*((cosBank-1)*u-sinBank*v)+inward*v
        pos[i+1]+=q*((cosBank-1)*v+sinBank*u)-inward*u
      }
      if(spread){
        // Knee tracks outward as the thigh flexes. Preserve the continuous
        // surface across the midline and the posterior attachment.
        const q=w*smooth(Math.abs(rest[i])/4),side=k?1:-1
        const u=pos[i]-side*9.35,v=pos[i+2]
        pos[i]+=q*((reach-1)*u+side*turn*v)
        pos[i+2]+=q*((reach-1)*v-side*turn*u)
      }
    }
    if(seat&&rest[i+1]>-76&&pos[i+2]<seatZ+23&&pos[i+1]<seat){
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
