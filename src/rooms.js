import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const block=new T.BoxGeometry(),round=new T.SphereGeometry(1,20,14)
const disk=new T.CylinderGeometry(1,1,1,32)
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function solid(parent,geometry,material,x,y,z,a,b,c){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z);m.scale.set(a,b,c)
  m.receiveShadow=material.isMeshStandardMaterial
  parent.add(m)
  return m
}
const box=(g,m,...dims)=>solid(g,block,m,...dims)
const ball=(g,m,...dims)=>solid(g,round,m,...dims)
const cylinder=(g,m,...dims)=>solid(g,disk,m,...dims)
const paint=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const glow=color=>new T.MeshBasicMaterial({color})
function pillow(g,m,x,y,z,w,h,d){
  return solid(g,new RoundedBoxGeometry(w,h,d,3,5),m,x,y,z,1,1,1)
}

function gym(g){
  const black=paint(0x1e2833),bar=paint(0x74899a,.3,.54),steel=paint(0x35434d,.51,.45)
  const glowLine=glow(0x8aeddb),orange=paint(0xe67346),white=glow(0xd8eaf4)
  for(const x of [-310,-210,-110,110,210,310]){
    box(g,steel,x,150,0,5,300,6)
    box(g,glowLine,x,164,3.3,1.5,228,.8)
  }
  for(const y of [10,255,261])box(g,y===255?white:steel,0,y,1,970,2,1)
  // Rack, safety bars, J hooks and Olympic plates.
  const rack=group(g,-162,0,56)
  for(const s of [-1,1]){
    box(rack,steel,s*61,105,0,6,210,8)
    box(rack,black,s*61,4,12,11,8,96)
    box(rack,orange,s*61,132,10,7,6,15)
    box(rack,steel,s*61,62,27,5,5,56)
    for(let j=0;j<3;j++){
      const plate=cylinder(rack,j===2?orange:black,s*(71+j*7),138,11,22-j*3,6,22-j*3)
      plate.rotation.z=Math.PI/2
    }
  }
  box(rack,steel,0,207,0,127,6,8)
  cylinder(rack,bar,0,138,11,1.8,200,1.8).rotation.z=Math.PI/2
  pillow(rack,black,0,46,38,33,11,110)
  for(const z of [8,72])box(rack,steel,0,21,z,9,42,9)
  const weights=group(g,169,0,48)
  for(const s of [-1,1])box(weights,steel,s*75,42,0,6,84,14)
  for(let j=0;j<3;j++){
    const y=16+j*28
    box(weights,steel,0,y,0,158,4,28)
    for(let i=-2;i<=2;i++){
      const x=i*30,r=10-j
      cylinder(weights,bar,x,y+r+1,0,1.6,24,1.6).rotation.z=Math.PI/2
      for(const side of [-1,1])cylinder(weights,black,x+side*9,y+r+1,0,r,8,r).rotation.z=Math.PI/2
    }
  }
  for(const s of [-1,1])box(g,glowLine,s*86,.11,276,1,.12,466)
}

function loft(g){
  const oak=paint(0x976746),frame=paint(0x654c41),paper=paint(0xf3e6d6),fabric=paint(0xb56344)
  const mint=paint(0x4b8179),cushion=paint(0xcfa881)
  const window=glow(0xe1f2f5),skyline=glow(0xafc6cd)
  box(g,window,-125,147,1,221,203,3)
  for(let i=0;i<9;i++){
    const h=30+Math.sin(i*2.5)*17
    box(g,skyline,-221+i*24,46+h/2,3,26,h,1)
  }
  for(const x of [-236,-162,-88,-14])box(g,frame,x,148,5,4,208,8)
  for(const y of [45,179,249])box(g,frame,-125,y,6,228,4,10)
  box(g,oak,-125,43,12,240,6,25)
  const sofa=group(g,117,0,59)
  for(const x of [-92,92])for(const z of [-24,26])box(sofa,frame,x,10,z,6,20,6)
  pillow(sofa,fabric,0,27,0,214,26,76)
  pillow(sofa,fabric,0,59,-30,214,68,24).rotation.x=-.1
  for(const s of [-1,1]){
    pillow(sofa,fabric,s*99,49,2,20,40,74)
    pillow(sofa,cushion,s*44,46,8,87,15,60)
    const pad=pillow(sofa,s>0?mint:paper,s*65,73,-2,43,42,14)
    pad.rotation.set(-.28,0,s*.24)
  }
  // Layered abstract print, floor lamp and a potted plant.
  box(g,frame,130,165,3,106,116,6)
  box(g,paper,130,165,7,101,111,3)
  cylinder(g,fabric,145,184,9,25,1,25).rotation.x=Math.PI/2
  box(g,mint,122,149,10,63,27,1)
  const light=group(g,262,0,79)
  cylinder(light,frame,0,78,0,1.6,156,1.6)
  cylinder(light,frame,0,2,0,19,4,19)
  solid(light,new T.CylinderGeometry(17,25,32,32),glow(0xffe0ab),0,158,0,1,1,1)
  const tree=group(g,-152,0,102)
  cylinder(tree,paper,0,17,0,19,34,19)
  for(let j=0;j<12;j++){
    const stem=group(tree,0,30,0)
    stem.rotation.y=j*2.4
    const h=42+(j%5)*12
    cylinder(stem,frame,5,h/2,0,.6,h,.6).rotation.z=-.14
    ball(stem,mint,21,h,0,8,24,4).rotation.z=-.92
  }
}

