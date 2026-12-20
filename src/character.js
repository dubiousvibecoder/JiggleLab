import * as T from 'three'
import {armPose} from './performance.js'
import {clamp} from './physics.js'

const V=T.Vector3,down=new V(0,-1,0),rad=Math.PI/180
const paint=(color,roughness=.64)=>new T.MeshStandardMaterial({color,roughness})
const skin=paint(0xc27b58),hair=paint(0x281c2c,.42),strand=paint(0x513244,.46)
const lip=paint(0x9d3b45),lash=paint(0x231927),white=paint(0xfff3df),iris=paint(0x186456)
const gold=paint(0xffbf70,.28),aqua=paint(0x48e6d1,.3)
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
function arc(parent,mat,r,points){
  const path=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
  return mesh(parent,new T.TubeGeometry(path,24,r,8,false),mat)
}

// Elliptical sections taper at the temples and jaw. +Z is the front.
function headModel(root){
  const head=group(root,0,29,0)
  const rings=[[0,.5,.7,5],[.7,3,3.8,4],[3,5.4,6.8,1.9],[6,6.8,8,1.1],
    [9,7.55,8.9,.25],[12,7.8,9.5,-.2],[15,7.75,9.4,-.35],
    [18,7.2,8.8,-.6],[21,5.5,7,-1],[23,2.9,4,-1],[23.6,.05,.05,-1]]
  const pos=[],faces=[]
  for(const [i,[y,w,d,z]] of rings.entries()){
    for(let k=0;k<48;k++){
      const a=k*Math.PI/24
      pos.push(w*Math.sin(a),y,z+d*Math.cos(a))
      if(!i)continue
      const v=(i-1)*48+k,u=(i-1)*48+(k+1)%48
      faces.push(v,u,v+48,u,u+48,v+48)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  mesh(head,geo,skin)
  const eyes=[]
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
    arc(eye,lash,.14,[[-1.72*s,.05,.22],[-.65*s,.78,.36],[.64*s,.86,.35],[1.78*s,.32,.14],[2.18*s,.6,0]])
    const brow=group(head,3.04*s,12.83,8.36)
    brow.rotation.y=.45*s
    arc(brow,hair,.24,[[-1.7*s,.05,0],[-.3*s,.49,.15],[.95*s,.57,.16],[1.99*s,.12,-.15]])
  }
  ball(head,skin,0,8.55,8.92,.88,1.94,.83)
  ball(head,skin,0,7.33,9.32,.94,.63,.88)
  arc(head,lip,.27,[[-1.95,4.95,8.65],[-.62,4.74,9.18],[0,4.63,9.26],[.62,4.74,9.18],[1.95,4.95,8.65]])
  arc(head,lip,.32,[[-1.59,4.74,8.76],[0,4.24,9.19],[1.59,4.74,8.76]])
  // Swept hair, side locks and a loose high ponytail.
  ball(head,hair,0,14,-3.75,8.72,10.98,8.13)
  ball(head,hair,0,19,-.94,8.4,6.72,10.3)
  for(const s of [-1,1]){
    const lock=ball(head,hair,6.27*s,16.3,2.86,2.19,6.06,5.05)
    lock.rotation.z=-s*.24
    arc(head,hair,.55,[[3*s,18.3,8.39],[6.4*s,15,6.5],[7.54*s,10.3,3.1],[7.12*s,5.4,3.35]])
    for(let k=0;k<3;k++){
      const x=(2.7+k*1.68)*s
      arc(head,strand,.115,[[x,18.5,8-k*1.13],[x*1.1,22,6.5-k*1.6],[x,24.9-k*.51,-1.3],[x*.57,22,-8.3]])
    }
  }
  const pony=group(head,0,20,-10)
  ball(pony,aqua,0,0,0,3.75,3.45,2.34)
  ball(pony,hair,0,-1,-4.2,4.52,5.85,5.09)
  const tail=ball(pony,hair,0,-9,-6.4,3.92,10.3,4.3)
  tail.rotation.x=.24
  arc(pony,strand,.25,[[-2,3,-4],[-3,-3,-9],[-2,-11,-11],[-1,-17,-10]])
  return (pose,q,time,phase,active)=>{
    const blink=q?1:1-.96*Math.max(0,Math.cos(1.81*time+1.4))**250
    for(const eye of eyes)eye.scale.y=blink
    head.rotation.set((q?.nod||0)*rad-pose[3]*.52+(q?0:.023*Math.sin(2*time)),
      (q?.look||0)*rad-pose[4]*.72+(q?0:.042*Math.sin(.85*time)),-.56*pose[5],'YXZ')
    pony.rotation.x=.03+.07*Math.sin(2.2*time)+active*.2*Math.cos(phase-.85)
    pony.rotation.z=.07*Math.sin(time)+active*.16*Math.sin(phase*.5-.6)
  }
}

function segment(parent,rings){
  const points=rings.map(([t,r])=>new T.Vector2(r,t-1))
  const bone=mesh(parent,new T.LatheGeometry(points,32),skin)
  return (from,to)=>{
    const dir=to.clone().sub(from)
    bone.position.copy(from)
    bone.scale.y=dir.length()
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
  return (p,phase,time,q)=>{
    const arm=armPose(p,side,phase,time,q)
    upper(arm.shoulder,arm.elbow)
    hand.position.copy(arm.wrist)
    hand.quaternion.copy(lower(arm.elbow,arm.wrist))
    hand.rotateZ(s*(q?.[side+'Hand']||0)*rad)
    return arm
  }
}

export function character(root){
  const body=group(root)
  const head=headModel(body),left=limb(body,'left'),right=limb(body,'right')
  let breath=0
  function update(p,pose,phase,time,q){
    const active=['heels','walk','run','stairs','jump','dance'].includes(p.mode)?p.amplitude/100:0
    breath=q?0:p.breath*.01*Math.sin(time*1.55)
    head(pose,q,time,phase,active)
    return [right(p,phase,time,q),left(p,phase,time,q)]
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
