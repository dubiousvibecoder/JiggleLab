import * as T from 'three'
import {clamp} from './physics.js'

function shadowMap(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [t,a] of [[0,.98],[.28,.79],[.64,.32],[1,0]])gradient.addColorStop(t,'rgba(0,0,0,'+a+')')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(canvas)
}

export function floorEffects(ground){
  const belt=new T.Group(),tracks=[]
  const box=new T.BoxGeometry(1,1,1)
  const surface=new T.MeshStandardMaterial({color:0x222f40,roughness:.93})
  const side=new T.MeshStandardMaterial({color:0x405368,metalness:.45})
  const accent=new T.MeshBasicMaterial({color:0x49cbb9})
  const dash=new T.MeshBasicMaterial({color:0x567384})
  function block(mat,x,y,z,w,h,d){
    const m=new T.Mesh(box,mat)
    m.position.set(x,y,z);m.scale.set(w,h,d)
    m.receiveShadow=true
    belt.add(m)
    return m
  }
  block(surface,0,-2,0,51,4,152)
  for(const s of [-1,1]){
    block(side,s*28,-2,0,5,5,156)
    block(accent,s*27,.6,0,.55,.2,149)
    for(let i=0;i<12;i++)tracks.push(block(dash,s*22,.04,0,1,.08,5))
  }
  ground.add(belt)
  const texture=shadowMap()
  const shadows=[0,1,2].map(i=>{
    const shadow=new T.Mesh(new T.PlaneGeometry(i===2?56:17,i===2?62:36),
      new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}))
    shadow.rotation.x=-Math.PI/2
    ground.add(shadow)
    return shadow
  })
  return (p,rig,phase)=>{
    const on=!!(rig&&p.beltStride)
    belt.visible=on
    if(on){
      belt.position.y=rig.floor
      const distance=phase/(4*Math.PI)*p.beltStride
      tracks.forEach((m,i)=>m.position.z=72-(distance+(i%12)*12)%144)
    }
    shadows.forEach((m,i)=>{
      m.visible=!!rig&&p.mode!=='stairs'&&p.contactShade>0
      if(!m.visible)return
      const leg=rig.legs[i],lift=leg?leg.lift:Math.min(...rig.legs.map(f=>f.lift))
      const pos=leg?.footMatrix.elements
      m.position.set(pos?.[12]||0,rig.floor+(on?.16:.05),pos?pos[14]+7:0)
      m.material.opacity=p.contactShade/100*(leg?.88:.4)*Math.exp(-lift*.11)
      m.scale.setScalar(1+lift*.023)
    })
  }
}

export function lights(scene,renderer){
  const sky=new T.HemisphereLight(0xffffff,0x7ca5c6,2.1)
  const key=new T.DirectionalLight(0xffffff,1.9)
  const rim=new T.DirectionalLight(0x87cbff,1.1)
  rim.position.set(1,.45,-1)
  renderer.shadowMap.type=T.PCFSoftShadowMap
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-180,right:180,top:180,bottom:-180,near:10,far:820})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.18;key.shadow.bias=-.00016
  scene.add(key,key.target,sky,rim)
  const warm=new T.Color(0xffd2ab),cool=new T.Color(0xbedaff)
  return (p,uniforms,camera)=>{
    const theta=p.azimuth*Math.PI/180
    const studio=p.region==='full'&&p.locationSet==='neutral'
    sky.groundColor.set(studio?0xb2b0b3:0x7ca5c6)
    rim.color.set(studio?0xfff6ee:0x87cbff)
    sky.intensity=(studio?1.61:2.1)*p.fillLight/100
    key.intensity=(studio?2.12:1.9)*p.keyLight/100
    rim.intensity=p.fillLight*(studio?.016:.009)
    const soft=p.region==='full'&&p.shadows==='soft'
    renderer.shadowMap.enabled=key.castShadow=soft
    key.target.position.y=soft?-50:0
    key.position.set(Math.sin(theta),.88,Math.cos(theta)).multiplyScalar(305).add(key.target.position)
    key.color.setScalar(1).lerp(p.warmth>=0?warm:cool,clamp(Math.abs(p.warmth)*.01,0,1))
    uniforms.lightDir.value.copy(key.position).sub(key.target.position).transformDirection(camera.matrixWorldInverse)
    uniforms.lightColor.value.set(key.color.r,key.color.g,key.color.b).multiplyScalar(p.keyLight*.01)
    uniforms.ambient.value=p.fillLight*.01
  }
}
