import {Group,Quaternion,Vector3} from 'three'
import {skeleton} from '../src/skeleton.js'
import {initial} from '../src/settings.js'
import {newHipDrive,positionRig,hipBodies,hipSurface,hipParameters,advanceLegs,contactHips} from '../src/hips.js'
import {createSculpture} from '../src/sculpt.js'
import {advancePose,TorsoFrame} from '../src/motion.js'
import {pathToFileURL} from 'node:url'

const rad=180/Math.PI
const stats=values=>Math.max(...values)-Math.min(...values)
export function measure(mode,overrides={},report){
  const p={...initial,region:'both',mode,freq:{heels:2/1.06,walk:2/1.06,run:2.6,squat:.45}[mode],...overrides}
  const root=new Group(),pelvis=new Group(),turn=new Quaternion(),frame=new TorsoFrame()
  root.add(pelvis)
  const pair=hipBodies(p),legs=[0,0],hipDrive=newHipDrive(),pose=new Float64Array(6),velocity=pose.slice(),manual=pose.slice()
  createSculpture(pair,hipSurface(p,pair))
  const dt=1/p.hz,period=(mode==='squat'?1:2)/(p.freq*p.speed),rows=[]
  const drive=[0,-981,0]
  for(let i=0;i<Math.ceil(.55*p.hz);i++)for(const b of pair)b.step(dt,hipParameters(p),drive)
  const baseline=pair.map(b=>b.marker())
  for(let i=1;i<=Math.round(period*5*p.hz);i++){
    const phase=2*Math.PI*i*dt*p.freq*p.speed
    advancePose(phase,p,manual,dt,pose,velocity)
    advanceLegs(legs,p,phase,dt,hipDrive)
    positionRig(root,pelvis,pose,turn,p,hipDrive)
    const inertia=frame.sample(pelvis.matrixWorld,dt,p)
    const params=legs.map((a,j)=>hipParameters(p,a,0,hipDrive,j))
    pair.forEach((b,j)=>b.step(dt,params[j],inertia.drive,[],inertia))
    contactHips(pair)
    if(i*dt<=4*period)continue
    const waist=root.localToWorld(new Vector3(0,-15,-8.7))
    const back=pair.map(b=>pelvis.localToWorld(b.marker()).sub(waist).multiplyScalar(10))
    const local=pair.map((b,j)=>b.marker().sub(baseline[j]).multiplyScalar(10))
    const slope=back[1].clone().sub(back[0])
    const along=new Vector3(0,1,0).transformDirection(pelvis.matrixWorld)
    const {hip,knee,ankle}=skeleton(p,phase,pose,pelvis.matrix,hipDrive).legs[1]
    const thigh=knee.clone().sub(hip)
    const solvedFlex=Math.atan2(thigh.z,-thigh.y)*rad
    const kneeFlex=thigh.angleTo(ankle.clone().sub(knee))*rad
    rows.push({solvedFlex,kneeFlex,t:i*dt/period-4,flex:legs[1]*rad,tilt:Math.atan2(along.z,along.y)*rad,
      slope:Math.atan2(slope.y,slope.x)*rad,activation:params[1].activation,back,local})
  }
  report?.(rows)
  const values=key=>rows.map(r=>r[key])
  const peak=key=>rows.reduce((a,b)=>a[key]>b[key]?a:b)
  const contact=mode==='run' ? .34 : .36
  const stance=rows.filter(r=>r.t>=contact&&r.t<=contact+.30)
  const widths=key=>['x','y','z'].map(axis=>[0,1].reduce((s,j)=>s+stats(rows.map(r=>r[key][j][axis]))/2,0))
  // Same camera axes as the walking paper. Average across starting
  // offsets so the 12 Hz comparison does not depend on a lucky frame.
  const interval=Math.round(p.hz/12)
  const samples=Array.from({length:interval},(_,i)=>rows.filter((r,k)=>k%interval===i))
  const sampled=['x','y'].map(axis=>{
    let sum=0
    for(const points of samples)for(let j=0;j<2;j++){
      sum+=stats(points.map(r=>r.back[j][axis]))
    }
    return sum/(2*interval)
  })
  const angleRange=stats(values('slope'))
  const sampledAngle=samples.reduce((sum,points)=>sum+stats(points.map(r=>r.slope)),0)/interval
  function vector(v){return v.map(x=>+x.toFixed(2))}
  const range=key=>vector([Math.min(...values(key)),Math.max(...values(key))])
  return {mode,flex:range('flex'),solvedFlex:range('solvedFlex'),kneeFlex:range('kneeFlex'),tilt:range('tilt'),
    waistMM:vector(widths('back')),camera12Hz:vector(sampled),pelvisMM:vector(widths('local')),slope:+(angleRange/2).toFixed(2),
    markerAngleRangeDeg:+angleRange.toFixed(2),markerAngle12HzDeg:+sampledAngle.toFixed(2),
    peakAngleAt:mode==='squat'?undefined:+peak('slope').t.toFixed(3),
    stanceFlex:mode==='run'?+Math.max(...stance.map(r=>r.flex)).toFixed(2):undefined,
    peakActivationAt:+peak('activation').t.toFixed(3),peakFlexAt:+peak('flex').t.toFixed(3)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const mode of ['walk','heels','run','squat'])console.log(JSON.stringify(measure(mode)))
}
