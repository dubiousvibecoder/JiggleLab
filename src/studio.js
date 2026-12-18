import * as T from 'three'
import {createSculpture} from './sculpt.js'
import {clamp} from './physics.js'
import {layers,setTint} from './layers.js'
import {outfit} from './wardrobe.js'
import {covered} from './fasteners.js'
const V=T.Vector3
const material=new T.ShaderMaterial({
 uniforms:{covered:{value:new T.Vector2()},anatomy:{value:new V()},nippleTint:{value:new V()},areolaTint:{value:new V()},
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
 uniform float heat,stiffness;
 uniform vec3 anatomy,nippleTint,areolaTint;
 uniform vec3 apex[2];
 float sq(float a){return a*a;}
 vec3 spectrum(float v){
   vec3 c=mix(vec3(.16,.29,.6),vec3(.14,.9,.84),smoothstep(.0,.35,v));
   c=mix(c,vec3(1.,.81,.28),smoothstep(.35,.72,v));
   return mix(c,vec3(.98,.16,.24),smoothstep(.72,1.,v));
 }
 void main(){
   vec3 n=normalize(N),v=normalize(V),p=localP;
   vec3 key=normalize(vec3(-.53,.87,.53)),fill=normalize(vec3(.62,.42,.51));
   float x=abs(p.x),y=p.y,z=p.z;
   float diff=max(0.,dot(n,key)*.73+.27);
   float second=max(0.,dot(n,fill));
   float rim=pow(1.-max(0.,dot(n,v)),3.);
   float edge1=pow(max(0.,dot(n,normalize(vec3(-1.,.24,-.4)))),2.);
   float edge2=pow(max(0.,dot(n,normalize(vec3(1.,.32,-.53)))),2.);
   vec3 base=vec3(.71,.765,.83);
   if(heat<.5 && anatomy.z>0.){
      float radius=distance(p,p.x>0.?apex[1]:apex[0]);
      base=mix(base,areolaTint,1.-smoothstep(.84*anatomy.z,anatomy.z,radius));
      base=mix(base,nippleTint,1.-smoothstep(.73*anatomy.x,1.19*anatomy.x,radius));
   }
   vec3 color=base*(vec3(.21,.24,.32)+diff*vec3(.76,.75,.71)+second*vec3(.21,.2,.21));
   color+=vec3(.09,.105,.12)*pow(max(0.,dot(n,normalize(key+v))),19.);
   color+=vec3(.08,.12,.18)*pow(second,10.);
   color+=vec3(.15,.49,.52)*edge1+vec3(.36,.37,.59)*edge2;
   color+=rim*mix(vec3(.2,.43,.45),vec3(.29,.28,.46),smoothstep(-.4,.4,n.x));
   float ao=1.-.19*exp(-sq(x/3.2)-sq((y-6.)/6.))*smoothstep(4.,10.,z);
   ao-=.19*exp(-sq((x-15.)/2.)-sq((y-11.)/6.));
   color*=ao;
   if(heat>.5)color=mix(color*.59,spectrum(stress*stiffness)*(.54+.46*diff),smoothstep(.001,.063,stress));
   gl_FragColor=vec4(color,1.);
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
 const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(26,1,1,600)
 const base=platform(),clothing=layers(root,material.uniforms)
 scene.add(root,base)
 const mesh=new T.Mesh(new T.BufferGeometry(),material)
 root.add(mesh)
 const arrows=[0x55e5c7,0xb394ff].map(color=>{
   const arrow=new T.ArrowHelper(new V(0,1,0),new V(),7,color)
   root.add(arrow);return arrow
 })
 const wire=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x64ffe1,transparent:true,opacity:.59,depthTest:false}))
 wire.renderOrder=1
 root.add(wire)
 let yaw,pitch,distance,model,bodies,framing=1,center=0
 function viewpoint(name){
   ;[yaw,pitch]=({default:[.32,.115],front:[0,0],side:[Math.PI/2,0],back:[Math.PI,0],top:[0,1.54]})[name]
   distance=1
   cameraUpdate()
 }
 function cameraUpdate(){
   const room=clamp(1-114/Math.max(canvas.clientHeight,1),.52,.8)
   const r=Math.max(178*framing*.8/room,137/camera.aspect)*distance
   camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r-2.6+center,Math.cos(yaw)*Math.cos(pitch)*r)
   camera.lookAt(0,-2.6+center,0)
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
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.4:1.65))
   renderer.setSize(w,h,false)
   camera.aspect=w/h;camera.updateProjectionMatrix();cameraUpdate()
 }
 viewpoint('default')
 new ResizeObserver(resize).observe(canvas);resize()
 function rebuild(next,surface){
   clothing.reset()
   bodies=next;model=createSculpture(bodies,surface)
   bodies.forEach((b,i)=>material.uniforms.apex.value[i].fromArray(b.rest,b.tip))
   // Keep the band below the rest surface, including on low-set, fuller shapes.
   let hem=-3.6
   for(const b of bodies)for(let i=1;i<b.rest.length;i+=3)hem=Math.min(hem,b.rest[i]-2.35)
   material.uniforms.hem.value=hem
   mesh.geometry.dispose();mesh.geometry=model.geo
   wire.geometry.dispose();wire.geometry=new T.BufferGeometry()
   const ids=[]
   for(let b=0;b<2;b++){
     const {edges,count}=bodies[b]
     for(let i=0;i<edges.length;i+=5)ids.push(b*count+edges[i]/3,b*count+edges[i+1]/3)
   }
   wire.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(bodies[0].x.length*2),3))
   wire.geometry.setIndex(ids);wire.frustumCulled=false
 }
 function draw(p,display,pads,swing,time,drive,pull,replay,inertia){
   const item=outfit(p)
   const range=p.mode==='jump' ? Math.min(1,1/(.8*p.freq*p.speed))**2*p.amplitude/100 : 0
   const target=1+.54*range+(item?.skirt ? .29 : 0)
   const offset=item?.skirt?-6.5:0
   if(Math.abs(framing-target)>.001||Math.abs(center-offset)>.01){
     center+=.18*(offset-center)
     framing+=.18*(target-framing)
     base.position.y=-22*range+2.5*center
     cameraUpdate()
   }
   const u=material.uniforms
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
   wire.visible=display.wire
   mesh.material.transparent=wire.visible
   for(let i=0;i<2;i++){
     const {tip,x,force}=bodies[i],arrow=arrows[i]
     arrow.visible=display.vectors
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
   model.update(display.heat,pads)
   clothing.update(model.geo,item,p,swing,time,drive,pull,replay,inertia)
   renderer.render(scene,camera)
 }
 const ray=new T.Raycaster()
 function pick(e){
   const bounds=canvas.getBoundingClientRect()
   ray.setFromCamera({x:(e.clientX-bounds.left)/bounds.width*2-1,y:1-(e.clientY-bounds.top)/bounds.height*2},camera)
   return ray
 }
 function hit(e,fabric=false,details){
   const r=pick(e)
   const result=r.intersectObject(mesh)[0]
   if(fabric){
     const cloth=clothing.pick(r,details)
     if(cloth&&(!result||cloth.distance<=result.distance+.05))return cloth
     return
   }
   if(!result)return
   const point=root.worldToLocal(result.point),normal=result.normal.normalize()
   return {point,normal}
 }
 function planePoint(e,origin){
   const plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V()),root.localToWorld(origin.clone()))
   return root.worldToLocal(pick(e).ray.intersectPlane(plane,new V()))
 }
 return {root,mesh,clothing,rebuild,draw,viewpoint,hit,planePoint,cameraRotation:camera.quaternion,
   rotate(dx,dy){yaw-=dx*.009;pitch=clamp(pitch+dy*.009,-1.54,1.54);cameraUpdate()},
   zoom(d){distance=clamp(distance*Math.exp(.001*d),.43,1.75);cameraUpdate()}}
}