function photo(g){
  // A continuous quarter-circle cyclorama with a smooth sweep at the floor.
  const profile=[[0,100]],indices=[],points=[]
  for(let i=1;i<=24;i++){
    const t=i*Math.PI/48
    profile.push([100*(1-Math.cos(t)),100*(1-Math.sin(t))])
  }
  profile.push([580,0])
  for(const [i,[y,z]] of profile.entries()){
    points.push(-750,y,z,750,y,z)
    const k=2*i
    if(i)indices.push(k-2,k-1,k,k-1,k+1,k)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  solid(g,geo,paint(0xb7bdcf),0,0,1,1,1,1)
  const black=paint(0x293140),white=glow(0xfff7e3)
  for(const s of [-1,1]){
    const rig=group(g,s*183,0,138)
    rig.rotation.y=-s*.62
    cylinder(rig,black,0,85,0,1.2,170,1.2)
    for(let j=0;j<3;j++){
      const leg=group(rig)
      leg.rotation.y=j*Math.PI*2/3
      box(leg,black,0,12,17,2,2,41).rotation.x=.56
    }
    const panel=group(rig,0,166,0)
    panel.rotation.x=.24
    box(panel,black,0,0,0,54,112,16)
    box(panel,white,0,0,8.5,51,109,2)
  }
}

// Instance static props in each wall's local coordinates. Keep the wall
// groups separate so the orbit camera and mirror can cut them away independently.
function batch(root,skip=[]){
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert(),batches=new Map()
  function collect(obj){
    if(skip.includes(obj))return
    if(obj.isMesh){
      const key=obj.geometry.id+'/'+obj.material.id
      if(!batches.has(key))batches.set(key,[])
      batches.get(key).push(obj)
    }
    for(const child of obj.children)collect(child)
  }
  collect(root)
  for(const items of batches.values()){
    if(items.length<2)continue
    const first=items[0],mesh=new T.InstancedMesh(first.geometry,first.material,items.length)
    mesh.receiveShadow=first.receiveShadow
    items.forEach((item,i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld))
      item.removeFromParent()
    })
    root.add(mesh)
  }
}

// A curved paper sweep with a broad pool of light. For contact shadows
// approximate the soft floor penumbra in the ground's own coordinates.
function sweepMaterial(){
  const mat=paint(0xa6b0bb,.92)
  const floorCast={value:new T.Vector3()}
  mat.onBeforeCompile=s=>{
    s.uniforms.floorCast=floorCast
    s.vertexShader='varying vec3 paper;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n paper=position;')
    s.fragmentShader='varying vec3 paper; uniform vec3 floorCast;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float wall=smoothstep(245.,370.,length(paper.xz));
      float falloff=(paper.y-92.)/148.;
      float pool=exp(-falloff*falloff);
      outgoingLight*=mix(.95,.45+.92*pool,wall);
      vec2 floorP=vec2(dot(paper.xz,floorCast.xy),dot(paper.xz,vec2(floorCast.y,-floorCast.x)));
      float blur=18.+.23*max(floorP.x,0.);
      vec2 ellipse=(floorP-vec2(60.,0.))/vec2(100.,blur);
      outgoingLight*=1.-floorCast.z*exp(-dot(ellipse,ellipse))*smoothstep(-36.,30.,floorP.x);
      #include <opaque_fragment>`)
  }
  const local=new T.Matrix4()
  mat.userData.update=(p,matrix)=>{
    const a=p.azimuth*Math.PI/180
    floorCast.value.set(-Math.sin(a),0,-Math.cos(a)).transformDirection(local.copy(matrix).invert())
    floorCast.value.set(floorCast.value.x,floorCast.value.z,p.shadows==='soft'||p.mode==='stairs'?0:p.contactShade*.004)
  }
  return mat
}

