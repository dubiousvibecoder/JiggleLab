import {pixelRatio,compactSurface,gpuTimer} from './renderBudget.js'
import {athlete} from './athlete.js'
import * as T from 'three'
import {rooms} from './rooms.js'
import {lens} from './lens.js'
import {contour,proportions} from './appearance.js'
import {poseHandles} from './handles.js'
import {lights,floorEffects} from './stage.js'
import {character} from './character.js'
import {combined} from './settings.js'
import {gait} from './performance.js'
import {prepareSurface} from './sculpt.js'
import {skeleton,stairStep} from './skeleton.js'
import {articulatedRig} from './footwear.js'
import {hipSurface,bendLegs} from './hips.js'
import {lowerClothing} from './lowerCloth.js'
import {createSculpture} from './sculpt.js'
import {clamp} from './physics.js'
import {layers,setTint} from './layers.js'
import {outfit} from './wardrobe.js'
import {covered} from './fasteners.js'
const V=T.Vector3
const material=new T.ShaderMaterial({
 uniforms:{lightDir:{value:new V()},lightColor:{value:new V()},ambient:{value:1},baseTint:{value:new V()},covered:{value:new T.Vector2()},anatomy:{value:new V()},nippleTint:{value:new V()},areolaTint:{value:new V()},
   tint:{value:new V()},heat:{value:0},cloth:{value:0},stiffness:{value:1},hem:{value:-3.6},apex:{value:[new V(),new V()]}},
 vertexShader:`
 attribute vec3 original;
 attribute float strain;
 uniform vec3 apex[2];
 uniform vec3 anatomy;
 uniform vec2 covered;
 varying vec3 localP,N,V;
 varying float stress;
 void main(){
   localP=original; N=normalMatrix*normal;
   vec3 delta=original-(original.x>0.?apex[1]:apex[0]);
   float r2=dot(delta,delta);
   vec3 vertex=position;
   if(anatomy.x>0. && r2<6.25 && (original.x>0.?covered.y:covered.x)<.5){
     // Two smooth relief scales, in cm. The detail follows the moving normal.
     float width=pow(anatomy.x,4.);
     float dome=.24*anatomy.y*exp(-r2/1.45);
     float tip=.76*anatomy.y*exp(-r2*r2/width);
     vertex+=normal*(dome+tip);
     vec3 tangent=delta-normal*dot(normal,delta);
     N=normalMatrix*(normal+tangent*(2.*dome/1.45+4.*r2*tip/width));
   }
   vec4 p=modelViewMatrix*vec4(vertex,1.);
   V=-p.xyz;stress=strain;gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`
 varying vec3 localP,N,V;
 varying float stress;
 uniform float heat,stiffness;uniform vec3 baseTint;
 uniform vec3 anatomy,nippleTint,areolaTint,lightDir,lightColor;
 uniform float ambient;
 uniform vec3 apex[2];
 float sq(float a){return a*a;}
 vec3 spectrum(float v){
   vec3 c=mix(vec3(.16,.29,.6),vec3(.14,.9,.84),smoothstep(.0,.35,v));
   c=mix(c,vec3(1.,.81,.28),smoothstep(.35,.72,v));
   return mix(c,vec3(.98,.16,.24),smoothstep(.72,1.,v));
 }
 void main(){
   vec3 n=normalize(N),v=normalize(V),p=localP;
   vec3 key=lightDir,fill=normalize(vec3(.62,.42,.51));
   float x=abs(p.x),y=p.y,z=p.z;
   float diff=max(0.,dot(n,key)*.73+.27);
   float second=max(0.,dot(n,fill));
   float rim=pow(1.-max(0.,dot(n,v)),3.);
   float edge1=pow(max(0.,dot(n,normalize(vec3(-1.,.24,-.4)))),2.);
   float edge2=pow(max(0.,dot(n,normalize(vec3(1.,.32,-.53)))),2.);
   vec3 base=baseTint;
   if(heat<.5 && anatomy.z>0.){
      float radius=distance(p,p.x>0.?apex[1]:apex[0]);
      base=mix(base,areolaTint,1.-smoothstep(.84*anatomy.z,anatomy.z,radius));
      base=mix(base,nippleTint,1.-smoothstep(.73*anatomy.x,1.19*anatomy.x,radius));
   }
   vec3 color=base*(ambient*(vec3(.21,.24,.32)+second*vec3(.21,.2,.21))+lightColor*diff*vec3(.76,.75,.71));
   color+=vec3(.09,.105,.12)*pow(max(0.,dot(n,normalize(key+v))),19.);
   color+=vec3(.08,.12,.18)*pow(second,10.);
   color+=vec3(.15,.49,.52)*edge1+vec3(.36,.37,.59)*edge2;
   color+=rim*mix(vec3(.2,.43,.45),vec3(.29,.28,.46),smoothstep(-.4,.4,n.x));
   float ao=1.-.19*exp(-sq(x/3.2)-sq((y-6.)/6.))*smoothstep(4.,10.,z);
   ao-=.19*exp(-sq((x-15.)/2.)-sq((y-11.)/6.));
   // Suppress studio rim light inside the shaded intergluteal cleft.
   ao-=.42*exp(-sq(x/2.2)-sq((y+38.)/9.))*smoothstep(7.,12.,-z);
   color*=ao;
   if(heat>.5)color=mix(color*.59,spectrum(stress*stiffness)*(.54+.46*diff),smoothstep(.001,.063,stress));
   gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
   #include <colorspace_fragment>
 }`
})

function platform(){
 const group=new T.Group()
 for(const [r,opacity] of [[23,.34],[24,.11],[29,.18],[35,.075]]){
   const points=[]
   for(let i=0;i<200;i++)points.push(new V(r*Math.cos(i*Math.PI/100),-32,r*Math.sin(i*Math.PI/100)))
   group.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x75baae,transparent:true,opacity})))
 }
 const marks=[]
 for(let i=0;i<120;i++){
   const a=i*Math.PI/60
   for(const r of [25,i%10===0?27:25.65])marks.push(new V(r*Math.cos(a),-32,r*Math.sin(a)))
 }
 group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(marks),new T.LineBasicMaterial({color:0x85c9c2,transparent:true,opacity:.38})))
 return group
}
export function studio(canvas,axes){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 const timer=gpuTimer(renderer.getContext())
 const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(26,1,1,2000)
 const pelvis=new T.Group(),inversePelvis=new T.Matrix4()
 root.add(pelvis)
 const base=platform(),upper=layers(root,material.uniforms),bottom=lowerClothing(pelvis)
 const clothing={reset(){upper.reset();bottom.reset()},snapshot(live){return {top:upper.snapshot(live),bottom:bottom.snapshot(live)}}}
 const hips=new T.Mesh(new T.BufferGeometry(),material)
 const cage=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x64ffe1,transparent:true,opacity:.59,depthTest:false}))
 cage.renderOrder=1
 const seatMesh=new T.Mesh(new T.BoxGeometry(49,3,46),new T.MeshStandardMaterial({color:0x305868,roughness:.6}))
 pelvis.add(hips,cage,seatMesh)
 hips.visible=cage.visible=seatMesh.visible=false
 let lower,glutes=[],region='breasts',compact=false,previousMode
 let torsoSurface,legSurface
 function replaceSurfaces(next){
   compact=next
   clothing.reset()
   mesh.geometry.dispose()
   model=createSculpture(bodies,torsoSurface,region==='full',compact)
   mesh.geometry=model.geo
   crop()
   if(lower){
     hips.geometry.dispose()
     lower=createSculpture(glutes,legSurface,false,compact)
     hips.geometry=lower.geo
     lower.geo.boundingSphere.radius=105
   }
 }
 function crop(){
   if(!combined(region))return
   const indices=model.geo.index.array,y=model.geo.attributes.original
   const kept=[]
   for(let i=0;i<indices.length;i+=3){
     if(y.getY(indices[i])>=-15.6||y.getY(indices[i+1])>=-15.6||y.getY(indices[i+2])>=-15.6)kept.push(indices[i],indices[i+1],indices[i+2])
   }
   model.geo.setIndex(kept)
 }
 function setLower(next,p,surface){
   bottom.reset()
   region=p.region;glutes=next
   skeletonView.center.visible=!!next.length
   skeletonView.helper.visible=false
   mesh.visible=region!=='butt'
   if(!surface)crop()
   hips.geometry.dispose()
   hips.visible=!!next.length
   legSurface=next.length?(surface||hipSurface(p,next,true)):null
   lower=legSurface?createSculpture(next,legSurface,false,compact):null
   if(lower){
     hips.geometry=lower.geo
     bindWire(cage,glutes)
     lower.geo.boundingSphere.radius=105
   }
   if(surface)return
   framing=region==='full'?3.1:region==='both'?2.55:region==='butt'?1.9:1
   center=region==='full'?-39:region==='both'?-50:region==='butt'?-73:0
 }
 const skeletonView=articulatedRig(pelvis)
 const ground=new T.Group()
 ground.matrixAutoUpdate=false
 const tread=new T.BoxGeometry(48,1.5,28)
 const steps=Array.from({length:4},()=>{
   const plate=new T.Mesh(tread,new T.MeshStandardMaterial({
     color:0x305868,transparent:true,depthWrite:false,roughness:.62
   }))
   ground.add(plate)
   return plate
 })
 ground.add(base)
 const setLights=lights(scene,renderer),effects=floorEffects(ground)
 const room=rooms(ground),render=lens(renderer)
 const stage=new T.Group()
 stage.add(root)
 scene.add(stage,ground,skeletonView.helper)
 let avatar,hd
 async function installHD(bytes){
   hd=await athlete(bytes)
   hd.group.visible=false
   root.add(hd.group)
 }

 const mesh=new T.Mesh(new T.BufferGeometry(),material)
 root.add(mesh)
 const arrows=[0xb394ff,0x55e5c7,0xb394ff,0x55e5c7].map((color,i)=>{
   const arrow=new T.ArrowHelper(new V(0,1,0),new V(),7,color)
   ;(i<2?root:pelvis).add(arrow);return arrow
 })
 const wire=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x64ffe1,transparent:true,opacity:.59,depthTest:false}))
 wire.renderOrder=1
 root.add(wire)
 let yaw,pitch,distance,model,bodies,framing=1,center=0,portrait=false,reach=0
 const aim=new V()
 function viewpoint(name){
   portrait=name==='portrait'
   ;[yaw,pitch]=({portrait:[.18,.035],default:[region==='butt'?2.86:region==='both'?2.32:region==='full'?.41:.32,.115],front:[0,0],side:[Math.PI/2,0],back:[Math.PI,0],top:[0,1.54]})[name]
   distance=1
   cameraUpdate()
 }
 function cameraUpdate(){
   const room=clamp(1-114/Math.max(canvas.clientHeight,1),.52,.8)
   // On a phone, extended arms in profile can reach behind the tool strip.
   // Fit the whole gesture once per mode, without following individual steps.
   const profile=reach*Math.sin(yaw)**2*clamp((.95-camera.aspect)/.36,0,1)
   if(portrait)aim.set(0,36,0).applyMatrix4(root.matrixWorld)
   else aim.set(0,-2.6+center,profile*20)
   const r=(portrait?Math.max(124,84/camera.aspect):Math.max(178*framing*.8/room,(137+252*profile)/camera.aspect))*distance
   camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r).add(aim)
   camera.lookAt(aim)
   camera.updateMatrixWorld()
   drawAxes()
 }
 function drawAxes(){
   const ctx=axes.getContext('2d')
   ctx.clearRect(0,0,176,176)
   const points=[[1,0,0,'#ed8495','X'],[0,1,0,'#62dfc6','Y'],[0,0,1,'#83aefa','Z']].map(([x,y,z,color,label])=>({dir:new V(x,y,z).transformDirection(camera.matrixWorldInverse),color,label}))
   for(const {dir:d,color,label} of points.sort((a,b)=>a.dir.z-b.dir.z)){
     const x=88+d.x*57,y=88-d.y*57
     ctx.beginPath();ctx.moveTo(88-d.x*35,88+d.y*35);ctx.lineTo(x,y)
     ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
     ctx.beginPath();ctx.arc(x,y,14,0,7);ctx.fillStyle=color;ctx.fill()
     ctx.fillStyle='#13202c';ctx.font='bold 18px Arial';ctx.textAlign='center';ctx.fillText(label,x,y+6)
   }
 }
 let quality=1
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const ratio=pixelRatio(w,h,devicePixelRatio,matchMedia('(pointer:coarse)').matches,quality)
   renderer.setDrawingBufferSize(w,h,ratio)
   camera.aspect=w/h;camera.updateProjectionMatrix();cameraUpdate()
 }
 viewpoint('default')
 new ResizeObserver(resize).observe(canvas);resize()
 function rebuild(next,surface,full=region==='full',light=compact){
   compact=light
   upper.reset()
   bodies=next
   torsoSurface=surface||prepareSurface(next,full,true)
   model=createSculpture(next,torsoSurface,full,compact)
   bodies.forEach((b,i)=>material.uniforms.apex.value[i].fromArray(b.rest,b.tip))
   // Keep the band below the rest surface, including on low-set, fuller shapes.
   let hem=-3.6
   for(const b of bodies)for(let i=1;i<b.rest.length;i+=3)hem=Math.min(hem,b.rest[i]-2.35)
   material.uniforms.hem.value=hem
   mesh.geometry.dispose();mesh.geometry=model.geo
   if(surface)crop()
   bindWire(wire,bodies)
 }
 function bindWire(wire,bodies){
   wire.geometry.dispose();wire.geometry=new T.BufferGeometry()
   const ids=[]
   for(let b=0;b<2;b++){
     const {edges,count}=bodies[b]
     for(let i=0;i<edges.length;i+=5)ids.push(b*count+edges[i]/3,b*count+edges[i+1]/3)
   }
   wire.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(bodies[0].x.length*2),3))
   wire.geometry.setIndex(ids);wire.frustumCulled=false
 }
 function draw(p,display,pads,swing,time,drive,pull,replay,inertia,legs,seat,hipInertia,hipDrive,phase,pose,q,secondary){
   const full=region==='full'
   p=gait(p)
   setLights(p,material.uniforms,camera)
   const detailed=!!(full&&hd&&display.hd&&!display.heat&&!display.wire)
   // A fitted garment keeps its topology through drags, recording and replay.
   // Auto may change resolution freely, but never refits a garment mid-stride.
   const dressed=p.cloth||p.pasties||p.bottom!=='none'
   if(!detailed&&!display.lockMesh&&!pull&&!pads.length){
     const change=!dressed||previousMode!==display.quality
     const light=compactSurface(display.quality,region,distance,quality,compact)
     if(change&&light!==compact)replaceSurfaces(light)
     previousMode=display.quality
   }
   if(full&&!detailed&&!avatar)avatar=character(root)
   if(avatar)avatar.body.visible=full&&!detailed
   if(hd){
     if(detailed&&!hd.group.visible)clothing.reset()
     hd.group.visible=detailed
     mesh.visible=region!=='butt'&&!detailed
     hips.visible=!!lower&&!detailed
   }
   const shape=full?proportions(p):null
   let arms=full&&!detailed?avatar.update(p,pose,phase,time,q,shape,secondary):null
   const scale=full?p.stature/185:1
   stage.scale.set(scale*(full?p.breadth/100:1),scale,scale)
   stage.rotation.x=p.beltStride&&lower?-Math.atan(p.incline/100):0
   stage.updateMatrixWorld(true)
   const extension=full&&['squat','bend','jump'].includes(p.mode)?Math.max(1,scale*p.reach/100):0
   if(portrait||extension!==reach){
     reach=extension
     cameraUpdate()
   }
   const item=mesh.visible?outfit(p):null
   const range=p.mode==='jump' ? Math.min(1,1/(.8*p.freq*p.speed))**2*p.amplitude/100 : 0
   const rig=lower?skeleton(p,phase,pose,pelvis.matrix,hipDrive,q):null
   if(detailed)arms=hd.update(p,pose,phase,time,q,shape,secondary,rig,pelvis.matrix,bodies,glutes,display.quality==='fine')
   const target=(full?3.1*Math.max(1,scale):lower?(mesh.visible?2.55:1.9):item?.skirt?1.29:1)+.54*range
   const offset=full?-39*scale:lower?(mesh.visible?-50:-73):item?.skirt?-6.5:0
   if(Math.abs(framing-target)>.001||Math.abs(center-offset)>.01){
     center+=.18*(offset-center)
     framing+=.18*(target-framing)

     cameraUpdate()
   }
   if(rig){
     ground.matrix.multiplyMatrices(pelvis.matrixWorld,rig.local)
     skeletonView.update(rig,display.wire,mesh.visible||detailed,arms)
   }else ground.matrix.identity()
   ground.matrixWorldNeedsUpdate=true
   const ascending=rig&&p.mode==='stairs'&&p.amplitude>0
   effects(p,rig,phase)
   room(p,rig,camera)
   base.visible=!ascending&&!(rig&&p.beltStride)&&(!full||p.locationSet==='none')
   for(const [i,plate] of steps.entries()){
     plate.visible=!!ascending
     if(!ascending)continue
     // Each tread follows the same belt as its supporting foot. Fade
     // unused treads before recycling them at the top of the flight.
     const amp=Math.min(1.35,p.amplitude/100)
     const t=(phase/(4*Math.PI)+1-.36)%.5+(i-2)*.5
     const step=stairStep(t,amp)
     plate.position.set(0,rig.floor+step.y-.75,step.z+10)
     plate.scale.z=amp
     plate.material.opacity=.84*clamp(Math.min((t+1)*2,(1-t)*3),0,1)*Math.min(1,amp*2)
   }
   base.position.y=rig?rig.floor+32:-22*range+2.5*center
   base.scale.set(rig?1.55:1,1,rig?1.55:1)
   const u=material.uniforms
   u.baseTint.value.fromArray(({jade:[.38,.82,.73],graphite:[.34,.38,.48],clay:[.85,.51,.43]})[p.finish]||[.71,.765,.83])
   u.heat.value=+display.heat;u.cloth.value=item?.id||0;
   if(item)setTint(u.tint.value,p.tint)
   if(p.censor)u.anatomy.value.set(0,0,0)
   else{
     u.covered.value.set(+covered(p,-1),+covered(p,1))
     u.anatomy.value.set(p.nippleDiameter/20,p.nippleHeight/10,p.areolaDiameter/20)
     setTint(u.nippleTint.value,p.nippleTint)
     setTint(u.areolaTint.value,p.areolaTint)
   }
   u.stiffness.value=.9+p.elastic*.024
   wire.visible=display.wire&&mesh.visible
   if(!detailed)hips.material=mesh.material=full&&!display.heat?avatar.skin:material
   material.transparent=wire.visible
   for(let i=0;i<2;i++){
     const {tip,x,force}=bodies[i],arrow=arrows[i]
     arrow.visible=display.vectors&&(mesh.visible||detailed)
     if(arrow.visible){
       arrow.position.fromArray(x,tip);arrow.position.z+=1.7
       const v=new V(...force)
       arrow.setLength(clamp(v.length()*1.6,2,14),1.5,.9)
       arrow.setDirection(v.normalize())
     }
     if(display.wire){
       const attr=wire.geometry.attributes.position
       attr.array.set(x,i*x.length);attr.needsUpdate=true
     }
   }
   if(full&&!detailed)model.geo.attributes.position.array.set(model.geo.attributes.original.array)
   if(mesh.visible)model.update(display.heat,pads,full?(pos,rest)=>{
     avatar.breathe(pos,rest)
     contour(pos,rest,shape,secondary,false)
   }:null)
   if(!detailed)upper.update(model.geo,item,mesh.visible?p:{...p,pasties:''},swing,time,drive,pull?.removal?.lower?null:pull,replay?.top,inertia)
   cage.visible=!!lower&&display.wire
   if(cage.visible){
     const attr=cage.geometry.attributes.position
     glutes.forEach((b,i)=>attr.array.set(b.x,i*b.x.length))
     attr.needsUpdate=true
   }
   seatMesh.visible=!!lower&&!!seat
   if(seat)seatMesh.position.set(0,seat-1.5,hipDrive.seatZ)
   for(let i=0;i<2;i++){
     const arrow=arrows[i+2]
     arrow.visible=!!lower&&display.vectors
     if(arrow.visible){
       const b=glutes[i],v=new V(...b.force)
       arrow.position.copy(b.marker());arrow.position.z-=1.6
       arrow.setLength(clamp(v.length()*1.6,2,14),1.5,.9)
       arrow.setDirection(v.normalize())
     }
   }
   if(lower&&!detailed){
     lower.geo.attributes.position.array.set(lower.geo.attributes.original.array)
     const inverse=mesh.visible?inversePelvis.copy(pelvis.matrix).invert().elements:null
     lower.update(display.heat,pads,(pos,rest)=>{
       contour(pos,rest,shape,secondary,true,legs)
       bendLegs(pos,rest,legs,seat,inverse,hipDrive.spread,hipDrive.bank,hipDrive.narrow,hipDrive.seatZ,rig)
     })
     bottom.update(lower.geo,p,time,hipInertia?.drive||drive,pull,replay?.bottom,hipInertia,display.heat)
   }
   handles.update(arms,rig,q)
   if(renderer.shadowMap.enabled)root.traverseVisible(m=>{
     if(m.isMesh&&m.material.depthTest){
       m.castShadow=true
       m.receiveShadow=!!m.material.isMeshStandardMaterial
     }
   })
   const sample=timer.begin(performance.now())
   render(scene,camera,p,aim)
   if(sample)timer.end()
 }
 // Plot a rolling second of torso-relative surface displacement in 3D.
 const trails=arrows.map((_,i)=>{
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(3*241),3))
   const trail=new T.Line(geo,new T.LineBasicMaterial({color:i%2?0x55e5c7:0xb394ff,transparent:true,depthTest:false}))
   trail.renderOrder=2;trail.frustumCulled=false;(i<2?root:pelvis).add(trail)
   return trail
 })
 function paths(enabled,series,last,now){
   trails.forEach((trail,i)=>{
     const b=i<2?bodies[i]:glutes[i-2]
     trail.visible=enabled&&!!b&&(i>=2||mesh.visible)
     if(trail.visible){
       const local=trail.parent.worldToLocal(camera.position.clone())
       trail.visible=i<2?local.z>-14:local.z<14
     }
     if(!trail.visible)return
     const pos=trail.geometry.attributes.position,origin=b.baseline
     let n=0
     for(let j=last;j>=0&&n<pos.count;j--){
       const sample=series[j].sample??series[j]
       if(sample.t<now-1)break
       const v=sample[i<2?'data':'hip']?.[0]?.[i%2]
       if(v)pos.setXYZ(n++,origin.x+v[0]*.1,origin.y+v[1]*.1,origin.z+v[2]*.1)
     }
     trail.geometry.setDrawRange(0,n)
     pos.needsUpdate=true
   })
 }
 const ray=new T.Raycaster()
 function pick(e){
   const bounds=canvas.getBoundingClientRect()
   ray.setFromCamera({x:(e.clientX-bounds.left)/bounds.width*2-1,y:1-(e.clientY-bounds.top)/bounds.height*2},camera)
   return ray
 }
 function hit(e,fabric=false,details){
   const r=pick(e)
   const result=r.intersectObjects([mesh,hips].filter(m=>m.visible),false)[0]
   if(fabric){
     const cloth=[upper.pick(r,details),bottom.pick(r)].filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]
     if(cloth&&(!result||cloth.distance<=result.distance+.05))return cloth
     return
   }
   if(!result)return
   const point=(result.object===hips?pelvis:root).worldToLocal(result.point),normal=result.normal.normalize()
   return {point,normal,lower:result.object===hips}
 }
 function planePoint(e,origin,lower=false){
   const frame=lower?pelvis:root
   const plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V()),frame.localToWorld(origin.clone()))
   return frame.worldToLocal(pick(e).ray.intersectPlane(plane,new V()))
 }
 const handles=poseHandles(root,ground,pick,camera)
 return {timer,installHD,handles,root,pelvis,mesh,clothing,paths,quality(q){quality=q;resize()},setLower,rebuild,draw,viewpoint,hit,planePoint,cameraRotation:camera.quaternion,
   rotate(dx,dy){yaw-=dx*.009;pitch=clamp(pitch+dy*.009,-1.54,1.54);cameraUpdate()},
   zoom(d){distance=clamp(distance*Math.exp(.001*d),.43,1.75);cameraUpdate()}}
}
