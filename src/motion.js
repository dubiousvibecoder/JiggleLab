import {Matrix3,Quaternion,Vector3} from 'three'

// Keep pointer events out of the acceleration calculation. The solver sees
// a continuous rotation at the simulation rate, even on low-rate mice.
export class ModelTurn {
  target=new Quaternion()
  filtered=new Quaternion()
  current=new Quaternion()
  reset(){
    this.target.identity()
    this.filtered.identity()
    this.current.identity()
  }
  drag(dx,dy,camera){
    const right=new Vector3(1,0,0).applyQuaternion(camera)
    const up=new Vector3(0,1,0)
    if(Math.abs(new Vector3(0,0,1).applyQuaternion(camera).y)>.85)up.applyQuaternion(camera)
    this.target.premultiply(new Quaternion().setFromAxisAngle(up,dx*.009))
    this.target.premultiply(new Quaternion().setFromAxisAngle(right,dy*.009)).normalize()
  }
  advance(dt){
    const fraction=1-Math.exp(-23*dt)
    const angle=this.filtered.angleTo(this.target)
    this.filtered.rotateTowards(this.target,Math.min(5.5*dt,fraction*angle))
    this.current.slerp(this.filtered,fraction)
    return this.current
  }
}

export function motionTarget(phase,p,manual){
  const s=Math.sin(phase),c=Math.cos(phase),stride=phase/2
  const sway=p.sway*Math.PI/180,amp=p.amplitude/100
  const goal=Array.from(manual)
  function add(...values){values.forEach((v,i)=>goal[i]+=v*amp)}
  if(p.mode==='walk'){
    const left=Math.sin(stride),forward=Math.cos(stride)
    add(1.04*left+.65*forward,2.75*s-.12*c-.17*Math.cos(phase*2),-1.27*s+.19*c,
      .035+.01*s-.014*c,sway*(1.32*left-.65*forward),-sway*(.6*left+.18*forward))
  }
  if(p.mode==='run'){
    // Short loading pulse at foot strike, longer recovery. These harmonics
    // drive the torso only. Tissue motion follows from the frame acceleration.
    const impact=.60*Math.cos(2*phase)-.71*Math.sin(2*phase)
      -.15*Math.cos(3*phase)-.60*Math.sin(3*phase)
    const left=Math.sin(stride),forward=Math.cos(stride)
    // Shoulder rotation drives opposite fore/aft loads on the two sides.
    const transfer=Math.cos(3*stride)
    add(1.13*left-.76*forward-.45*transfer,3.39*s+.58*c+1.02*impact+.46*(forward-left),.29*s-.52*c,
      .18+.012*s-.038*c,sway*(2.61*forward-1.7*left-.19*transfer),-sway*(1.15*left+.75*forward))
  }
  if(p.mode==='jump'){
    // Repeated two-foot jumps. Match position and speed where ballistic
    // flight meets a compliant ground phase (leg flexion and extension).
    const period=1/(p.freq*p.speed)
    const active=Math.min(.8,period)
    const flight=.465*active,contact=active-flight
    const t=(phase/(2*Math.PI)%1)*period
    const groundTime=Math.min(contact/2,t-flight)+Math.max(0,t-period+contact/2)
    const v=981*flight/2,compression=t<flight?0:Math.sin(Math.PI*groundTime/contact)
    const y=t<flight?v*t-490.5*t*t:-v*contact/Math.PI*compression
    add(.75*Math.sin(stride),y+3*active/.8,-2.1*compression,
      .03+.2*compression,0,sway*Math.sin(stride)*.34)
  }
  if(p.mode==='bend')add(0,-1+Math.cos(phase),2*s,.55*s,sway*Math.cos(stride),sway*s)
  const dip=(1-c)*.5,step=Math.sin(stride)
  if(p.mode==='squat'){
    if(p.region==='breasts')add(0,-13*dip,-5*dip,.34*dip,0,0)
    else add(0,-29*dip,-11*dip,.56*dip/Math.max(1,amp/1.15),0,0)
  }
  if(p.mode==='lunge')add(3*step,-10*dip,4*dip,.2*dip,sway*step,-.06*step)
  if(p.mode==='stairs')add(2*step,5*s,1.4*c,.16+.04*s,sway*step,-.09*step)
  if(p.mode==='hips')add(6*s,.9*c,0,0,sway*s,-.16*s)
  if(p.mode==='circle')add(4*s,1.2*Math.sin(2*phase),4*c,.09*c,sway*s,-.12*s)
  if(p.mode==='dance')add(4.8*step,2.6*s,2*c,.12*c,.29*step,-.15*Math.sin(phase+stride))
  if(p.mode==='sit')add(0,-6,0,.045,0,0)
  return goal
}

