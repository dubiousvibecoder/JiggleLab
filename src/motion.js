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

// Periodic monotone cubic interpolation. Equal endpoints share a slope.
export function sampleAngle(keys,t){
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

// One stride spans two footfalls. Positive transfer loads the +X hip.
// Delay the lateral peak until the supporting thigh is nearly vertical.
export function heelTransfer(phase){
  const stride=phase/2-2*Math.PI*.36
  return Math.sin(stride+.18)
}

// Use the same landing and push-off window for the trunk and both thighs.
export function jumpCycle(phase,p){
  const period=1/(p.freq*p.speed)
  const active=Math.min(.8,period)
  const flight=.465*active,contact=active-flight
  const t=(phase/(2*Math.PI)%1)*period
  const groundTime=Math.min(contact/2,t-flight)+Math.max(0,t-period+contact/2)
  const v=981*flight/2,compression=t<flight?0:Math.sin(Math.PI*groundTime/contact)
  const y=t<flight?v*t-490.5*t*t:-v*contact/Math.PI*compression
  return {height:y+3*active/.8,compression}
}

// Each beat sends one foot back and returns it before swapping sides.
export function reverseLunge(phase){
  const t=(phase/(2*Math.PI))%1
  const u=Math.min(1,Math.min(t,1-t)/.32)
  return {back:u*u*(3-2*u),depth:Math.sin(Math.PI*t)**3}
}

export function motionTarget(phase,p,manual){
  const s=Math.sin(phase),c=Math.cos(phase),stride=phase/2
  const sway=p.sway*Math.PI/180,amp=p.amplitude/100
  const goal=Array.from(manual)
  function add(...values){values.forEach((v,i)=>goal[i]+=v*amp)}
  const heels=p.mode==='heels'?Math.min(1,p.heelHeight/8):0
  if(heels){
    const support=heelTransfer(phase),turn=Math.cos(stride-2*Math.PI*.36)
    // A quieter rise and fall with a small secondary push at toe-off.
    add(...[2.25*support,1.85*s-.16*Math.cos(2*phase),-.75*s+.18*c,
      .012+.009*s,sway*.56*turn,sway*.33*support].map(v=>v*heels))
  }
  if(p.mode==='walk'||(p.mode==='heels'&&heels<1)){
    const left=Math.sin(stride),forward=Math.cos(stride)
    const cropped=p.region==='breasts'
    const lateral=cropped?1.04*left+.65*forward:2.12*heelTransfer(phase)
    const roll=.6*left+(cropped ? .18 : .11)*forward
    add(...[lateral,2.75*s-.12*c-.17*Math.cos(phase*2),-1.27*s+.19*c,
      .035+.01*s-.014*c,sway*(1.32*left-.65*forward),-sway*roll].map(v=>v*(1-heels)))
  }
  if(p.region!=='breasts'&&(p.mode==='walk'||p.mode==='heels')){
    // Accelerate out of weight acceptance, then rise over the stance foot.
    const load=.5+.5*Math.cos(phase-4*Math.PI*.45)
    add(0,1.54*load*load-.3)
  }
  if(p.mode==='run'){
    // Short loading pulse at foot strike, longer recovery. These harmonics
    // drive the torso only. Tissue motion follows from the frame acceleration.
    const impact=.60*Math.cos(2*phase)-.71*Math.sin(2*phase)
      -.15*Math.cos(3*phase)-.60*Math.sin(3*phase)
    const left=Math.sin(stride),forward=Math.cos(stride)
    // Shoulder rotation drives opposite fore/aft loads on the two sides.
    const transfer=Math.cos(3*stride)
    const rise=p.region==='breasts'?3.39*s+.58*c+1.02*impact+.46*(forward-left):
      -4.3*Math.cos(phase-4*Math.PI*.455)
    add(1.13*left-.76*forward-.45*transfer,rise,.29*s-.52*c,
      .18+.012*s-.038*c,sway*(2.61*forward-1.7*left-.19*transfer),-sway*(1.15*left+.75*forward))
  }
  if(p.mode==='jump'){
    const {height,compression}=jumpCycle(phase,p)
    add(.75*Math.sin(stride),height,-2.1*compression,
      .03+.2*compression,0,sway*Math.sin(stride)*.34)
  }
  const dip=(1-c)*.5,step=Math.sin(stride)
  if(p.mode==='bend')add(0,-3.8*dip,-14*dip,.91*dip,0,0)
  if(p.mode==='squat'){
    if(p.region==='breasts')add(0,-13*dip,-5*dip,.34*dip,0,0)
    else{
      // Reach back first. Vertical travel accelerates as the knees bend.
      const hinge=dip*(1.35-.35*dip)
      add(0,-30*dip**1.85,-27*hinge,.73*hinge/Math.max(1,amp/1.15),0,0)
    }
  }
  if(p.mode==='lunge'){
    const {depth,back}=reverseLunge(phase)
    // Keep the cropped chest view centered while retaining the same beat.
    const travel=p.region==='breasts' ? .38 : 1
    add(step*(6-3*dip),-33*depth*travel,(-18*back-10*depth)*travel,.27*dip,sway*.32*step,-.025*step)
  }
  if(p.mode==='stairs'){
    const support=heelTransfer(phase)
    add(3.1*support,1.65*s,1.1*c,.21-.04*s,sway*Math.cos(stride-2*Math.PI*.36),.035*support)
  }
  if(p.mode==='hips')add(6*s,-1.2*c*c,0,0,sway*.38*s,.088*s)
  if(p.mode==='circle')add(5.6*s,.65*Math.sin(2*phase),4.2*c,-.072*c,sway*.46*s,.08*s)
  if(p.mode==='dance'){
    // Soften the supporting knee on the beat, then tap with the free foot.
    add(6.3*step,-2.1*(1+c)+.5*s,1.25*s,.095+.046*c,
      sway*(1.16*step+.37*Math.cos(stride)),.075*step)
  }
  if(p.mode==='sit'){
    if(p.region==='breasts')add(0,-6,0,.045,0,0)
    else {goal[1]-=36;goal[2]-=34;goal[3]+=.045}
  }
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
      const sitting=p.mode==='sit'&&p.region!=='breasts'
      const t=transition.progress=Math.min(1,transition.progress+dt/(sitting?1:.45))
      const ease=t*t*(3-2*t)
      // Reach back and hinge before lowering onto the seat. Recover upright
      // as the thighs approach horizontal.
      for(let i=0;i<6;i++)goal[i]=transition.start[i]+(goal[i]-transition.start[i])*(sitting&&i===1?ease*ease:ease)
      if(sitting)goal[3]+=.41*Math.sin(Math.PI*ease)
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
