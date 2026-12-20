import * as T from 'three'
import {ankleHeight,toeLength} from './skeleton.js'

const upper=new T.MeshStandardMaterial({color:0x28384e,roughness:.38})
const outsole=new T.MeshStandardMaterial({color:0x101825,roughness:.6})
const trim=new T.MeshStandardMaterial({color:0x56c2ba,metalness:.34,roughness:.33})

// Closed cross sections from heel counter through the instep to the toe.
// The ankle is the origin, +Z points forward and the ball stays level.
function shell(h,layer){
  const n=32,vertices=[],faces=[],length=toeLength(h)-7.5
  const sections=[
    [-5.6,.12,0,4.4,4.8],[-5,2.35,0,1.2,7.3],[-3.8,3.36,0,.12,8.7],
    [-2,3.86,0,0,9.1],[0,4.02,0,0,9],[2,4.04,.03,.1,8.6],
    [length*.38,3.81,.31,.32,7.5],[length*.58,3.9,.64,.35,6.3],
    [length*.81,4.5,.94,.06,4.75],[length,4.62,1,0,4.15],
    [length+2.3,4.16,1,.08,3.94],[length+4.6,3.23,1,.26,3.5],
    [length+6.4,1.98,1,.57,2.86],[length+7.4,.6,1,.9,2.32],[length+7.5,.05,1,1.4,1.6]
  ]
  for(const [j,[z,r,s,bottom,top]] of sections.entries()){
    const base=-ankleHeight-h*s+bottom
    const lo=layer===0 ? .68 : layer===1 ? 0 : .54
    const hi=layer===0 ? Math.max(.75,top-bottom) : layer===1 ? .63 : .89
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,c=Math.cos(a),sine=Math.sin(a)
      const x=Math.sign(c)*Math.abs(c)**.78
      const y=Math.sign(sine)*Math.abs(sine)**.68
      vertices.push(r*x*(layer===0?1:layer===1?1.03:1.045),base+lo+(hi-lo)*(y+1)/2,z)
      if(!j)continue
      const a0=(j-1)*n+i,a1=(j-1)*n+(i+1)%n
      faces.push(a0,a1,a0+n,a1,a1+n,a0+n)
    }
  }
  const end=(sections.length-1)*n
  for(let i=1;i<n-1;i++)faces.push(0,i+1,i,end,end+i,end+i+1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

function shoe(h){
  const group=new T.Group()
  for(const [i,mat] of [upper,outsole,trim].entries())group.add(new T.Mesh(shell(h,i),mat))
  if(h>0){
    const tip=Math.max(.58,2.85-.29*h)
    const profile=[[0,0],[tip,0],[tip,.12],[tip*.89,.58],[tip*1.4,.84],[2.74,.97],[3.04,1.03],[0,1.03]]
    const post=new T.Mesh(new T.LatheGeometry(profile.map(([r,t])=>new T.Vector2(r,h*t)),24),upper)
    post.position.set(0,-ankleHeight-h,-1.42)
    group.add(post)
    const cap=new T.Mesh(new T.CylinderGeometry(tip,tip,.2,24),trim)
    cap.position.copy(post.position);cap.position.y+=.11
    group.add(cap)
  }
  return group
}

function joint(parent,name,x=0,y=0,z=0){
  const bone=new T.Bone()
  bone.name=name
  bone.position.set(x,y,z)
  parent.add(bone)
  return bone
}

// Joint positions use pelvis axes. The skin and ankle attachments consume
// the same solution, including on paused frames and during playback.
export function articulatedRig(pelvis){
  const center=joint(pelvis,'pelvis',0,-39,0)
  const waist=joint(center,'waist'),chest=joint(waist,'chest',0,24,0)
  const neck=joint(chest,'neck',0,18,0),head=joint(neck,'head')
  const legs=[-1,1].map(side=>{
    const shoulder=joint(chest,'shoulder',side*16,9,0)
    const elbow=joint(shoulder,'elbow',side*5,-12,0),wrist=joint(elbow,'wrist')
    const hip=joint(center,'hip'),knee=joint(hip,'knee'),ankle=joint(knee,'ankle')
    const ball=joint(ankle,'ball'),toe=joint(ball,'toe',0,0,7.5)
    return {hip,knee,ankle,ball,toe,shoulder,elbow,wrist}
  })
  const helper=new T.SkeletonHelper(center)
  helper.renderOrder=5
  helper.material.depthTest=false
  let height,shoes
  function update(rig,wire,both,arms){
    head.position.y=arms?16:0
    const inverse=pelvis.matrix.clone().invert()
    waist.position.set(0,-15,0).applyMatrix4(inverse).sub(center.position)
    waist.quaternion.setFromRotationMatrix(inverse)
    // In the lower-only view the spine stops at the waist.
    chest.scale.setScalar(both?1:0)
    chest.position.y=both?24:0
    const h=rig.legs[0].h
    if(height!==h){
      if(shoes){
        legs.forEach(({ankle},i)=>ankle.remove(shoes[i]))
        shoes[0].traverse(o=>o.geometry?.dispose())
      }
      const first=shoe(h)
      shoes=[first,first.clone()]
      legs.forEach(({ankle},i)=>ankle.add(shoes[i]))
      height=h
    }
    for(const [i,b] of legs.entries()){
      const leg=rig.legs[i]
      if(arms){
        const {shoulder,elbow,wrist}=arms[i]
        b.shoulder.position.copy(shoulder);b.shoulder.position.y-=9
        b.elbow.position.subVectors(elbow,shoulder)
        b.wrist.position.subVectors(wrist,elbow)
      }else{
        const side=i?1:-1
        b.shoulder.position.set(side*16,9,0)
        b.elbow.position.set(side*5,-12,0)
        b.wrist.position.set(0,0,0)
      }
      b.hip.position.subVectors(leg.hip,center.position)
      b.knee.position.subVectors(leg.knee,leg.hip)
      b.ankle.position.subVectors(leg.ankle,leg.knee)
      b.ankle.quaternion.setFromRotationMatrix(rig.local.clone().multiply(leg.footMatrix))
      b.ball.position.set(0,-ankleHeight-h,toeLength(h)-7.5)
    }
    helper.visible=wire
  }
  return {center,helper,update}
}
