import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {sampleAngle,reverseLunge} from './motion.js'
import {clamp} from './physics.js'

const V=Vector3,down=new V(0,-1,0)
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
export const femur=43,shin=42,ankleHeight=7
export const hipAxis=p=>9.35*p.pelvis/100-.6
export const toeLength=h=>7.5+Math.sqrt(17**2-h*h)

// Solve two rigid links in the plane containing the hip, ankle and knee pole.
// Project unreachable targets onto the reach sphere, without stretching bones.
export function solveKnee(hip,target,pole){
  const axis=target.clone().sub(hip),distance=axis.length()
  if(distance<1e-6)axis.copy(down)
  else axis.divideScalar(distance)
  const d=clamp(distance,femur-shin+.01,femur+shin-.015)
  const reach=(d*d+femur*femur-shin*shin)/(2*d)
  const forward=pole.clone().addScaledVector(axis,-pole.dot(axis))
  if(forward.lengthSq()<1e-8)forward.copy(Math.abs(axis.x)<.9?new V(1,0,0):down).cross(axis)
  const knee=hip.clone().addScaledVector(axis,reach)
    .addScaledVector(forward.normalize(),Math.sqrt(Math.max(0,femur*femur-reach*reach)))
  return {knee,ankle:hip.clone().addScaledVector(axis,d)}
}

// Shoe angle from the level sole in degrees (positive = toe down).
// Stance starts at 0. The rear foot rolls before it leaves the ground.
// Timing references and the measured heel-walk stride are in MOTION.md.
const walkPitch=[[0,-17],[.10,0],[.40,0],[.50,6],[.56,18],[.62,38],[.67,48],[.75,36],[.84,3],[.94,-18],[1,-17]]
const heelPitch=[[0,-8],[.11,0],[.42,0],[.52,7],[.60,20],[.65,29],[.71,35],[.82,15],[.93,-6],[.98,-9],[1,-8]]
const stairPitch=[[0,0],[.46,0],[.61,29],[.69,37],[.85,7],[.94,-3],[1,0]]
const runPitch=[[0,-12],[.11,0],[.18,0],[.26,8],[.36,32],[.54,80],[.65,64],[.78,26],[.9,-10],[.96,-15],[1,-12]]
const walkGap=[[0,0],[.62,0],[.71,3],[.78,2.1],[.85,2.4],[.956,1.73],[1,0]]
const heelGap=[[0,0],[.65,0],[.76,2.2],[.84,1.75],[.92,1.1],[1,0]]
const runGap=[[0,0],[.36,0],[.46,1.8],[.58,14],[.65,14.5],[.76,7.3],[.84,6],[.94,2.9],[1,0]]

// Lower envelope of the rounded sole and heel post in the sagittal plane.
export function soleLift(h,roll){
  const c=Math.cos(roll),s=Math.sin(roll),toe=toeLength(h)
  const tip=Math.max(.58,2.85-.29*h)
  return (ankleHeight+h)*(c-1)+Math.max(
    (h>0?-(1.42+tip):-2)*s,-3.8*s-(.12+h)*c,-5*s-(1.2+h)*c,
    (toe-7.5)*s,(toe-5.2)*s-.08*c,(toe-2.9)*s-.26*c,
    (toe-1.1)*s-.57*c,(toe-.1)*s-.9*c,toe*s-1.4*c)
}

// Time is measured from contact in two-step cycles.
export function stairStep(t,amp){
  return {y:amp*32*(.61-t),z:amp*(17-56*t)}
}

