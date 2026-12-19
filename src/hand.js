import * as T from 'three'
import {clamp} from './physics.js'

const V=T.Vector3,up=new V(0,1,0)
const sizes=[.97,1,.96,.82]

// All joints and pads share palm coordinates. +Z faces away from the tissue.
// The thumb opposes the fingers across the palm, mirrored on the other side.
export function joints({side,curl,radius,pinch=false}){
  const fingers=[]
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.87,span=sizes[i]
    const chain=[new V(side*x,.94-.06*x*x,-curl*x*x/(2*radius))]
    for(let j=0;j<3;j++){
      const length=[3.03,1.98,1.53][j]*span
      const a=.04+curl*([.36,1.13,1.77][j]+(7.6-radius)*.061)
      const dir=new V(side*x*(.063-.108*curl),Math.cos(a),-Math.sin(a)).normalize()
      chain.push(chain[j].clone().addScaledVector(dir,length))
    }
    fingers.push(chain)
  }
  const thumb=[new V(-side*2.35,-1.3,.04)]
  const thumbBones=pinch?[[-1.12,1,-1.5],[.37,1.9,-2],[1.25,1.6,-.9]]:[[-2,-.52,-.38],[1,-1.96,-1.8],[1.36,-.38,-1.68]]
  for(const [x,y,z] of thumbBones){
    const open=new V(-side,.27,-.1).normalize()
    const closed=new V(side*x,y,z).normalize()
    const q=new T.Quaternion().setFromUnitVectors(open,closed)
    open.applyQuaternion(new T.Quaternion().slerp(q,curl))
    thumb.push(thumb.at(-1).clone().addScaledVector(open,Math.hypot(x,y,z)))
  }
  fingers.push(thumb)
  return fingers
}

export function makeHand(root){
  const hand=new T.Group()
  hand.visible=false
  root.add(hand)
  const material=new T.MeshStandardMaterial({color:0x4ac9bc,roughness:.54,transparent:true})
  function mesh(geometry,x,y,z){
    const part=new T.Mesh(geometry,material)
    part.position.set(x,y,z)
    hand.add(part)
    return part
  }
  const palm=mesh(new T.SphereGeometry(1,32,20),0,-1.44,.32)
  palm.scale.set(3.99,3.89,1.51)
  const wrist=mesh(new T.CylinderGeometry(2.8,2.45,3.5,28),0,-5.2,1.08)
  wrist.scale.z=.53;wrist.rotation.x=-.31
  const thumbBase=mesh(new T.SphereGeometry(1,20,14),0,-2.25,.12)
  thumbBase.scale.set(1.64,2.19,1.22)
  const fingers=Array.from({length:5},(_,i)=>[0,1,2].map(j=>{
    const width=(i===4?1.07:sizes[i])*[.91,.82,.76][j]
    const length=i===4?[2.14,2.84,2.21][j]:[3.03,1.98,1.53][j]*sizes[i]
    return mesh(new T.CapsuleGeometry(width,length,6,14),0,0,0)
  }))
  function show(frame){
    hand.visible=!!frame&&frame.opacity>0
    if(!frame)return []
    const {point,rotation,side,radius,pressure}=frame
    material.opacity=frame.opacity
    hand.position.fromArray(point)
    hand.quaternion.fromArray(rotation)
    hand.updateMatrix()
    thumbBase.position.x=-2.36*side
    const pads=[]
    function pad(local,r,finger,tip=false){
      if(!pressure)return
      const normal=new V(local.x,local.y,radius+local.z).normalize().applyQuaternion(hand.quaternion)
      pads.push({finger,tip,side,center:local.clone().applyMatrix4(hand.matrix).toArray(),
        normal:normal.toArray(),radius:r,pressure})
    }
    pad(new V(0,-1.15,.32),1.55,-1)
    pad(new V(-2.36*side,-2.25,.12),1.22,-1)
    joints(frame).forEach((chain,i)=>{
      fingers[i].forEach((part,j)=>{
        const a=chain[j],b=chain[j+1],dir=b.clone().sub(a)
        part.position.lerpVectors(a,b,.5)
        part.quaternion.setFromUnitVectors(up,dir.normalize())
        const r=part.geometry.parameters.radius
        pad(part.position,r,i)
        pad(b,r,i,j===2)
      })
    })
    return pads
  }
  return {show,hand}
}

// Bind five patches of skin to the closing hand. Keep the original material
// coordinates throughout the drag so the grip cannot migrate between nodes.
export function captureGrip(body,origin,rotation,radius){
  const {rest,weight,skin,x,form:{side}}=body
  const fingers=joints({curl:.82,side,radius})
  const grips=[]
  for(const chain of fingers){
    const pt=chain.at(-1).clone().applyQuaternion(rotation).add(origin)
    let best=Infinity,index=-1
    for(let a=0;a<x.length;a+=3){
      if(!skin[a]||!weight[a])continue
      const d=(pt.x-x[a])**2+(pt.y-x[a+1])**2+(pt.z-x[a+2])**2
      if(d<best){best=d;index=a}
    }
    if(best>18)continue
    const inward=chain.at(-1).clone()
    inward.z=0
    inward.normalize().negate().applyQuaternion(rotation)
    grips.push({anchor:Array.from(rest.slice(index,index+3)),start:new V().fromArray(x,index),inward})
  }
  return grips
}

export function gripContacts(grips,side,move,curl,pressure){
  return grips.map(({anchor,start,inward})=>({
    side,anchor,radius:3.1,hold:clamp((curl-.45)*pressure*2.6,0,1),
    target:start.clone().add(move).addScaledVector(inward,1.65*curl).toArray()
  }))
}
