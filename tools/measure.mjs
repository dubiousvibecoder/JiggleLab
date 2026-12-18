import {Object3D,Vector3} from 'three'
import {initial} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {advancePose,TorsoFrame} from '../src/motion.js'
import {prepareSurface,surfaceMarker} from '../src/sculpt.js'
import {pathToFileURL} from 'node:url'

const mean=a=>a.reduce((sum,v)=>sum+v,0)/a.length
const span=a=>Math.max(...a)-Math.min(...a)
const rounded=v=>Math.round(v*10)/10
export const rates={walk:1.7,run:2.6,jump:1.25}
export function measure(mode,params={},surface=null,{side=-1,trace}={}){
  const p={...initial,mode,freq:rates[mode],...params}
  const pose=new Float64Array(6),poseV=pose.slice(),manual=pose.slice()
  const torso=new TorsoFrame(),root=new Object3D(),dt=1/p.hz,transition={}
  const b=new Tissue(p,side)
  const mark=surface?surfaceMarker(b,surface.bindings[side>0?1:0],surface.positions):()=>new Vector3().fromArray(b.x,b.tip)
  const periods=mode==='jump'?1:2
  const samples=[]
  let phase=0,previousY
  for(let i=0;i<Math.ceil(.8*p.hz);i++)b.step(dt,p,[0,-981,0])
  for(let i=0;i<Math.floor(7*periods*p.hz/(p.freq*p.speed));i++){
    phase+=Math.PI*2*dt*p.freq*p.speed
    advancePose(phase,p,manual,dt,pose,poseV,transition)
    root.position.fromArray(pose)
    root.rotation.set(pose[3],pose[4],pose[5],'YXZ')
    root.updateMatrixWorld()
    const inertia=torso.sample(root.matrixWorld,dt,p)
    b.step(dt,p,inertia.drive,[],inertia)
    const m=mark()
    if(trace)trace(b,m,phase/(periods*2*Math.PI))
    const trunk=new Vector3(0,19,7).applyMatrix4(root.matrixWorld).y
    const world=m.clone().applyMatrix4(root.matrixWorld).y
    const vy=(m.y-previousY)/dt/100
    previousY=m.y
    samples.push({x:m.x,y:m.y,z:m.z,world,trunk,vy})
  }
  const cycles=[]
  for(let c=2;c<7;c++){
    const data=samples.slice(Math.floor(c*periods*p.hz/(p.freq*p.speed)),Math.floor((c+1)*periods*p.hz/(p.freq*p.speed)))
    const range=key=>span(data.map(s=>s[key]))*10
    const speeds=data.map(s=>s.vy)
    cycles.push([range('x'),range('y'),range('z'),range('trunk'),Math.max(...speeds)*100,-Math.min(...speeds)*100])
  }
  // Find the shift in the vertical fundamental of world-space marker vs sternum.
  const phaseOf=key=>{
    const data=samples.slice(Math.floor(2*periods*p.hz/(p.freq*p.speed)))
    let x=0,y=0
    const center=mean(data.map(s=>s[key]))
    data.forEach((s,i)=>{
      const t=i*2*Math.PI*p.freq*p.speed*dt
      x+=(s[key]-center)*Math.cos(t);y+=(s[key]-center)*Math.sin(t)
    })
    return Math.atan2(y,x)
  }
  const lag=phaseOf('world')-phaseOf('trunk')
  const values=cycles[0].map((_,i)=>rounded(mean(cycles.map(row=>row[i]))))
  values.push(rounded(1000*Math.atan2(Math.sin(lag),Math.cos(lag))/(2*Math.PI*p.freq*p.speed)))
  return Object.fromEntries(['Xmm','Ymm','Zmm','trunkMm','upCmS','downCmS','lagMs'].map((k,i)=>[k,values[i]]))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const surface=prepareSurface([-1,1].map(s=>new Tissue(initial,s)))
  const rows=[]
  for(const cloth of [false,true])for(const mode of Object.keys(rates)){
    rows.push({mode,cloth,...measure(mode,{cloth},surface)})
  }
  console.table(rows)
}
