import {lowerOutfit,hipBodies,hipParameters,contactHips,advanceLegs} from './hips.js'
import {initial,hipShape} from './settings.js'
import {ui,icon,notice,plot,$} from './ui.js'
import {studio} from './studio.js'
import {controls} from './control.js'
import {Tissue} from './physics.js'
import {TorsoFrame,advancePose} from './motion.js'
import {PhoneMotion} from './gyro.js'
import {readConfiguration} from './share.js'

const shared=readConfiguration(location.hash)
const phone=new PhoneMotion()
const p={...initial,...shared},state={lower:[],bodies:[],replay:false},display={wire:false,heat:false,vectors:false,paths:false}
const scene=studio($('view'),$('axes')),root=scene.root
const controller=controls(scene,$('view'),p,state,notice)
let playing=true,recording=false,time=0,phase=0,credit=0,changed=0
let frames=[],samples=[],savedLive,resumeFabric,index=0,recordTime=0
const pose=new Float64Array(6),poseV=pose.slice()
const torsoFrame=new TorsoFrame(),hipFrame=new TorsoFrame()
let hipInertia
const legs=[0,0]
let seat=0,lowerDirty=0,region
let drive=[0,-981,0],clothInertia
const swing=[0,0],swingRate=[0,0]
const transition={}
function motion(dt){
 phase+=Math.PI*2*dt*p.freq*p.speed
 const target=p.mode==='gyro'?phone.drivePose(controller.pose,dt,p,performance.now()):controller.pose
 advancePose(phase,p,target,dt,pose,poseV,transition)
 if(state.lower.length){
   advanceLegs(legs,p,phase,dt)
   seat=p.mode==='sit'?-46.6-45*Math.max(0,1-((legs[0]+legs[1])/2.94)**3):0
 }
 setPose(pose,controller.turn.advance(dt))
}
function setPose(a,turn=controller.turn.current,prefs=p){
 root.position.fromArray(a)
 const k=state.lower.length?Math.PI/180:0
 root.rotation.set(a[3],a[4],a[5],'YXZ')
 root.quaternion.premultiply(turn)
 if(k){
   // Rotate around the pelvis so the hip joints stay centered in the rear view.
   const pelvis=scene.pelvis
   // During a stride the two girdles counter-rotate. Manual adjustments
   // operate on the pelvis alone, independently of model and camera turns.
   const gait=['walk','run','stairs','lunge'].includes(prefs.mode)
   const yaw=gait?-1.36*a[4]:0,roll=gait?-1.32*a[5]:0
   pelvis.rotation.set(prefs.tilt*k,prefs.hipTurn*k+yaw,prefs.hipRoll*k+roll,'YXZ')
   const r=pelvis.matrix.makeRotationFromQuaternion(pelvis.quaternion).elements
   pelvis.position.set(34*r[4],34*(r[5]-1),34*r[6])
   const m=root.matrix.makeRotationFromQuaternion(root.quaternion).elements
   root.position.x+=36*m[4];root.position.y+=36*(m[5]-1);root.position.z+=36*m[6]
 }
 root.updateMatrixWorld()
}
function tick(dt,contacts){
 motion(dt)
 const inertia=torsoFrame.sample(root.matrixWorld,dt,p)
 if(p.mode==='gyro')phone.applyAcceleration(inertia,p.shakeGain)
 if(state.lower.length){
   hipInertia=hipFrame.sample(scene.pelvis.matrixWorld,dt,p)
   if(p.mode==='gyro')phone.applyAcceleration(hipInertia,p.shakeGain)
 }
 drive=inertia.drive
 clothInertia=inertia
 // A damped pendulum at the hem, relative to the moving waist.
 for(let j=0;j<2;j++){
   const q=j*2
   const drive=inertia.drive[q]+32*inertia.accel[q+3]
   swingRate[j]=(swingRate[j]+dt*(.31*drive-53*swing[j]))/(1+dt*8)
   swing[j]=Math.max(-6,Math.min(6,swing[j]+dt*swingRate[j]))
 }
 const data=[[],[],[]],hip=[[],[],[]]
 function simulate(body,b,data,p,lower){
   const oldV=body.marker(body.vel)
   const frame=lower?hipInertia:inertia
   const removal=controller.pull?.removal
   if(lower&&removal&&(removal.lower||['dress','suit'].includes(lowerOutfit(p))))p.hipSupport*=removal.support
   body.step(dt,p,frame.drive,contacts,frame,lower||removal?.lower?1:removal?.support)
   const velocity=body.marker(body.vel)
   data[0][b]=body.marker().sub(body.baseline).multiplyScalar(10).toArray()
   data[1][b]=velocity.toArray()
   data[2][b]=velocity.sub(oldV).multiplyScalar(.01/dt).toArray()
 }
 if(region!=='butt')state.bodies.forEach((body,b)=>simulate(body,b,data,p,false))
 if(state.lower.length){
   state.lower.forEach((body,b)=>simulate(body,b,hip,hipParameters(p,legs[b],seat),true))
   contactHips(state.lower)
 }
 time+=dt
 samples.push({t:time,data,hip})
 if(samples.length>1100)samples.splice(0,100)
}
function snapshot(){
 return {time,legs:legs.slice(),seat,bottom:p.bottom,bottomTint:p.bottomTint,bottomFolds:p.bottomFolds,bottomTight:p.bottomTight,
   tilt:p.tilt,hipTurn:p.hipTurn,hipRoll:p.hipRoll,finish:p.finish,swing:swing.slice(),pose:pose.slice(),turn:controller.turn.current.clone(),contact:controller.snapshot(),
   bodies:[...state.bodies,...state.lower].map(b=>({x:Float32Array.from(b.x),force:b.force})),sample:samples.at(-1),
   fit:p.fit,peeled:p.peeled,action:controller.pull?.action?{...controller.pull.action}:null,
   cloth:p.cloth,garment:p.garment,tint:p.tint,pasties:p.pasties,patchSize:p.patchSize,patchTint:p.patchTint,
   censor:p.censor,nippleDiameter:p.nippleDiameter,nippleHeight:p.nippleHeight,areolaDiameter:p.areolaDiameter,nippleTint:p.nippleTint,areolaTint:p.areolaTint,
   taut:p.taut,folds:p.folds,elastic:p.elastic,mode:p.mode,freq:p.freq,speed:p.speed,amplitude:p.amplitude}
}
function showFrame(f){
 time=f.time;legs.splice(0,2,...f.legs);seat=f.seat;setPose(f.pose,f.turn,f)
 ;[...state.bodies,...state.lower].forEach((b,i)=>{b.x.set(f.bodies[i].x);b.force=f.bodies[i].force})
}
function pause(value){
 playing=!value
 state.paused=value
 icon($('play'),playing?'pause':'play');$('play').title=playing?'Pause (Space)':'Resume (Space)'
}
function stopRecord(){
 recording=false;$('record').classList.remove('active');$('record').title='Start recording'
 $('replay').disabled=!frames.length
}
function exitReplay(){
 if(!state.replay)return
 state.replay=false;showFrame(savedLive)
 scene.clothing.reset()
 resumeFabric=savedLive.fabric
 savedLive=null
 $('replay').classList.remove('selected');$('record').disabled=false
 $('region').disabled=$('settings').inert=false
}
function reset(keepMotion=false){
 exitReplay();stopRecord()
 resumeFabric=null
 scene.clothing.reset()
 controller.clear()
 if(!keepMotion){
   legs.fill(0);seat=0
   controller.pose.fill(0)
   controller.turn.reset()
   pose.fill(0);poseV.fill(0);setPose(pose)
   time=phase=0
   transition.mode=null
 }
 credit=0;samples=[]
 swing.fill(0);swingRate.fill(0)
 torsoFrame.reset();hipFrame.reset();hipInertia=null
 for(const b of [...state.bodies,...state.lower]){b.resetSlide();b.x.set(b.rest);b.vel.fill(0);b.force=[0,0,0]}
 for(let i=0;i<Math.ceil(.8*p.hz);i++)for(const b of state.bodies)b.step(1/p.hz,p,[-100*p.ax,-100*(p.gravity+p.ay),-100*p.az])
 for(const b of state.bodies)b.baseline=b.marker()
 settleLower()
}
function settleLower(){
 const params=hipParameters(p)
 for(const b of state.lower){
   for(let i=0;i<Math.ceil(.55*p.hz);i++)b.step(1/p.hz,params,[-100*p.ax,-100*(p.gravity+p.ay),-100*p.az])
   b.baseline=b.marker()
 }
}
function buildLower(){
 lowerDirty=0
 const switched=region!==p.region
 region=p.region
 state.lower=region==='breasts'?[]:hipBodies(p)
 scene.setLower(state.lower,p)
 if(switched){$('camera').value='default';scene.viewpoint('default')}

}
let worker,pending,revision=0,workerFailed=false
function rebuild(keepMotion=false){
 revision++
 frames=[];exitReplay()
 state.bodies=[-1,1].map(s=>new Tissue(p,s))
 scene.rebuild(state.bodies)
 buildLower()
 reset(keepMotion);changed=0
}
function requestSurface(lower=false){
 if(pending)return
 if(workerFailed){rebuild(true);return}
 try{
   if(!worker){
     const url=URL.createObjectURL(new Blob([RESIZE_SOURCE],{type:'text/javascript'}))
     worker=new Worker(url)
     URL.revokeObjectURL(url)
     worker.onmessage=({data})=>{
       const job=pending
       pending=null
       if(job.revision!==revision)return
       const next=job.params.lower?hipBodies(job.params):[-1,1].map(side=>new Tissue(job.params,side))
       next.forEach((b,i)=>{
         const previous=(job.params.lower?state.lower:state.bodies)[i]
         b.x.set(data.settled[i])
         if(playing&&previous.count===b.count){
           b.vel.set(previous.vel)
           b.slide.set(previous.slide);b.slideSpeed.set(previous.slideSpeed)
           b.offset.set(previous.offset);b.offsetSpeed.set(previous.offsetSpeed)
           for(let j=0;j<b.x.length;j++)b.x[j]=b.rest[j]+previous.x[j]-previous.rest[j]
         }
       })
       controller.clear()
       frames=[];stopRecord();samples=[]
       if(job.params.lower){state.lower=next;scene.setLower(next,p,data)}
       else{state.bodies=next;scene.rebuild(next,data)}
       next.forEach((b,i)=>{b.baseline=b.marker(data.settled[i])})
     }
     worker.onerror=()=>{workerFailed=true;pending=null;rebuild(true)}
   }
   pending={params:{...p,lower},revision}
   worker.postMessage(pending.params)
   if(lower)lowerDirty=0
   else changed=0
 }catch{
   pending=null;workerFailed=true;rebuild(true)
 }
}
function change(key){
 if(['garment','bottom','pasties','patchSize','refit'].includes(key))controller.clear()
 if(key==='garment'||key==='refit')p.fit=0
 if(key==='pasties'||key==='refit')p.peeled=0
 if(key==='region'||(state.lower.length&&(key==='grid'||Object.hasOwn(hipShape,key)))){
   if(recording){notice('Stop recording before changing the mesh');return false}
   lowerDirty=performance.now()
   $('replay').disabled=true
 }
 if(['breastSize','sag','fullness','size','asym','height','depth','spacing','roundness','grid'].includes(key)){
   if(recording){notice('Stop recording before changing the mesh');return false}
   changed=performance.now()
   $('replay').disabled=true
 }
 return true
}
ui(p,change,values=>{exitReplay();Object.assign(p,{fit:0,peeled:0},values);rebuild()},phone)
rebuild()
if(shared!==undefined)notice(shared?'Shared configuration loaded':'Invalid configuration link · Defaults loaded')
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>controller.choose(b.dataset.tool))
$('camera').onchange=()=>{
 if($('camera').value==='custom')return
 if(!state.replay){
   controller.turn.reset()
   setPose(pose)
   torsoFrame.reset();hipFrame.reset();hipInertia=null
 }
 scene.viewpoint($('camera').value)
}
$('focus').onclick=()=>{$('camera').value='default';$('camera').onchange()}
for(const key of ['surface',...Object.keys(display)])$(key).onclick=()=>{
 if(key==='surface')Object.keys(display).forEach(k=>display[k]=false)
 else display[key]=!display[key]
 for(const [k,v] of Object.entries(display))$(k).classList.toggle('selected',v)
 $('surface').classList.toggle('selected',!Object.values(display).some(Boolean))
 $('scale').hidden=!display.heat
}
$('play').onclick=()=>{
 if(state.replay&&!playing&&index===frames.length-1){index=0;showFrame(frames[0])}
 pause(playing)
}
$('reset').onclick=()=>reset()
$('step').onclick=()=>{
 pause(true)
 if(state.replay)showFrame(frames[index=Math.min(index+1,frames.length-1)])
 else advance(1/p.hz)
}
$('record').onclick=()=>{
 if(recording){stopRecord();notice('Recording ready to replay');return}
 if(changed||pending||lowerDirty)rebuild(true)
 frames=[{...snapshot(),fabric:scene.clothing.snapshot()}];recordTime=time;recording=true;pause(false)
 $('record').classList.add('active');$('record').title='Stop recording';$('replay').disabled=true
 notice('Recording · Up to 30 s')
}
$('replay').onclick=()=>{
 if(state.replay){exitReplay();pause(false);return}
 if(!frames.length)return
 controller.clear();savedLive={...snapshot(),fabric:scene.clothing.snapshot(true)};state.replay=true;index=0;credit=0
 $('region').disabled=$('settings').inert=true;$('record').disabled=true;$('replay').classList.add('selected')
 showFrame(frames[0]);pause(false);notice('Replaying · Press again to exit')
}
window.onkeydown=e=>{
 if(e.key==='Escape'&&!$('modal').open){controller.clear();return}
 if($('modal').open||['INPUT','SELECT'].includes(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.code==='Period')$('step').click()
 if(e.code==='KeyR')reset()
 if(e.code==='KeyF')$('focus').click()
 if(/^[1-8]$/.test(e.key))document.querySelectorAll('[data-tool]')[+e.key-1].click()
}
function advance(dt){
 tick(dt,controller.contacts(dt))
 if(recording&&time-frames.at(-1).time>=1/60-.00001){
   frames.push(snapshot())
   if(time-recordTime>=30){stopRecord();notice('Recorded 30 s')}
 }
}
let quality=1
let last=performance.now(),stats=last,count=0,chartAt=-1
function frame(now){
 const elapsed=Math.max(0,Math.min(state.lower.length?.042:.075,(now-last)/1000));last=now
 if(region!==p.region||(lowerDirty&&now>=lowerDirty)){
   if(region!==p.region)rebuild()
   else requestSurface(true)
 }
 if(changed&&now>=changed)requestSurface()
 if(!state.replay&&!playing)controller.contacts()
 if(playing){
   credit+=elapsed*Number($('rate').value)
   if(state.replay){
     while(index+1<frames.length&&frames[index+1].time-time<=credit){
       credit-=frames[index+1].time-time;showFrame(frames[++index])
     }
     if(index===frames.length-1)pause(true)
   }else{
     const dt=1/p.hz
     while(credit>=dt){advance(dt);credit-=dt}
   }
 }
 if(state.replay)controller.replay(frames[index].contact)
 const current=state.replay?{...p,...frames[index],censor:p.censor||frames[index].censor}:p
 scene.paths(display.paths,state.replay?frames:samples,state.replay?index:samples.length-1,time)
 scene.draw(current,display,controller.pads,state.replay?current.swing:swing,time,drive,controller.pull,state.replay?current.fabric:resumeFabric,clothInertia,current.legs||legs,current.seat??seat,hipInertia)
 resumeFabric=null
 if(frames.length&&!state.replay&&frames.at(-1).fabric===undefined){
   const fabric=scene.clothing.snapshot()
   for(let i=frames.length-1;i>=0&&frames[i].fabric===undefined;i--)frames[i].fabric=fabric
 }
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 $('timer').textContent=pad(time/60)+':'+pad(time%60)+'.'+pad(time*100%100)
 if(now-chartAt>40){
   plot(state.replay?frames.slice(0,index+1).map(f=>f.sample).filter(Boolean):samples,time)
   chartAt=now
 }
 if(++count&&now-stats>800){
   const fps=count*1000/(now-stats)
   $('fps').textContent=Math.round(fps)+' FPS'
   const next=state.lower.length?Math.max(.68,Math.min(1,quality+(fps<48?-.16:fps>72?.08:0))):1
   if(quality!==next){quality=next;scene.quality(next)}
   count=0;stats=now
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
