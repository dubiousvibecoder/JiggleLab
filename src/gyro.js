import {Euler,Quaternion,Vector3} from 'three'

const rad=Math.PI/180
const valid=v=>Number.isFinite(v)&&Math.abs(v)<1e5
const zAxis=new Vector3(0,0,1)

// Use a relative rotation, so any comfortable holding angle can be neutral.
// Screen rotation changes the basis of both tilt and linear acceleration.
export class PhoneMotion {
  reference=new Quaternion()
  screen=new Quaternion()
  inverse=new Quaternion()
  rotation=new Quaternion()
  target=new Quaternion()
  current=new Quaternion()
  limited=new Quaternion()
  angles=new Euler(0,0,0,'YXZ')
  input=new Vector3()
  filtered=new Vector3()
  pose=new Float64Array(6)
  constructor(){this.center(0)}
  center(degrees){
    this.screen.setFromAxisAngle(zAxis,degrees*rad)
    this.inverse.copy(this.screen).invert()
    this.oriented=this.rates=this.linear=false
    this.lastRate=this.lastInput=null
    this.rotation.identity()
    this.target.identity()
    this.input.set(0,0,0)
    this.filtered.set(0,0,0)
  }
  orientation({alpha,beta,gamma}){
    if(!valid(beta)||!valid(gamma))return
    const q=new Quaternion().setFromEuler(new Euler(beta*rad,gamma*rad,valid(alpha)?alpha*rad:0,'ZXY'))
    if(!this.oriented)this.reference.copy(q).invert()
    this.oriented=true
    this.rotation.multiplyQuaternions(this.reference,q)
    this.updateTarget()
  }
  motion({rotationRate:r,acceleration:a},now){
    // Fall back to integrating the phone's local angular rates when
    // orientation events are unavailable. Never apply both rotations.
    if(!this.oriented&&r&&[r.beta,r.gamma,r.alpha].every(valid)){
      const dt=this.lastRate===null?0:Math.min(.08,Math.max(0,now-this.lastRate)*.001)
      this.lastRate=now
      this.rates=true
      const axis=new Vector3(r.beta,r.gamma,r.alpha)
      const angle=axis.length()*dt*rad
      if(angle>.0001)this.rotation.multiply(new Quaternion().setFromAxisAngle(axis.normalize(),angle)).normalize()
      this.updateTarget()
    }
    // The simulation already supplies gravity. Ignore accelerationIncludingGravity.
    if(a&&[a.x,a.y,a.z].every(valid)){
      this.input.set(a.x,a.y,a.z).applyQuaternion(this.screen).clampLength(0,18)
      this.lastInput=now
      this.linear=true
    }
  }
  updateTarget(){
    this.target.copy(this.screen).multiply(this.rotation).multiply(this.inverse)
  }
  drivePose(manual,dt,p,now){
    this.current.rotateTowards(this.target,Math.min(4*dt,this.current.angleTo(this.target)*(1-Math.exp(-16*dt))))
    // Limit the relative tilt before extracting Euler angles, avoiding
    // a sudden half-turn when the phone passes the vertical.
    const angle=this.limited.identity().angleTo(this.current)
    this.limited.rotateTowards(this.current,Math.min(1.3,angle*p.tiltGain/100))
    this.angles.setFromQuaternion(this.limited,'YXZ')
    this.pose.set(manual)
    this.pose[3]+=this.angles.x
    this.pose[4]+=this.angles.y
    this.pose[5]+=this.angles.z
    if(now-this.lastInput>180)this.input.set(0,0,0)
    this.filtered.lerp(this.input,1-Math.exp(-20*dt))
    return this.pose
  }
  applyAcceleration(frame,gain){
    for(let j=0;j<3;j++){
      // m/s² to cm/s², scaled by a percentage.
      const load=this.filtered.getComponent(j)*gain
      frame.drive[j]-=load
      frame.translation[j]-=load
    }
  }
}

export function bindPhone(sensor,box){
  const toggle=box.querySelector('#enableGyro'),center=box.querySelector('#recenter')
  const status=box.querySelector('[role=status]')
  let listening=false,pending=false,session=0,timeout
  const angle=()=>window.screen.orientation?.angle??window.orientation??0
  const message=text=>{if(status.textContent!==text)status.textContent=text}
  const idle='Hold your phone comfortably, then enable motion.'
  function stop(text=idle){
    session++
    clearTimeout(timeout)
    window.removeEventListener('deviceorientation',orientation)
    window.removeEventListener('devicemotion',motion)
    window.screen.orientation?.removeEventListener('change',calibrate)
    window.removeEventListener('orientationchange',calibrate)
    pending=listening=false
    sensor.center(0)
    sensor.current.identity()
    toggle.disabled=false
    toggle.textContent='Enable motion'
    center.disabled=true
    message(text)
  }
  function calibrate(){
    sensor.center(angle())
    clearTimeout(timeout)
    message('Waiting for sensor data…')
    timeout=setTimeout(()=>stop('No motion data. Check sensor access or try a phone with motion sensors.'),4500)
  }
  function report(){
    if(!sensor.oriented&&!sensor.rates&&!sensor.linear)return
    clearTimeout(timeout)
    center.disabled=false
    const tilt=sensor.oriented||sensor.rates
    message(tilt&&sensor.linear?'Live · Tilt and acceleration':tilt?'Live · Tilt only':'Live · Acceleration only')
  }
  function orientation(e){sensor.orientation(e);report()}
  function motion(e){sensor.motion(e,performance.now());report()}
  toggle.onclick=async()=>{
    if(listening)return stop()
    if(!window.isSecureContext)return stop('Open JiggleLab over HTTPS to enable motion.')
    const types=[window.DeviceOrientationEvent,window.DeviceMotionEvent].filter(Boolean)
    if(!types.length)return stop('Motion sensors are unavailable in this browser.')
    const ticket=++session
    pending=true
    toggle.disabled=true
    message('Allow motion access in your browser.')
    try{
      // Start permission requests in the same user gesture on iOS.
      const grants=await Promise.all(types.map(type=>type.requestPermission?.()??'granted'))
      if(ticket!==session)return
      if(grants.some(g=>g!=='granted'))throw new Error('Denied')
      pending=false
      listening=true
      toggle.disabled=false
      toggle.textContent='Stop motion'
      calibrate()
      window.addEventListener('deviceorientation',orientation)
      window.addEventListener('devicemotion',motion)
      window.screen.orientation?.addEventListener('change',calibrate)
      window.addEventListener('orientationchange',calibrate)
    }catch{
      if(ticket===session)stop('Motion access blocked. Check site permissions and try again.')
    }
  }
  center.onclick=calibrate
  window.addEventListener('pagehide',()=>stop())
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&listening)stop('Motion stopped in the background. Enable it to resume.')
  })
  stop()
  return active=>{
    box.hidden=!active
    if(!active&&(pending||listening))stop()
  }
}