function room(root,name){
  const room=group(root)
  if(name==='neutral'){
    const mat=sweepMaterial()
    const sweep=[[0,0],[260,0]]
    for(let i=1;i<=24;i++){
      const a=i*Math.PI/48
      sweep.push([260+110*Math.sin(a),110*(1-Math.cos(a))])
    }
    sweep.push([370,650])
    const geo=new T.LatheGeometry(sweep.map(pair=>new T.Vector2(...pair)),80)
    mat.side=T.BackSide
    solid(room,geo,mat,0,0,0,1,1,1)
    return {room,walls:[],update:mat.userData.update}
  }
  const studio=name==='photo',home=name==='home'
  const floor=paint(studio?0xb7bdcf:home?0xbd916e:0x323941)
  const wall=paint(studio?0xb7bdcf:home?0xe1ceaf:0x263242)
  const line=paint(home?0x97735a:0x202735)
  box(room,floor,0,-1,0,1600,2,1600)
  if(!studio)for(let i=-11;i<=11;i++){
    box(room,line,0,.012,i*(home?26:60),1350,.02,.44)
    if(!home)box(room,line,i*60,.012,0,.44,.02,1350)
  }
  const walls=[]
  for(let i=0;i<4;i++){
    const frame=group(room)
    frame.rotation.y=i*Math.PI/2
    const panel=group(frame,0,0,-320)
    walls.push(panel)
    if(!studio||i)box(panel,wall,0,245,-1,650,490,2)
    if(!i)({gym,home:loft,photo})[name](panel)
    else if(!studio){
      box(panel,line,0,6,1,650,12,2)
      for(let j=-3;j<=3;j++)box(panel,home?line:glow(0x779a9d),j*90,143,1,1,245,1)
    }
  }
  for(const panel of walls)batch(panel)
  batch(room,walls)
  return {room,walls}
}

export function rooms(ground){
  const cache=new Map()
  let mirror,glass
  const level=group(ground)
  const receiver=solid(level,new T.PlaneGeometry(740,740),new T.ShadowMaterial({opacity:.32}),0,0,0,1,1,1)
  receiver.rotation.x=-Math.PI/2
  receiver.receiveShadow=true
  return (p,rig,camera)=>{
    const full=p.region==='full',name=full?p.locationSet:'none'
    const floor=rig?rig.floor-(p.beltStride?4.6+Math.abs(p.incline)*.75:p.mode==='stairs'?24:0):0
    level.rotation.x=p.beltStride?Math.atan(p.incline/100):0
    receiver.visible=full&&name==='none'&&p.shadows==='soft'
    receiver.position.y=floor-.1
    if(name!=='none'&&!cache.has(name))cache.set(name,room(level,name))
    for(const [id,{room,walls,update}] of cache){
      room.visible=id===name
      if(!room.visible)continue
      room.position.y=floor
      room.updateWorldMatrix(true,true)
      update?.(p,room.matrixWorld)
      // Cut away the wall between the orbit camera and the performer.
      for(const panel of walls)panel.visible=panel.worldToLocal(camera.position.clone()).z>125
    }
    const on=full&&p.mirror!=='off'
    if(on&&!mirror){
      mirror=group(level)
      const rim=paint(0x506374,.38,.55)
      box(mirror,rim,0,0,-2,97,216,3)
      glass=new Reflector(new T.PlaneGeometry(93,212),{
        color:0x858b90,textureWidth:640,textureHeight:640,multisample:0,clipBias:.0004
      })
      // The wall cut away for the orbit camera still belongs in the mirror.
      // Reflector clips everything behind the glass in its own projection.
      const reflect=glass.onBeforeRender
      glass.onBeforeRender=function(...args){
        const hidden=[]
        for(const {room,walls} of cache.values())if(room.visible){
          for(const panel of walls)if(!panel.visible){hidden.push(panel);panel.visible=true}
        }
        try{reflect.apply(this,args)}finally{for(const panel of hidden)panel.visible=false}
      }
      mirror.add(glass)
    }
    if(mirror){
      mirror.visible=on
      const side=p.mirror==='left'?-1:1
      mirror.position.set(side*85,floor+108,-77)
      mirror.rotation.y=.205-side*.42
      mirror.updateWorldMatrix(true,true)
      mirror.visible=on&&mirror.worldToLocal(camera.position.clone()).z>10
    }
  }
}
