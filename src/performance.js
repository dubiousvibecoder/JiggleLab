import {proportions} from './appearance.js'
import {Vector3} from 'three'
import {clamp} from './physics.js'

const rad=Math.PI/180
export const fullOptions={
  stature:['Standing height',178,150,200,1,'cm'],
  breadth:['Body width',100,85,115,1,'%'],
  reach:['Arm length',100,88,112,1,'%'],
  breath:['Breathing',100,0,175,5,'%'],
  keyLight:['Key light',100,15,180,5,'%'],
  azimuth:['Light direction',-38,-170,170,1,'°'],
  fillLight:['Fill light',100,15,175,5,'%'],
  warmth:['Warmth',25,-100,100,5,'%'],
  contactShade:['Contact shadows',75,0,100,5,'%'],
  beltSpeed:['Belt speed',5,1,16,.5,'km/h'],
  incline:['Incline',0,-5,15,.5,'%']
}
export const motionFields=['mode','freq','speed','amplitude','sway','heelHeight','beltSpeed','incline']
export function gait(p){
  if(p.mode!=='treadmill')return p
  const running=p.beltSpeed>=7.5
  const mode=running?'run':'walk'
  const stride=running?Math.min(216,160+7*(p.beltSpeed-7.5)):Math.min(132,50+16*p.beltSpeed)
  const freq=p.beltSpeed/3.6*200/stride
  return {...p,mode,freq,speed:1,amplitude:100,beltStride:stride}
}

export const defaults={
  spine:0,twist:0,lean:0,drop:0,look:0,nod:0,
  leftX:24,leftY:-35,leftZ:7,leftPole:0,leftHand:0,leftFootX:10,leftFootY:0,leftFootZ:0,leftToe:0,
  rightX:-24,rightY:-35,rightZ:7,rightPole:0,rightHand:0,rightFootX:-10,rightFootY:0,rightFootZ:0,rightToe:0
}
export const joints={
  torso:{spine:['Bend',-25,65],twist:['Twist',-55,55],lean:['Side bend',-35,35],drop:['Lower hips',0,42],look:['Look',-75,75],nod:['Nod',-35,40]}
}
for(const side of ['left','right']){
  const fields=(keys)=>Object.fromEntries(Object.entries(keys).map(([k,v])=>[side+k,v]))
  joints[side]=fields({X:['Across',-75,75],Y:['Height',-45,74],Z:['Depth',-48,60],Pole:['Elbow turn',-105,105],Hand:['Wrist bend',-55,55]})
  joints[side+'Foot']=fields({FootX:['Across',-50,50],FootY:['Lift',0,70],FootZ:['Depth',-70,70],Toe:['Ankle pitch',-24,55]})
}
const bounds=Object.assign({},...Object.values(joints))
export function cleanPose(values){
  const pose={...defaults}
  for(const [k,[,min,max]] of Object.entries(bounds))if(Number.isFinite(values?.[k]))pose[k]=clamp(values[k],min,max)
  return pose
}
export function poseAt(keys,t){
  const i=keys.findIndex(k=>k.time>=t)
  if(i<1)return {...(keys[i<0?keys.length-1:0]?.pose||defaults)}
  const a=keys[i-1],b=keys[i],x=(t-a.time)/(b.time-a.time)
  const u=x*x*(3-2*x),pose={}
  for(const k in defaults)pose[k]=a.pose[k]+(b.pose[k]-a.pose[k])*u
  return pose
}
export function putKey(keys,time,pose){
  return [...keys.filter(k=>k.time!==time),{time,pose:cleanPose(pose)}].sort((a,b)=>a.time-b.time)
}
export function spinePose(a,q,p){
  const result=a.slice()
  if(p?.region==='full')result[3]+=p.posture*rad
  if(q){
    result[1]-=q.drop
    result[2]-=.46*q.drop
    result[3]+=q.spine*rad
    result[4]+=q.twist*rad
    result[5]+=q.lean*rad
  }
  return result
}

// Forward and inverse arm poses use the same link lengths. The elbow pole
// rotates around the shoulder-to-wrist axis, even with the hand overhead.
export function armPose(p,side,phase,time,q){
  const sign=side==='left'?1:-1,ratio=p.reach/100
  const a=28*ratio,b=24.5*ratio
  const t=phase/2-2*Math.PI*(p.mode==='run'?.34:.36)
  const walking=['walk','heels','run','stairs'].includes(p.mode)
  const effort=p.amplitude/100,beat=Math.sin(phase/2)*sign
  const swing=-sign*Math.cos(t+.55),dip=(1-Math.cos(phase))/2
  const pulse=q?0:.16*Math.sin(2*time)*p.breath/100
  const width=p.region==='full'?proportions(p).shoulder:1
  const shoulder=new Vector3(sign*17.5*width,17+pulse,-1)
  let upper=.02,flex=.22,out=.115+Math.max(0,1-width)*.45
  if(walking){
    const run=p.mode==='run'
    upper+=effort*((run?.69:.32)*swing-(run?.42:.13))
    flex+=effort*(run?1.18+.18*swing:.23+.12*swing)
    shoulder.z+=effort*swing*1.2
  }else if(p.mode==='squat'||p.mode==='bend'){
    upper+=effort*dip*(p.mode==='squat'?2.14:.84)
    out+=.1*dip
  }else if(p.mode==='lunge'){
    upper+=effort*(.56*beat-.24)
    flex+=effort*(.43*beat+.63)
  }else if(p.mode==='jump'){
    const jump=.5+.5*Math.cos(phase-1.06)
    upper+=effort*(2.88*jump-.54)
    out+=effort*.32*jump
  }else if(p.mode==='dance'){
    upper+=effort*(.45*beat+.13*Math.sin(phase))
    out+=effort*(.33+.23*beat)
    flex+=effort*(1-.36*beat)
  }else if(p.mode==='sit'){upper=.43;flex=1.01;out=.105}
  if(!q){
    const direction=(angle,lateral)=>new Vector3(sign*Math.sin(lateral),-Math.cos(angle)*Math.cos(lateral),Math.sin(angle)*Math.cos(lateral))
    const elbow=shoulder.clone().addScaledVector(direction(upper,out),a)
    const wrist=elbow.clone().addScaledVector(direction(upper+flex,p.mode==='sit'?-.25:.04),b)
    return {shoulder,elbow,wrist}
  }
  const axis=new Vector3(q[side+'X'],q[side+'Y'],q[side+'Z']).sub(shoulder)
  const d=clamp(axis.length(),17,a+b-.02)
  if(!axis.lengthSq())axis.y=-1
  axis.normalize()
  const pole=new Vector3(sign*.35,-.45,-1)
  pole.addScaledVector(axis,-pole.dot(axis))
  if(pole.lengthSq()<1e-8)pole.crossVectors(axis,new Vector3(1,0,0))
  pole.normalize().applyAxisAngle(axis,q[side+'Pole']*rad)
  const along=(a*a+d*d-b*b)/(2*d)
  const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(a*a-along*along))
  return {shoulder,elbow,wrist:shoulder.clone().addScaledVector(axis,d)}
}
