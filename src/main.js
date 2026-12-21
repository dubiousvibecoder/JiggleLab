import {kernels} from './kernels.js'
import {renderBudget,pixelScale,compactSurface} from './renderBudget.js'
import {graphics} from './graphics.js'
import {newHipDrive,positionRig,lowerOutfit,hipBodies,hipParameters,contactHips,advanceLegs} from './hips.js'
import {BodyDynamics} from './dynamics.js'
import {bodyOptions,lookDefaults,artOptions,sceneDefaults} from './appearance.js'
import {editor} from './editor.js'
import {comparison,peer} from './comparison.js'
import {video} from './video.js'
import {gait,spinePose,motionFields} from './performance.js'
import {footTarget} from './skeleton.js'
import {initial,hipShape} from './settings.js'
import {ui,icon,notice,plot,$} from './ui.js'
import {studio} from './studio.js'
import {controls} from './control.js'
import {Tissue} from './physics.js'
import {TorsoFrame,advancePose} from './motion.js'
import {PhoneMotion} from './gyro.js'
import {readConfiguration} from './share.js'

const shared=peer?window.frameElement.initialB:readConfiguration(location.hash)
const phone=new PhoneMotion()
const p={...initial,...shared},state={lower:[],bodies:[],replay:false},display={quality:'auto',wire:false,heat:false,vectors:false,paths:false}
const scene=studio($('view'),$('axes')),root=scene.root
const controller=controls(scene,$('view'),p,state,notice)
let playing=true,recording=false,time=0,phase=0,credit=0,changed=0
let frames=[],samples=[],savedLive,resumeFabric,index=0,recordTime=0
const pose=new Float64Array(6),poseV=pose.slice()
const torsoFrame=new TorsoFrame(),hipFrame=new TorsoFrame()
const hipMatrix=root.matrix.clone()
let hipInertia
const legs=[0,0],hipDrive=newHipDrive()
let seat=0,lowerDirty=0,region
let drive=[0,-981,0],clothInertia
const dynamics=new BodyDynamics()
const visualKeys=Object.keys({...bodyOptions,...lookDefaults,...artOptions,...sceneDefaults})
const swing=[0,0],swingRate=[0,0]
const transition={}
let linked
const substeps=[]
function motion(dt){
 if(linked){
   const step=linked.steps.find(s=>s.time>=time+dt-1e-7)
   applyMotion(step||linked)
   return
 }
 poses.advance(dt)
 const motionPrefs=gait(p)
 phase+=Math.PI*2*dt*motionPrefs.freq*motionPrefs.speed
 const target=p.mode==='gyro'?phone.drivePose(controller.pose,dt,p,performance.now()):controller.pose
 if(transition.mode!==motionPrefs.mode){
   transition.legs=legs.slice()
   if(state.lower.length){
     const previous={...p,mode:transition.mode||'rest'}
     hipDrive.footStart=[-1,1].map(side=>footTarget(previous,phase,side,pose,hipDrive))
   }
 }
 if(motionPrefs.beltStride&&state.lower.length){
   // Counter the belt slope, with a slight uphill trunk lean.
   const forward=target.slice()
   forward[3]+=1.25*Math.atan(p.incline/100)
   advancePose(phase,motionPrefs,forward,dt,pose,poseV,transition)
 }else advancePose(phase,motionPrefs,target,dt,pose,poseV,transition)
 if(state.lower.length){
   advanceLegs(legs,motionPrefs,phase,dt,hipDrive,transition)
   seat=0
   if(p.mode==='sit'){
     // The contact plane and visible seat share pelvis-local coordinates.
     hipDrive.pitch=-pose[3]
     hipDrive.seatZ=-28-pose[2]
     seat=-82.6-pose[1]
   }
 }
 setPose(spinePose(pose,poses.current(),p),controller.turn.advance(dt))
}
function setPose(a,turn=controller.turn.current,prefs=p){
 positionRig(root,scene.pelvis,a,turn,prefs,hipDrive)
}
function tick(dt,contacts){
 motion(dt)
 const inertia=torsoFrame.sample(root.matrix,dt,p)
 if(!linked&&p.mode==='gyro')phone.applyAcceleration(inertia,p.shakeGain)
 if(state.lower.length){
   hipInertia=hipFrame.sample(hipMatrix.multiplyMatrices(root.matrix,scene.pelvis.matrix),dt,p)
   if(!linked&&p.mode==='gyro')phone.applyAcceleration(hipInertia,p.shakeGain)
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
   state.lower.forEach((body,b)=>simulate(body,b,hip,hipParameters(p,legs[b],seat,hipDrive,b),true))
   contactHips(state.lower)
   dynamics.step(dt,p,inertia,hipInertia,legs,state.lower)
 }
 time+=dt
 samples.push({t:time,data,hip})
 if(samples.length>1100)samples.splice(0,100)
}
function snapshot(){
 return {...Object.fromEntries(visualKeys.map(k=>[k,p[k]])),region:p.region,secondaryPose:dynamics.x.slice(),
   time,phase,q:poses.current(false),sway:p.sway,beltSpeed:p.beltSpeed,incline:p.incline,stature:p.stature,breadth:p.breadth,reach:p.reach,breath:p.breath,heelHeight:p.heelHeight,hipDrive:{...hipDrive,load:hipDrive.load.slice()},legs:legs.slice(),seat,bottom:p.bottom,bottomTint:p.bottomTint,bottomFolds:p.bottomFolds,bottomTight:p.bottomTight,
   tilt:p.tilt,hipTurn:p.hipTurn,hipRoll:p.hipRoll,finish:p.finish,swing:swing.slice(),pose:pose.slice(),turn:controller.turn.current.clone(),contact:controller.snapshot(),
   bodies:[...state.bodies,...state.lower].map(b=>({x:Float32Array.from(b.x),force:b.force})),sample:samples.at(-1),
   fit:p.fit,peeled:p.peeled,action:controller.pull?.action?{...controller.pull.action}:null,
   cloth:p.cloth,garment:p.garment,tint:p.tint,pasties:p.pasties,patchSize:p.patchSize,patchTint:p.patchTint,
   censor:p.censor,nippleDiameter:p.nippleDiameter,nippleHeight:p.nippleHeight,areolaDiameter:p.areolaDiameter,nippleTint:p.nippleTint,areolaTint:p.areolaTint,
   taut:p.taut,folds:p.folds,elastic:p.elastic,mode:p.mode,freq:p.freq,speed:p.speed,amplitude:p.amplitude}
}
function showFrame(f){
 time=f.time;Object.assign(hipDrive,f.hipDrive,{load:f.hipDrive.load.slice()});legs.splice(0,2,...f.legs);seat=f.seat;setPose(spinePose(f.pose,f.q,f),f.turn,f)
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
function lockSettings(value){
 $('region').disabled=value
 for(const section of $('settings').children)if(section.id!=='output')section.inert=value
}
function exitReplay(){
 if(!state.replay)return
 state.replay=false;showFrame(savedLive)
 scene.clothing.reset()
 resumeFabric=savedLive.fabric
 savedLive=null
 $('replay').classList.remove('selected');$('record').disabled=false
 lockSettings(false)
}
function reset(keepMotion=false){
 exitReplay();stopRecord()
 resumeFabric=null
 scene.clothing.reset()
 controller.clear()
 if(!keepMotion){
   Object.assign(hipDrive,newHipDrive());legs.fill(0);seat=0
   controller.pose.fill(0)
   controller.turn.reset()
   pose.fill(0);poseV.fill(0);setPose(pose)
   time=phase=0
   transition.mode=null
 }
 credit=0;samples=[]
 dynamics.reset();swing.fill(0);swingRate.fill(0)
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
 if(switched){restoreHD();$('camera').value='default';scene.viewpoint('default')}

}
let worker,pending,revision=0,workerFailed=false
function rebuild(keepMotion=false){
 revision++
 frames=[];exitReplay()
 state.bodies=[-1,1].map(s=>new Tissue(p,s))
 scene.rebuild(state.bodies,undefined,p.region==='full',compactSurface(display.quality,p.region,1,1))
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
       if(!job||job.revision!==revision)return
       if(data.failed){worker.onerror();return}
       const next=job.params.lower?hipBodies(job.params):[-1,1].map(side=>new Tissue(job.params,side))
       next.forEach((b,i)=>{
         const previous=(job.params.lower?state.lower:state.bodies)[i]
         b.x.set(data.settled[i])
         if(playing&&previous.count===b.count){
           b.vel.set(previous.vel)
           b.slide.set(previous.slide);b.slideSpeed.set(previous.slideSpeed)
           if(b.layers){
             b.layers.x.set(previous.layers.x);b.layers.v.set(previous.layers.v)
           }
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
 if(key==='mode'||(key==='region'&&!recording))poses.close(key==='region')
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
const panels=ui(p,change,values=>{poses.close(false);exitReplay();Object.assign(p,{fit:0,peeled:0},values);rebuild()},phone)
const restoreHD=graphics(p,display,scene,controller,panels,notice,peer)
let prior
const poses=editor(scene,peer,{
 pause,
 enter(){
   if(recording||linked){notice('Stop recording or unlink motion first');return false}
   prior={mode:p.mode,freq:p.freq,playing}
   p.mode='rest'
   reset();pause(true);panels.sync()
   return true
 },
 leave(restore){
   if(restore){p.mode=prior.mode;p.freq=prior.freq;panels.sync()}
   pause(!prior.playing);setPose(pose)
   torsoFrame.reset();hipFrame.reset()
 }
})
function motionSnapshot(current,q){
 return {
   time,phase:current.phase??phase,q:q&&{...q,editing:false},turn:(current.turn??controller.turn.current).clone(),
   pose:(current.pose??pose).slice(),lower:!!state.lower.length,legs:legs.slice(),seat,
   hipDrive:{...hipDrive,load:hipDrive.load.slice()},
   motion:Object.fromEntries(motionFields.map(k=>[k,current[k]]))
 }
}
function applyMotion(s){
 phase=s.phase;pose.set(s.pose)
 if(s.lower){
   Object.assign(hipDrive,s.hipDrive,{load:s.hipDrive.load.slice()})
   legs.splice(0,2,...s.legs);seat=s.seat
 }else if(state.lower.length){
   advanceLegs(legs,gait({...p,...s.motion}),phase,1/p.hz,hipDrive)
   seat=0
 }
 setPose(spinePose(pose,s.q,p),s.turn)
}
const compare=comparison(panels,()=>({...p,censor:true}),s=>{
 if(!!linked!==!!s){
   if(s){exitReplay();stopRecord();controller.clear()}
   else{transition.mode=null;poseV.fill(0)}
   torsoFrame.reset();hipFrame.reset();credit=0
   document.body.classList.toggle('linked',!!s)
   $('settingsB').textContent=s?'B · Synced':'B · Settings'
 }
 linked=s
},frame)
const capture=peer?null:video(compare)
rebuild()
if(!peer&&shared!==undefined)notice(shared?'Shared configuration loaded':'Invalid configuration link · Defaults loaded')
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
const overlays=['wire','heat','vectors','paths']
for(const key of ['surface',...overlays])$(key).onclick=()=>{
 if(key==='surface')overlays.forEach(k=>display[k]=false)
 else display[key]=!display[key]
 for(const k of overlays)$(k).classList.toggle('selected',display[k])
 $('surface').classList.toggle('selected',!overlays.some(k=>display[k]))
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
 lockSettings(true);$('record').disabled=true;$('replay').classList.add('selected')
 showFrame(frames[0]);pause(false);notice('Replaying · Press again to exit')
}
window.onkeydown=e=>{
 if(e.key==='Escape'&&!$('modal').open){controller.clear();return}
 if(linked||$('modal').open||['INPUT','SELECT'].includes(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.code==='Period')$('step').click()
 if(e.code==='KeyR')reset()
 if(e.code==='KeyF')$('focus').click()
 if(/^[1-8]$/.test(e.key))document.querySelectorAll('[data-tool]')[+e.key-1].click()
}
function advance(dt){
 tick(dt,controller.contacts(dt))
 if(compare.syncing())substeps.push(motionSnapshot(p,poses.current()))
 if(recording&&time-frames.at(-1).time>=1/60-.00001){
   frames.push(snapshot())
   if(time-recordTime>=30){stopRecord();notice('Recorded 30 s')}
 }
}
const budget=renderBudget(matchMedia('(pointer:coarse)').matches)
let quality=1,automatic=1,lastView=''
let last=performance.now(),stats=last,count=0,chartAt=-1,work=0
function frame(now){
 const start=performance.now()
 const view=[p.region,display.hd,display.quality,p.locationSet,p.shadows,p.mirror,!!p.aperture,!!p.occlusion].join('/')
 if(lastView!==view){
   lastView=view;budget.reset();automatic=1;count=0;stats=now;work=0
 }
 const nextQuality=pixelScale(display.quality,automatic)
 if(quality!==nextQuality){quality=nextQuality;scene.quality(quality)}
 const elapsed=Math.max(0,Math.min(state.lower.length?.042:.075,(now-last)/1000));last=now
 if(region!==p.region||(lowerDirty&&now>=lowerDirty)){
   if(region!==p.region)rebuild()
   else requestSurface(true)
 }
 if(changed&&now>=changed)requestSurface()
 if(!state.replay&&!playing)controller.contacts()
 if(linked){
   const dt=1/p.hz
   if(time>linked.time||linked.time-time>.12){
     time=linked.time;torsoFrame.reset();hipFrame.reset();samples=[]
   }
   while(time+dt<=linked.time+1e-7)tick(dt,controller.contacts(dt))
   applyMotion(linked)
 }else if(playing){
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
 const current=linked?{...p,...linked.motion}:state.replay?{...p,...frames[index],censor:p.censor||frames[index].censor}:p
 const q=linked?linked.q:state.replay?current.q:poses.current()
 const a=spinePose(current.pose??pose,q,current)
 if(!state.replay&&!linked){
   poses.refresh()
   if(q||current.region==='full')setPose(a)
 }
 scene.paths(display.paths,state.replay?frames:samples,state.replay?index:samples.length-1,time)
 display.lockMesh=recording||frames.length>0||state.replay
 scene.draw(current,display,controller.pads,state.replay?current.swing:swing,time,drive,controller.pull,state.replay?current.fabric:resumeFabric,clothInertia,current.legs||legs,current.seat??seat,hipInertia,hipDrive,current.phase??phase,a,q,current.secondaryPose||dynamics.x)
 work+=performance.now()-start
 compare.render(()=>({...motionSnapshot(current,q),steps:substeps}))
 substeps.length=0
 capture?.()
 resumeFabric=null
 if(frames.length&&!state.replay&&frames.at(-1).fabric===undefined){
   const fabric=scene.clothing.snapshot()
   for(let i=frames.length-1;i>=0&&frames[i].fabric===undefined;i--)frames[i].fabric=fabric
 }
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 $('timer').textContent=pad(time/60)+':'+pad(time%60)+'.'+pad(time*100%100)
 if(now-chartAt>40&&!$('chart').hidden&&!$('chart').classList.contains('mini')){
   plot(state.replay?frames.slice(0,index+1).map(f=>f.sample).filter(Boolean):samples,time)
   chartAt=now
 }
 if(++count&&now-stats>800){
   const fps=count*1000/(now-stats)
   $('fps').textContent=Math.round(fps)+' FPS'
   automatic=budget.sample(fps)
   const canvas=$('view')
   $('renderStats').textContent=Math.round(fps)+' FPS · '+canvas.width+' × '+canvas.height+' · target '+budget.target+(kernels?' · WASM':' · JS')
   const gpu=scene.timer.ms
   $('timeStats').textContent='CPU '+(work/count).toFixed(1)+' ms · GPU '+(gpu===null?'n/a':gpu.toFixed(1)+' ms')
   count=0;stats=now;work=0
 }
 if(!peer)requestAnimationFrame(frame)
}
if(!peer)requestAnimationFrame(frame)
