import * as T from 'three'
import {armPose} from './performance.js'
import {clamp} from './physics.js'

const V=T.Vector3,down=new V(0,-1,0),rad=Math.PI/180
const paint=(color,roughness=.64)=>new T.MeshStandardMaterial({color,roughness})
const skin=paint(0xc27b58),hair=paint(0x281c2c,.42),strand=paint(0x513244,.46)
const lip=paint(0x9d3b45),lash=paint(0x231927),white=paint(0xfff3df),iris=paint(0x186456)
const gold=paint(0xffbf70,.28),aqua=paint(0x48e6d1,.3)
// A warm, wrapped diffuse term approximates light scattered through the
// stylized skin. Retain the standard BRDF, roughness and shadow response.
const wrap={value:0}
skin.onBeforeCompile=shader=>{
  shader.uniforms.skinWrap=wrap
  shader.fragmentShader='uniform float skinWrap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    #if NUM_DIR_LIGHTS > 0
      float nl=dot(normal,directionalLights[0].direction);
      float scatter=max(0.,(nl+.48)/1.48)-max(0.,nl);
      outgoingLight+=skinWrap*diffuseColor.rgb*vec3(1.,.44,.26)*scatter*directionalLights[0].color;
    #endif
    #include <opaque_fragment>
  `)
}
const sphere=new T.SphereGeometry(1,32,24)
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
function ball(parent,mat,x,y,z,a,b,c){
  const m=mesh(parent,sphere,mat,x,y,z)
  m.scale.set(a,b,c)
  return m
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function arc(parent,mat,r,points,taper=0){
  const path=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
  const geo=new T.TubeGeometry(path,24,r,8,false)
  if(taper){
    const xyz=geo.attributes.position
    const point=new V()
    for(let i=0;i<=24;i++){
      const center=path.getPointAt(i/24)
      const width=Math.max(.025,Math.sin(i*Math.PI/24)**taper)
      for(let j=i*9;j<i*9+9;j++){
        point.fromBufferAttribute(xyz,j).lerp(center,1-width)
        xyz.setXYZ(j,point.x,point.y,point.z)
      }
    }
    geo.computeVertexNormals()
  }
  return mesh(parent,geo,mat)
}

// Elliptical sections taper at the temples and jaw. +Z is the front.
function headModel(root){
  const head=group(root,0,29,0)
  const rings=[[0,.5,.7,5],[.7,3,3.8,4],[3,5.4,6.8,1.9],[6,6.8,8,1.1],
    [9,7.55,8.9,.25],[12,7.8,9.5,-.2],[15,7.75,9.4,-.35],
    [18,7.2,8.8,-.6],[21,5.5,7,-1],[23,2.9,4,-1],[23.6,.05,.05,-1]]
  // Keep the bridge, nose and cheeks in the same continuous surface.
  const pos=[],faces=[],colors=[],cols=96
  const bell=x=>Math.exp(-x*x)
  const curve=new T.CatmullRomCurve3(rings.map(([y,w,d])=>new V(w,y,d)))
  const centerline=new T.CatmullRomCurve3(rings.map(([y,,,center])=>new V(center,y,0)))
  for(let i=0;i<=90;i++){
    const {x:w,y,z:d}=curve.getPoint(i/90),cz=centerline.getPoint(i/90).x
    for(let k=0;k<cols;k++){
      const a=k*Math.PI*2/cols,x=w*Math.sin(a),front=Math.max(0,Math.cos(a))
      const cheek=bell((Math.abs(x)-4)/2.35)*bell((y-8.45)/1.8)*front
      const bridge=.69*bell(x/.82)*bell((y-9.4)/2.1)
      const tip=1.17*bell(x/1.06)*bell((y-7.55)/.76)
      const wings=.43*bell((Math.abs(x)-.87)/.54)*bell((y-7.22)/.43)
      const muzzle=.42*bell(x/2.2)*bell((y-4.65)/1.36)
      pos.push(x,y,cz+d*Math.cos(a)+.37*cheek+front*(bridge+tip+wings+muzzle))
      colors.push(1+.09*cheek,1-.22*cheek,1-.085*cheek)
      if(i){
        const v=(i-1)*cols+k,u=(i-1)*cols+(k+1)%cols
        faces.push(v,u,v+cols,u,u+cols,v+cols)
      }
    }
  }
  const geo=new T.BufferGeometry(),complexion=skin.clone()
  complexion.vertexColors=true
  complexion.onBeforeCompile=skin.onBeforeCompile
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  mesh(head,geo,complexion)
  const eyes=[]
  let jawWidth
  for(const s of [-1,1]){
    ball(head,skin,s*7.34,8.7,.26,1.12,2.1,1.22)
    ball(head,gold,s*7.94,7,1.15,.46,.55,.43)
    const eye=group(head,3.04*s,10.6,8.22)
    eye.rotation.y=s*.45
    eye.rotation.z=s*.12
    eyes.push(eye)
    ball(eye,white,0,0,0,1.9,.95,.53)
    ball(eye,iris,-s*.15,0,.38,.77,.84,.26)
    ball(eye,lash,-s*.15,.01,.56,.43,.53,.14)
    ball(eye,white,-s*.15-.2,.34,.69,.17,.17,.07)
    arc(eye,lash,.14,[[-1.72*s,.05,.22],[-.65*s,.78,.36],[.64*s,.86,.35],[1.78*s,.32,.14],[2.18*s,.6,0]],.4)
    const brow=group(head,3.04*s,12.83,8.36)
    brow.rotation.y=.45*s
    arc(brow,hair,.24,[[-1.7*s,.05,0],[-.3*s,.49,.15],[.95*s,.57,.16],[2.24*s,.08,-.26]],.52)
  }
  arc(head,lip,.225,[[-2.05,4.96,8.69],[-.57,4.77,9.26],[0,4.68,9.31],[.57,4.77,9.26],[2.05,4.96,8.69]],.65)
  arc(head,lip,.3,[[-2,4.89,8.68],[-1,4.43,9.07],[0,4.31,9.24],[1,4.43,9.07],[2,4.89,8.68]],.82)
  arc(head,paint(0x672f38),.069,[[-2,4.94,8.71],[-1,4.63,9.23],[0,4.54,9.49],[1,4.63,9.23],[2,4.94,8.71]],.45)
  // Swept hair, side locks and a loose high ponytail.
  ball(head,hair,0,14,-3.75,8.72,10.98,8.13)
  ball(head,hair,0,19,-.94,8.4,6.72,10.3)
  for(const s of [-1,1]){
    const part=1.65
    const lock=ball(head,hair,6.46*s,16.05,2.57,2.1,5.36,5.42)
    lock.rotation.z=-s*.19
    arc(head,hair,.43,[[4*s,19,7.5],[6.4*s,15,6.5],[7.54*s,10.3,3.1],[7.15*s,5.1,3.85]],.75)
    const offset=s<0?-.85:.6
    arc(head,hair,1.73,[[part,19.7,7.25],[3*s,18.2+offset,8.3],[6.5*s,15.7+offset,5.75],[7.6*s,11,2.1]],.6)
    for(let k=0;k<4;k++){
      const x=(.8+k*1.5)*s
      arc(head,strand,.064,[[part,19.3+k*.3,8.27],[3.5*s,17.1+offset+k*.58,9.14],[6.75*s,15+offset+k*.45,6.69],[7.72*s,11.1,2.5]],.85)
      arc(head,strand,.082,[[x,18.5,8.9-k*.85],[x*1.1,22.5,7.6-k*.92],[x,25.72-k*.49,-1.3],[x*.57,22,-8.3]],.86)
    }
  }
  const bob=group(head,0,9,-5)
  ball(bob,hair,0,0,-1.4,9.24,11.2,6.2)
  const bun=group(head,0,23,-6.5)
  ball(bun,aqua,0,-1,0,4.35,2.1,4.35)
  ball(bun,hair,0,2,-1,6.2,5.3,6.4)
  for(const side of [-1,1]){
    ball(bob,hair,side*7.25,-.1,4,2.52,10.28,5.76).rotation.z=side*.09
    arc(bob,strand,.16,[[side*6.2,6,8],[side*8,1,8.4],[side*8.5,-5,7.9],[side*8,-9,6]])
    arc(bun,strand,.18,[[side*5,0,2],[side*4,4,3],[side*1.2,7,-1],[side*2,4,-5]])
  }
  const pony=group(head,0,20,-10)
  ball(pony,aqua,0,0,0,3.75,3.45,2.34)
  ball(pony,hair,0,-1,-4.2,4.52,5.85,5.09)
  const hinge=group(pony,0,-3,-5.7)
  const tail=ball(hinge,hair,0,-6,-.7,3.92,10.3,4.3)
  tail.rotation.x=.24
  arc(hinge,strand,.25,[[-2,2,-3],[-3,0,-3.3],[-2,-8,-5.3],[-1,-14,-4.3]])
  return (pose,q,time,p,motion)=>{
    complexion.color.copy(skin.color)
    head.scale.x=p.faceWidth/100
    if(jawWidth!==p.jaw){
      jawWidth=p.jaw
      const attr=geo.attributes.position
      for(let j=0;j<pos.length;j+=3){
        const w=clamp(1-Math.abs(pos[j+1]-3.5)/5,0,1)
        attr.array[j]=pos[j]*(1+(jawWidth/100-1)*w)
      }
      attr.needsUpdate=true
      geo.computeVertexNormals()
    }
    const amount=p.hairMotion/100
    pony.visible=p.hairstyle==='pony'
    bun.visible=p.hairstyle==='bun'
    bob.visible=p.hairstyle==='bob'
    bob.rotation.z=amount*.23*motion[15]
    bob.rotation.x=amount*.18*motion[17]
    const blink=q?1:1-.96*Math.max(0,Math.cos(1.81*time+1.4))**250
    for(const eye of eyes)eye.scale.y=blink
    head.rotation.set((q?.nod||0)*rad-pose[3]*.52+(q?0:.023*Math.sin(2*time)),
      (q?.look||0)*rad-pose[4]*.72+(q?0:.042*Math.sin(.85*time)),-.56*pose[5],'YXZ')
    pony.rotation.x=.03+amount*clamp(motion[17]-.25*motion[16],-.35,.48)
    pony.rotation.z=-amount*motion[15]
    hinge.rotation.set(amount*(motion[20]-.52*motion[17]),0,-amount*(motion[18]-.52*motion[15]))
  }
}

function segment(parent,rings){
  const points=rings.map(([t,r])=>new T.Vector2(r,t-1))
  const bone=mesh(parent,new T.LatheGeometry(points,32),skin)
  return (from,to,width)=>{
    const dir=to.clone().sub(from)
    bone.position.copy(from)
    bone.scale.set(width,dir.length(),width)
    bone.quaternion.setFromUnitVectors(down,dir.normalize())
    // The profile runs upwards from -1 (distal) to 0 (proximal).
    return bone.quaternion
  }
}
function limb(parent,side){
  const upper=segment(parent,[[-.10,0],[-.065,2.7],[0,3.2],[.18,3.7],[.42,4.28],[.6,4.27],[.78,5.14],[.93,5.62],[1,5.45],[1.12,4.26],[1.19,1.86],[1.2,0]])
  const lower=segment(parent,[[-.05,0],[0,2.05],[.2,2.25],[.48,3.06],[.68,3.65],[.84,3.64],[1,3.23],[1.1,1.9],[1.13,0]])
  const hand=group(parent),s=side==='left'?1:-1
  ball(hand,skin,0,-3.1,0,1.94,4.32,3.24)
  for(let i=0;i<4;i++){
    const finger=group(hand,0,-5.4,(i-1.5)*1.42)
    finger.rotation.z=-.12*s
    finger.rotation.x=(1.5-i)*.062
    const len=[4.35,5.75,6.3,5.55][i]
    ball(finger,skin,0,-len*.42,0,.76,len*.66,.76)
    ball(finger,skin,-.49*s,-len,0,.67,1.69,.68).rotation.z=-.47*s
  }
  ball(hand,skin,-.65*s,-3.3,3.4,1.1,2.85,1).rotation.x=-.46
  const cuff=mesh(hand,new T.CylinderGeometry(2.38,2.27,2.55,32),s>0?aqua:hair)
  cuff.position.y=1.45
  return (p,phase,time,q,width)=>{
    const arm=armPose(p,side,phase,time,q)
    upper(arm.shoulder,arm.elbow,width)
    hand.position.copy(arm.wrist)
    hand.quaternion.copy(lower(arm.elbow,arm.wrist,1+.55*(width-1)))
    hand.rotateZ(s*(q?.[side+'Hand']||0)*rad)
    return arm
  }
}

export function character(root){
  const body=group(root)
  const head=headModel(body),left=limb(body,'left'),right=limb(body,'right')
  let breath=0
  function update(p,pose,phase,time,q,shape,motion){
    skin.color.set(p.skinColor)
    hair.color.set(p.hairColor)
    strand.color.copy(hair.color).multiplyScalar(1.65).addScalar(.013)
    iris.color.set(p.eyeColor)
    wrap.value=p.scattering/100
    breath=q?0:p.breath*.01*Math.sin(time*1.55)
    head(pose,q,time,p,motion)
    return [right(p,phase,time,q,shape.arm),left(p,phase,time,q,shape.arm)]
  }
  function breathe(pos,rest){
    if(!breath)return
    for(let i=0;i<pos.length;i+=3){
      const y=rest[i+1]
      const w=clamp((y+15)/18,0,1)*clamp((26-y)/12,0,1)*breath
      pos[i]*=1+.009*w
      pos[i+1]+=.23*w
      pos[i+2]*=1+.017*w
    }
  }
  return {body,skin,update,breathe}
}