// Exact critically damped response to a piecewise constant target.
export function advancePose(phase,p,manual,dt,pose,poseV,transition=null){
  const goal=motionTarget(phase,p,manual)
  if(transition){
    if(transition.mode!==p.mode){
      transition.mode=p.mode
      transition.start=pose.slice()
      transition.progress=0
    }
    if(transition.progress<1){
      const t=transition.progress=Math.min(1,transition.progress+dt/.45)
      for(let i=0;i<6;i++)goal[i]=transition.start[i]+(goal[i]-transition.start[i])*t*t*(3-2*t)
    }
  }
  for(let i=0;i<6;i++){
    const w=39,d=pose[i]-goal[i],v=poseV[i]+w*d,f=Math.exp(-dt*w)
    pose[i]=goal[i]+(d+v*dt)*f
    poseV[i]=(poseV[i]-w*v*dt)*f
  }
}

// Track the origin and the three rotating basis vectors. Sampling both
// derivatives in world space avoids angular discontinuities at 2*pi.
export class TorsoFrame {
  orientation=new Matrix3()
  lastOrientation=new Matrix3()
  previousRate=new Matrix3()
  worldRate=new Matrix3()
  inverse=new Matrix3()
  rate=new Matrix3()
  accel=new Matrix3()
  lastOrigin=new Vector3()
  previousVelocity=new Vector3()
  velocity=new Vector3()
  drive=new Vector3()
  reset(){this.lastDt=0}
  sample(matrix,dt,p){
    const rotation=this.orientation.setFromMatrix4(matrix)
    const inv=this.inverse.copy(rotation).transpose()
    const velocity=this.velocity.setFromMatrixPosition(matrix).sub(this.lastOrigin).divideScalar(dt)
    this.drive.set(-100*p.ax,-100*(p.gravity+p.ay),-100*p.az)
    const scale=this.lastDt?2/(this.lastDt+dt):0
    if(this.lastDt)this.drive.addScaledVector(this.previousVelocity,scale).addScaledVector(velocity,-scale)
    this.drive.applyMatrix3(inv)
    for(let i=0;i<9;i++){
      const r=this.lastDt?(rotation.elements[i]-this.lastOrientation.elements[i])/dt:0
      this.worldRate.elements[i]=r
      this.accel.elements[i]=(r-this.previousRate.elements[i])*scale
    }
    this.rate.multiplyMatrices(inv,this.worldRate)
    this.accel.premultiply(inv)
    this.previousRate.copy(this.worldRate)
    this.lastOrientation.copy(rotation)
    this.lastOrigin.setFromMatrixPosition(matrix)
    if(this.lastDt)this.previousVelocity.copy(velocity)
    else this.previousVelocity.set(0,0,0)
    this.lastDt=dt
    const linear=new Vector3(-100*p.ax,-100*(p.gravity+p.ay),-100*p.az).applyMatrix3(inv)
    return {drive:this.drive.toArray(),rate:this.rate.elements,accel:this.accel.elements,
      translation:this.drive.clone().sub(linear).toArray()}
  }
}
