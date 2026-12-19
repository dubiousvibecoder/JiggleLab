import * as T from 'three'
import {clamp} from './physics.js'
import {ModelTurn} from './motion.js'
import {TakeOff} from './removal.js'
import {dragPart,hasClasp,hasStraps} from './fasteners.js'
import {outfit} from './wardrobe.js'
import {makeHand,captureGrip,gripContacts,joints} from './hand.js'
const V=T.Vector3
export function controls(studio,canvas,p,state,notice){
 const {root}=studio,pointers=new Map(),latched=[]
 const marker=new T.Mesh(new T.RingGeometry(.95,1,56),new T.MeshBasicMaterial({color:0x64ffe4,side:T.DoubleSide,transparent:true,opacity:.87,depthTest:false}))
 marker.renderOrder=4;marker.visible=false;root.add(marker)
 const rig=makeHand(root),second=makeHand(root)
 let handFrame,pads=[],releasing,pull
 function attach(object,hit){
   const parent=hit?.lower?studio.pelvis:root
   if(object.parent!==parent)parent.add(object)
 }
 function showHand(frame){
   handFrame=frame
   attach(rig.hand,frame)
   attach(second.hand,frame?.other)
   pads=rig.show(frame).concat(second.show(frame?.other||null))
 }
 root.add(new T.HemisphereLight(0xffffff,0x7ca5c6,2.1))
 const light=new T.DirectionalLight(0xffffff,1.9);light.position.set(-1,1,1);root.add(light)
 const pose=[0,0,0,0,0,0]
 const turn=new ModelTurn()
 let tool='orbit',hover
 const isCloth=name=>name==='fabric'||name==='slide'||name==='remove'
 const meter=document.getElementById('removalMeter')
 let removal
 function dragOff(y){
   const progress=removal.drag(y)
   meter.hidden=false
   meter.style.setProperty('--progress',progress*100+'%')
   meter.textContent=progress===1?'Release to take off':'Drag up or down · '+Math.floor(100*progress)+'%'
 }
 function dragDetail(a,e){
   const progress=dragPart(a.action,e.clientX-a.startX,e.clientY-a.startY,canvas.clientHeight)
   if(a.action.kind==='peel'){
     const delta=studio.planePoint(e,a.point).sub(a.point).clampLength(0,p.patchSize*1.7)
     a.action.dx=delta.x
     a.action.dy=delta.y
   }
   const hint={clasp:'Slide sideways',strap:'Drag down or out',peel:'Peel away'}[a.action.kind]
   meter.hidden=false
   meter.style.setProperty('--progress',progress*100+'%')
   meter.textContent=progress===1?'Release to finish':hint+' · '+Math.floor(progress*100)+'%'
 }
 function finishDetail({kind,bit}){
   if(kind==='peel'){
     p.peeled|=bit
     if(p.peeled===3){
       const select=document.getElementById('pasties')
       select.value=''
       select.dispatchEvent(new Event('input',{bubbles:true}))
     }
     notice('Pastie removed')
   }else{
     p.fit|=bit
     notice(kind==='strap'?'Strap slipped off':'Clasp opened')
   }
 }
 const axis=new V(0,0,1)
 const touches=new Map(),lock=document.getElementById('lock')
 let gesture=false
 function pin(value){
   lock.classList.toggle('selected',value)
   lock.setAttribute('aria-pressed',String(value))
 }
 lock.onclick=()=>pin(!lock.classList.contains('selected'))
 document.getElementById('release').onclick=clear
 function clear(){
   removal=null;meter.hidden=true
   touches.clear();gesture=false;pin(false);pull=null
   pointers.clear();latched.length=0;hover=null;marker.visible=false;releasing=null;showHand(null)
 }
 function choose(name){
   clear();tool=name
   const translate=tool==='move'
   document.getElementById('touchActions').hidden=!['hand','grab','press','move','fabric','slide'].includes(tool)
   document.getElementById('lock').hidden=document.getElementById('release').hidden=translate
   for(const button of document.querySelectorAll('[data-z]'))button.hidden=!translate
   canvas.style.cursor=tool==='orbit'?'grab':tool==='move'?'move':'crosshair'
   document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('selected',b.dataset.tool===tool))
   if(isCloth(tool)){
     const worn=(p.region!=='butt'&&p.cloth)||(p.region!=='breasts'&&p.bottom!=='none')
     if(!worn&&!(tool==='remove'&&p.region!=='butt'&&p.pasties)){
       if(!document.body.classList.contains('compact'))document.getElementById('wardrobe').click()
       else if(document.body.dataset.panel!=='clothes')document.querySelector('#dock [data-panel=clothes]').click()
       notice(tool==='remove'?'Choose clothing or pasties first':'Choose a garment first')
     }else if(tool==='remove'){
       const id=p.region==='butt'?0:outfit(p)?.id,hints=['Drag fabric up or down']
       if(hasClasp(id))hints.unshift('Slide gold clasp sideways')
       if(hasStraps(id))hints.push('Drag straps down')
       notice(worn?hints.join(' · '):'Drag either pastie to peel it off')
     }
     else notice(tool==='slide'?'Drag to shift fabric · Release to let it slip':'Drag outward · Adjust lift in Clothing · Use Slide (7) to shift fabric')
     return
   }
   const hints={orbit:'Drag to turn the model · Right-drag to orbit · F resets the view',grab:'Drag to grab · Hold Shift to pin · Esc to release',move:'Drag to move · Shift to rotate · Scroll for depth',press:'Hold to press · Scroll to adjust depth',hand:'Hold to squeeze · Scroll to curl fingers · Shift on release to pin'}
   if(document.body.classList.contains('compact')){
     notice(translate?'Drag to move · Use ± for depth':['hand','press','grab'].includes(tool)?'Tap the pin to hold · × to release':'Use two fingers to orbit and zoom')
     return
   }
   if(tool==='hand'){
     const panel=document.getElementById('curl').closest('details')
     panel.open=true
     panel.scrollIntoView({block:'nearest'})
   }
   if(hints[tool])notice(hints[tool])
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 for(const button of document.querySelectorAll('[data-z]'))button.onclick=()=>{
   if(!state.replay)pose[2]=clamp(pose[2]+Number(button.dataset.z),-20,20)
 }
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   if(e.pointerType==='touch'){
     touches.set(e.pointerId,[e.clientX,e.clientY])
     if((touches.size>1||gesture)&&!(tool==='hand'&&touches.size===2&&pointers.size===1&&studio.hit(e))){
       gesture=true
       if(removal&&!removal.released)removal.release(true)
       meter.hidden=true;pull=null;showHand(null)
       for(const id of touches.keys())pointers.delete(id)
       hover=null
       return
     }
   }
   const cameraOnly=e.button!==0||state.replay||(tool==='orbit'&&state.paused)
   const mode=cameraOnly?'camera':tool
   const entry={mode,x:e.clientX,y:e.clientY,shift:e.shiftKey,depth:0}
   if(isCloth(mode)){
     if(removal||Array.from(pointers.values()).some(a=>a.action))return
     const details=mode==='remove'?p:null
     let hit=studio.hit(e,true,details)
     if(!hit&&details&&e.pointerType==='touch'){
       for(const [x,y] of [[-9,0],[9,0],[0,-9],[0,9]]){
         const near=studio.hit({clientX:e.clientX+x,clientY:e.clientY+y},true,p)
         if(near?.action){hit=near;break}
       }
     }
     if(!hit){notice(details?'Start on fabric or an exposed pastie':'Start on the fabric');return}
     if(state.paused){notice('Resume the simulation to grab fabric');return}
     latched.length=0
     let grip
     if(hit.action){
       entry.startX=e.clientX;entry.startY=e.clientY
       entry.action=hit.action
       document.getElementById('tip').hidden=true
       grip={action:hit.action}
       entry.point=hit.point
       dragDetail(entry,e)
     }else if(mode==='remove'){
       removal=new TakeOff(hit.point,e.clientY,canvas.clientHeight)
       removal.lower=!!hit.lower&&!hit.full
       document.getElementById('tip').hidden=true
       dragOff(e.clientY)
       grip={removal,drape:hit.drape}
     }else grip=hit.drape.grab(hit.index,mode==='slide')
     Object.assign(entry,hit,{grip,at:hit.point.clone(),closure:0})
     hover=null
   }else if(!['move','orbit','camera'].includes(mode)){
     const hit=studio.hit(e)
     if(!hit||(hit.lower?hit.point.z>-5:hit.point.z<6)){
       notice('Start on the soft tissue');return
     }
     const side=Math.sign(hit.point.x)||1,b=(hit.lower?state.lower:state.bodies)[+(side>0)]
     let best=Infinity,index=0
     for(let i=0;i<b.x.length;i+=3){
       if(!b.skin[i]||!b.weight[i])continue
       const dist=hit.point.distanceToSquared(new V().fromArray(b.x,i))
       if(dist<best){best=dist;index=i}
     }
     if(best>36){notice('Try closer to the center of the tissue');return}
     Object.assign(entry,hit,{at:hit.point.clone(),side,anchor:Array.from(b.rest.slice(index,index+3)),offset:new V().fromArray(b.x,index).sub(hit.point)})
   }
   if(mode==='hand'){
     const b=(entry.lower?state.lower:state.bodies)[+(entry.side>0)]
     const rotation=new T.Quaternion().setFromUnitVectors(axis,entry.normal)
     const radius=clamp((b.form.r+b.form.h)*.5,5.7,9.5)
     const grips=captureGrip(b,entry.point,rotation,radius)
     Object.assign(entry,{rotation,radius,grips,slide:b.slide.slice(),closure:0})
     releasing=hover=null
     if(latched.length>=2)latched.shift()
   }
   pointers.set(e.pointerId,entry)
 }
 canvas.onpointermove=e=>{
   if(e.pointerType==='touch'&&gesture){
     if(!touches.has(e.pointerId))return
     const old=touches.get(e.pointerId),next=[e.clientX,e.clientY]
     touches.set(e.pointerId,next)
     if(touches.size===2){
       const other=Array.from(touches.values()).find(x=>x!==next)
       const distance=a=>Math.max(12,Math.hypot(a[0]-other[0],a[1]-other[1]))
       studio.zoom(Math.log(distance(old)/distance(next))/.001)
       studio.rotate((next[0]-old[0])/2,(next[1]-old[1])/2)
       document.getElementById('camera').value='custom'
     }
     return
   }
   if(touches.has(e.pointerId))touches.set(e.pointerId,[e.clientX,e.clientY])
   const a=pointers.get(e.pointerId)
   if(!a){
     if(e.pointerType!=='touch'&&!state.replay&&!['move','orbit'].includes(tool)){
       hover=studio.hit(e,isCloth(tool),tool==='remove'?p:null)
       if(tool==='remove')canvas.style.cursor=hover?.action?'grab':'crosshair'
     }
     return
   }
   const dx=e.clientX-a.x,dy=e.clientY-a.y;a.x=e.clientX;a.y=e.clientY
   if(a.mode==='camera'||a.mode==='orbit')document.getElementById('camera').value='custom'
   if(a.mode==='camera')studio.rotate(dx,dy)
   else if(a.mode==='orbit')turn.drag(dx,dy,studio.cameraRotation)
   else if(a.mode==='move'){
     if(a.shift){
       pose[4]=clamp(pose[4]+dx*.01,-2,2);pose[3]=clamp(pose[3]+dy*.01,-1.5,1.5)
     }else{
       pose[0]=clamp(pose[0]+dx*.09,-24,24);pose[1]=clamp(pose[1]-dy*.09,-20,20)
     }
   }else if(a.action)dragDetail(a,e)
   else if(a.mode==='remove')dragOff(e.clientY)
   else a.at=studio.planePoint(e,a.point,a.lower)
 }
 function up(e){
   touches.delete(e.pointerId)
   if(!touches.size)gesture=false
   const a=pointers.get(e.pointerId)
   const pinned=lock.classList.contains('selected')
   if(a?.action){
     if(e.type==='pointerup'){
       dragDetail(a,e)
       if(a.action.progress===1)finishDetail(a.action)
     }
     meter.hidden=true;pull=null;showHand(null)
   }else if(a?.mode==='remove'){
     if(e.type==='pointerup')dragOff(e.clientY)
     removal.release(e.type!=='pointerup')
     meter.hidden=true
     showHand(null)
   }else if(a?.at&&a.mode!=='hand'&&((a.shift&&a.mode==='grab')||(isCloth(a.mode)&&e.shiftKey)||pinned)&&e.type==='pointerup'){
     if(latched.length>=5)latched.shift()
     latched.push(a)
   }
   if(a?.mode==='hand'){
     if((e.shiftKey||pinned)&&e.type==='pointerup'){
       latched.push(a)
       notice(e.pointerType==='touch'?'Grip pinned · × to release':'Grip pinned · Esc to release')
     }else releasing=a
   }
   pointers.delete(e.pointerId);hover=null
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=up
 canvas.onpointerleave=()=>hover=null
 canvas.onwheel=e=>{
   e.preventDefault()
   const a=Array.from(pointers.values()).find(o=>o.at)
   if(a?.mode==='slide'||a?.mode==='remove')return
   if(a?.mode==='fabric')a.depth=clamp(a.depth+e.deltaY*.012,-10,10)
   else if(a?.mode==='hand'&&!e.shiftKey){
     const input=document.getElementById('curl')
     input.value=clamp(p.curl+Math.sign(e.deltaY)*5,0,100)
     input.dispatchEvent(new Event('input',{bubbles:true}))
   }else if(a)a.depth=clamp(a.depth+e.deltaY*.012,-6,6)
   else if(tool==='move'&&!state.replay)pose[2]=clamp(pose[2]-e.deltaY*.03,-20,20)
   else studio.zoom(e.deltaY)
 }
 function contacts(dt=0){
   const list=[]
   const all=[...latched,...pointers.values()].filter(a=>a.at)
   const target=all.at(-1)||releasing||hover
   pull=null
   if(removal){
     if(removal.advance(dt)){
       const complete=removal.goal!==0,lower=removal.lower
       removal=null
       if(complete){
         const garment=document.getElementById(lower?'bottom':'garment')
         garment.value=lower?'none':''
         garment.dispatchEvent(new Event('input',{bubbles:true}))
         choose(p.pasties?'remove':'orbit')
         notice(p.pasties?'Garment removed · Drag each pastie to peel it off':'Garment removed · Choose another in Clothing')
       }
       return list
     }
     if(removal.released){
       marker.visible=false
       pull={removal}
       return list
     }
   }
   if(isCloth(tool)&&target?.grip){
     marker.visible=false
     const a=target,side=Math.sign(a.point.x)||1
     a.closure=Math.min(1,a.closure+8*dt)
     pull=a.grip
     if(!pull.removal&&!pull.action){
       const delta=a.at.clone().sub(a.point).clampLength(0,9)
       if(pull.sliding)delta.projectOnPlane(a.normal)
       else delta.addScaledVector(a.normal,clamp((a.lower?p.bottomPull:p.pull)+a.depth,0,11)+.3*delta.length())
       delta.clampLength(0,12).multiplyScalar(a.closure).toArray(pull.delta)
     }
     const rotation=new T.Quaternion().setFromUnitVectors(axis,a.normal)
     rotation.multiply(new T.Quaternion().setFromAxisAngle(axis,side*.65))
     const frame={hand:true,lower:a.lower,pinch:true,curl:.82+.18*a.closure,pressure:0,side,radius:7.5,
       rotation:rotation.toArray(),opacity:p.handOpacity/100}
     const fingers=joints(frame)
     const pinch=fingers[0][3].lerp(fingers[4][3],.5).applyQuaternion(rotation)
     const skin=(a.patch?a.drape.geo:a.drape.layer.geo).attributes.position
     frame.point=new V().fromBufferAttribute(skin,a.index).sub(pinch).toArray()
     showHand(frame)
     return list
   }
   marker.visible=!!target&&tool!=='hand'
   if(tool==='hand'&&target){
     const frames=[]
     for(const a of (all.length?all.slice(-2):[target])){
     const side=a.side||Math.sign(a.point.x)||1
     const body=(a.lower?state.lower:state.bodies)[+(side>0)]
     const move=new V()
     if(a.at){
       a.closure=clamp(a.closure+dt*(a===releasing?-7:5),0,1)
       if(a===releasing&&!a.closure){releasing=null;showHand(null);return list}
       move.subVectors(a.at,a.point).clampLength(0,5)
       for(let j=0;j<3;j++)move.setComponent(j,move.getComponent(j)+body.slide[j]-a.slide[j])
     }
     const t=a.closure||0,close=t*t*(3-2*t)
     const curl=close*p.curl/100,pressure=close*p.pressure/100
     const depth=clamp(((a.depth||0)+p.push)*close,-2.5,1.45)
     const point=a.point.clone().add(move).addScaledVector(a.normal,3.2-1.5*close-.78*pressure-depth)
     const rotation=a.rotation||new T.Quaternion().setFromUnitVectors(axis,a.normal)
     frames.push({hand:true,lower:a.lower,point:point.toArray(),rotation:rotation.toArray(),curl,pressure,
       side,radius:a.radius||7.6,opacity:p.handOpacity/100})
     if(a.grips&&curl>0)list.push(...gripContacts(a.grips,side,move.addScaledVector(a.normal,-depth),curl,pressure))
     }
     showHand({...frames[0],other:frames[1]})
     list.push(...pads)
   }else{
     if(handFrame)showHand(null)
     if(target){
       attach(marker,target)
       marker.position.copy(target.at||target.point);marker.scale.setScalar(isCloth(tool)?1.45:p.radius)
       marker.quaternion.setFromUnitVectors(axis,target.normal)
     }
   }
   for(const a of all){
     if(a.mode==='press')list.push({ball:a.at.clone().addScaledVector(a.normal,p.radius-1.5-a.depth-p.push-p.pressure*.025).toArray()})
     if(a.mode==='grab')list.push({side:a.side,anchor:a.anchor,target:a.at.clone().add(a.offset).addScaledVector(a.normal,-a.depth-p.push).toArray()})
   }
   return list
 }
 function snapshot(){
   if(handFrame)return handFrame
   if(marker.visible)return {lower:marker.parent===studio.pelvis,point:marker.position.toArray(),rotation:marker.quaternion.toArray(),radius:p.radius}
 }
 function replay(data){
   marker.visible=!!data&&!data.hand
   showHand(data?.hand?data:null)
   if(marker.visible){
     attach(marker,data)
     marker.position.fromArray(data.point);marker.quaternion.fromArray(data.rotation)
     marker.scale.setScalar(data.radius)
   }
 }
 return {pose,turn,choose,clear,contacts,snapshot,replay,get pads(){return pads},get pull(){return pull}}
}