// All targets live in a level stage frame. Stance travels backwards at
// belt speed. The swing adds exactly one stride, matching velocity at contact.
export function footTarget(p,phase,side,pose,drive,q){
  const mode=p.mode,run=mode==='run',stairs=mode==='stairs'
  const h=mode==='heels'?p.heelHeight:0
  const amp=Math.min(1.35,p.amplitude/100)
  const t=((phase/(4*Math.PI)+(side>0?1:1.5)-(run ? .34 : .36))%1+1)%1
  let clearance=0,floor=-130.85,x=side*hipAxis(p),z=0,lift=0,roll=0,turn=.065*side
  if(q){
    const key=side>0?'leftFoot':'rightFoot'
    x=q[key+'X']
    z=q[key+'Z']
    lift=q[key+'Y']
    roll=q[side>0?'leftToe':'rightToe']*Math.PI/180
  }else if(run||mode==='walk'||mode==='heels'){
    const mix=Math.min(1,h/8)
    const stance=run ? .36 : .62+.03*mix
    const swing=clamp((t-stance)/(1-stance),0,1)
    const standard=run?216:132-16*mix-1.5*Math.max(h-8,0)
    const stride=p.beltStride||standard
    const reach=(run?24:32-3*mix-.42*Math.max(h-8,0))*stride/standard
    const blend=(flat,heel)=>flat+(heel-flat)*mix
    // The torso filter lags further behind the step at higher cadence.
    // Leave enough knee flexion to reach the floor without snapping straight.
    const rate=p.freq*p.speed
    const reserve=run ? .55*Math.max(0,2-rate) : Math.min(2.6,.85*Math.max(0,rate-1.9))
    floor+=amp*((run?6.45:blend(3.48,3.36))+reserve)-h
    x=side*Math.max(4.85,hipAxis(p)-amp*(run?3.65:2.7+1.65*mix))
    turn*=1-.45*amp
    roll=Math.min(amp,1.1)*Math.PI/180*(run?sampleAngle(runPitch,t):
      blend(sampleAngle(walkPitch,t),sampleAngle(heelPitch,t)))
    clearance=amp*(run?sampleAngle(runGap,t):blend(sampleAngle(walkGap,t),sampleAngle(heelGap,t)))
    // Advance the ankle around the supporting heel or forefoot while the
    // contact point travels at belt speed. Release the pivot in swing.
    const pivot=roll>0?toeLength(h)-1:-3
    const shift=(ankleHeight+h)*Math.sin(roll)+pivot*(1-Math.cos(roll))
    const travel=smooth(swing)**(run?1.17:1.045)
    const release=run?smooth((swing-.04)/.39):smooth((swing-.24)/.32)
    const pivotWeight=1-release+smooth((swing-.8)/.2)
    z=amp*(reach+stride*(travel-t))+shift*pivotWeight
  }else if(stairs){
    // A virtual stair belt with 16 cm risers and 28 cm treads.
    const swing=clamp((t-.61)/.39,0,1)
    floor-=amp*3.7
    // Clear the front edge before carrying the shoe over the next tread.
    const support=stairStep(t,amp)
    z=support.z+56*amp*smooth((swing-.31)/.69)
    roll=amp*sampleAngle(stairPitch,t)*Math.PI/180
    z+=(ankleHeight*Math.sin(roll)+23.5*(1-Math.cos(roll)))*(1-smooth(swing/.4))
    lift=support.y+amp*(32*smooth(swing)+18*Math.sin(Math.PI*swing)**2)+soleLift(h,roll)
    turn*=1-.5*amp
  }else if(mode==='jump'){
    // First rise onto the toes, then leave the floor with both feet.
    const extend=smooth((pose[1]+2*amp)/12)
    roll=.44*extend
    lift=Math.max(0,pose[1]+2*amp*extend)
    z=amp*2*extend
  }else if(mode==='squat'){
    floor+=.12*amp
    x+=side*5*amp
    turn+=side*.22*amp
  }else if(mode==='lunge'){
    if(side*Math.sin(phase/2)<0){
      const {back}=reverseLunge(phase)
      // The trailing foot lands on its toe. Keep that point planted as
      // the rear knee descends, then lift it to return to standing.
      roll=amp*1.08*back
      const pivot=toeLength(0)-1
      z=-amp*100*back+pivot*(1-Math.cos(roll))+ankleHeight*Math.sin(roll)
      clearance=amp*6*Math.sin(Math.PI*back)**2
    }
  }else if(mode==='dance'){
    floor+=1.25*amp
    const tap=Math.max(0,-side*Math.sin(phase/2))
    const air=Math.sin(Math.PI*tap)**2
    lift=amp*4*air
    roll=amp*.22*tap*tap
    x+=side*amp*(2+8*smooth(tap))
    z=amp*6*smooth(tap)
  }else if(mode==='hips'||mode==='circle'){
    floor+=1.45*amp
    x+=side*4*amp
  }
  // Retain the outgoing planted position through a mode change. Ground
  // height follows the current shoe, even when changing to a flat sole.
  const start=drive?.footStart?.[side>0?1:0]
  if(start&&!q){
    const u=drive.footBlend
    const blend=(from,to)=>from+(to-from)*u
    x=blend(start.target.x,x)
    z=blend(start.target.z,z)
    turn=blend(start.turn,turn)
    roll=blend(start.roll,roll)
    floor=blend(start.floor+start.h-h,floor)
    lift=blend(start.lift,lift)
    clearance*=u
  }
  const rise=ankleHeight+h
  lift=Math.max(lift,clearance+soleLift(h,roll))
  return {floor,h,turn,roll,lift,target:new V(x,floor+rise+lift,z)}
}

function rotation(from,to){
  const q=new Quaternion().setFromUnitVectors(down,to.clone().sub(from).normalize())
  return new Matrix4().makeRotationFromQuaternion(q).elements
}

// Exclude the interactive whole-model turn from gravity and ground contact.
// Inverting this transform lets the same joints drive the pelvis-local skin.
export function skeleton(p,phase,pose,pelvisMatrix,drive,q){
  const stage=new Matrix4().makeRotationFromEuler(new Euler(pose[3],pose[4],pose[5],'YXZ'))
  const e=stage.elements
  stage.setPosition(pose[0]+36*e[4],pose[1]+36*(e[5]-1),pose[2]+36*e[6]).multiply(pelvisMatrix)
  const local=stage.clone().invert()
  const legs=[-1,1].map(side=>{
    const hip=new V(side*hipAxis(p),-39,0)
    const foot=footTarget(p,phase,side,pose,drive,q)
    const pole=new V(side*(.065+drive.spread*1.7-drive.narrow)+drive.bank*.45,0,1)
    const {knee,ankle}=solveKnee(hip.clone().applyMatrix4(stage),foot.target,pole)
    const footMatrix=new Matrix4().makeRotationFromEuler(new Euler(foot.roll,foot.turn,0,'YXZ')).setPosition(ankle)
    knee.applyMatrix4(local)
    ankle.applyMatrix4(local)
    return {...foot,hip,knee,ankle,footMatrix,thigh:rotation(hip,knee),calf:rotation(knee,ankle)}
  })
  return {legs,local,floor:legs[0].floor}
}
