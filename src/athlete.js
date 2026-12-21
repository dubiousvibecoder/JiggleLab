import * as T from 'three'
import {decodePack} from './hdPack.js'
import {armPose} from './performance.js'

const V=T.Vector3,M=T.Matrix4,rad=Math.PI/180
const uniform=value=>({value})
const vec=()=>uniform(new V())
const params=()=>({suit:uniform(new T.Color()),pants:uniform(new T.Color()),skinTone:uniform(new T.Color()),
  blink:uniform(0),core:vec(),shape:vec(),headShape:vec(),breathing:uniform(0),wrapLight:uniform(0),
  drift:uniform(Array.from({length:9},()=>new V()))})

// In the atlas only the face uses a skin texture. The training suit is the
// actual outer mesh and remains opaque independently of the clothing solver.
function textile(map,u){
  const mat=new T.MeshStandardMaterial({map,roughness:.64})
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader=`attribute vec3 blinkDelta; uniform float blink; uniform vec3 core,shape,headShape,drift[9];
      uniform float breathing;
      varying vec3 rest;
      varying float arm;
      `+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position+blinkDelta*blink;
      rest=position;
      vec3 p=position;
      float x=abs(p.x);
      float side=step(0.,p.x);
      arm=0.;
      for(int i=0;i<4;i++){
        float j=skinIndex[i];
        if(j==3.||j==4.||j==7.||j==8.)arm+=skinWeight[i];
      }
      float head=smoothstep(50.,57.,p.y);
      float mid=(1.-arm)*(1.-head);
      float waist=mid*smoothstep(6.,19.,p.y)*(1.-smoothstep(20.,32.,p.y));
      float chest=mid*smoothstep(19.,28.,p.y)*(1.-smoothstep(34.,43.,p.y))*smoothstep(6.,15.,p.z);
      float seat=mid*smoothstep(-14.,-3.,p.y)*(1.-smoothstep(2.,15.,p.y))*smoothstep(1.,9.,-p.z);
      float hips=mid*(1.-smoothstep(2.,17.,abs(p.y-2.)));
      transformed.x*=1.+waist*core.x+hips*shape.x+head*(headShape.x+headShape.y*(1.-smoothstep(55.,64.,p.y)));
      transformed.z+=waist*(p.z-2.)*core.y+chest*core.z-seat*shape.y;
      transformed+=waist*smoothstep(2.,9.,p.z)*drift[4];
      transformed+=chest*(mix(drift[0],drift[1],smoothstep(-3.,3.,p.x))+vec3(0.,.18,.29)*breathing);
      transformed+=seat*mix(drift[2],drift[3],smoothstep(-3.,3.,p.x));
      float thigh=mid*smoothstep(-38.,-24.,p.y)*(1.-smoothstep(-16.,-4.,p.y));
      float calf=smoothstep(-72.,-53.,p.y)*(1.-smoothstep(-52.,-37.,p.y));
      transformed+=thigh*mix(drift[5],drift[7],side)+calf*mix(drift[6],drift[8],side);
      `)
    s.fragmentShader=`varying vec3 rest;
      varying float arm;
      uniform vec3 suit,pants,skinTone;
      uniform float wrapLight;
      float stripe(float d,float r){return 1.-smoothstep(r,r+max(.025,fwidth(d)),abs(d));}
      `+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 p=rest;
      float x=abs(p.x),y=p.y,z=p.z;
      float wrist=dot(vec3(x,y,z)-vec3(42.27,15.94,16.02),vec3(.52,-.56,.64));
      float collar=y-54.6+.07*z;
      float face=smoothstep(-.05,.06,collar);
      float hands=step(.6,arm)*smoothstep(-1.6,-1.42,wrist);
      float skin=max(face,hands);
      vec3 complexion=texture2D(map,vMapUv).rgb;
      if(vMapUv.x<.0||y<53.)complexion=vec3(.61,.35,.225);
      complexion*=skinTone;
      float band=y-14.+.012*x*x;
      float front=smoothstep(5.,9.,z);
      vec3 fabric=mix(pants,suit,max(smoothstep(0.,.14,band),smoothstep(.3,.7,arm)));
      float panel=z-2.2-.006*(y-12.)*(y-12.)*step(12.,y);
      float legSeam=z-(2.5-1.8*sin(y*.095));
      float line=mix(legSeam,panel,smoothstep(12.,16.,y));
      float side=smoothstep(9.,14.,x)*(1.-smoothstep(.32,.8,arm));
      fabric*=1.-.34*stripe(line,1.35)*side;
      fabric+=vec3(.19,.27,.29)*stripe(line-1.25,.085)*side;
      float belt=stripe(band+1.8,1.9)*(1.-arm);
      fabric*=1.-.36*belt;
      float seams=stripe(band,.12)+stripe(band+3.7,.09);
      fabric+=.042*seams*(1.-arm);
      float zip=smoothstep(2.,6.,z)*smoothstep(30.,31.,y);
      fabric=mix(fabric,vec3(.014,.023,.034),zip*stripe(x,.32));
      fabric+=vec3(.18)*zip*stripe(x,.07);
      fabric*=1.-.58*max(stripe(collar+1.,1.),arm*stripe(wrist+3.,1.58));
      float logo=stripe(x-7.8+.55*(y-39.),.16)+stripe(x-8.5+.55*(y-39.),.16);
      fabric+=vec3(.48,.65,.62)*min(logo,1.)*stripe(y-39.,.8)*step(0.,p.x)*front;
      // Keep the weave below the pixel frequency. Broad folds stay visible at a distance.
      float ripple=sin(3.5*y+.3*x+sin(z*.85));
      float tension=exp(-.075*pow(abs(y-18.),2.))+.7*exp(-.065*pow(abs(y+38.),2.));
      fabric*=1.+.13*ripple*tension+.04*sin(.95*y+.48*z+.27*x);
      float knit=sin((x+y+z)*33.)*cos((x-y+z)*27.);
      fabric*=1.+.11*knit*(1.-smoothstep(.025,.15,fwidth(y)));
      // Soft occlusion under the arms, at the inner thigh and under the chin.
      fabric*=1.-.44*(1.-smoothstep(0.,6.,x))*smoothstep(-27.,-7.,y)*(1.-smoothstep(-5.,2.,y));
      fabric*=1.-.25*stripe(x-14.5,2.)*stripe(y-38.,3.)*(1.-front);
      complexion*=1.-.36*(1.-smoothstep(52.,59.,y));
      diffuseColor.rgb=mix(fabric,complexion,skin);
      `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(.57+.06*belt,.63,skin);
      `).replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float nl=dot(normal,directionalLights[0].direction);
        float wrap=max(0.,(nl+.45)/1.45)-max(0.,nl);
        outgoingLight+=skin*wrapLight*diffuseColor.rgb*vec3(1.,.46,.27)*wrap*directionalLights[0].color;
      #endif
      #include <opaque_fragment>`)
  }
  return mat
}

function pieces(geo,data){
  for(const key of ['position','normal','uv','skinIndex','skinWeight','blinkDelta']){
    if(data[key])geo.setAttribute(key,new T.BufferAttribute(data[key],key==='uv'?2:key.startsWith('skin')?4:3))
  }
  geo.setIndex(new T.BufferAttribute(data.index,1))
  return geo
}
async function texture(data){
  const img=new Image()
  const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}))
  try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
  const map=new T.Texture(img)
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  return map
}

// Bone transforms map source centimetres directly into the simulation frame.
// Anchor the distal endpoint exactly, even for edited limb lengths.
export function segmentMatrix(out,a,b,start,end,width){
  const axis=b.clone().sub(a),dir=end.clone().sub(start)
  const stretch=dir.length()/axis.length()
  const rot=new T.Quaternion().setFromUnitVectors(axis.normalize(),dir.normalize())
  const {x,y,z}=axis,k=stretch-width
  out.makeRotationFromQuaternion(rot).multiply(new M().set(
    width+k*x*x,k*x*y,k*x*z,0,k*y*x,width+k*y*y,k*y*z,0,
    k*z*x,k*z*y,width+k*z*z,0,0,0,0,1))
  return out.setPosition(start.clone().sub(a.clone().applyMatrix4(out)))
}
export async function athlete(bytes){
  const {parts,joints}=decodePack(bytes)
  const u=params(),group=new T.Group(),head=new T.Group(),detail={}
  const bones=Array.from({length:11},()=>new T.Bone())
  const matrices=bones.map(b=>b.matrixWorld)
  const rigging=new T.Skeleton(bones,bones.map(()=>new M()))
  const hair=['pony','bun','bob'],names=['eyes','brows','lashes',...hair]
  const maps=await Promise.all([parts.athlete,...names.map(k=>parts[k])].map(data=>texture(data.texture)))
  const body=new T.SkinnedMesh(pieces(new T.BufferGeometry(),parts.athlete),textile(maps[0],u))
  body.bindMode=T.DetachedBindMode
  body.bind(rigging,new M())
  body.frustumCulled=false
  head.matrixAutoUpdate=false
  group.add(body,head)
  const sway=uniform(new V())
  for(const [i,name] of names.entries()){
    const data=parts[name],eye=name==='eyes'
    const mat=new T.MeshStandardMaterial({map:maps[i+1],
      roughness:eye?.2:.56,side:T.DoubleSide,alphaTest:eye?.25:.34,alphaToCoverage:!eye})
    if(name==='brows'||name==='lashes'){
      mat.transparent=true;mat.depthWrite=false;mat.alphaTest=.035;mat.alphaToCoverage=false
      mat.color.set(0x5c4033)
    }
    if(name==='eyes'){
      mat.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float glint=pow(max(0.,dot(normal,normalize(vec3(.22,.31,1.)))),180.);
          outgoingLight+=vec3(.85)*glint;
          #include <opaque_fragment>`)
      }
    }
    if(name==='pony'||name==='bob'){
      mat.onBeforeCompile=s=>{
        s.uniforms.sway=sway
        s.vertexShader='uniform vec3 sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          vec3 transformed=position;
          float tip=1.-smoothstep(${name==='pony'?'43.,68.':'55.,66.'},position.y);
          transformed+=tip*sway*${name==='pony'?'1.':'.21'};
        `)
      }
      mat.customProgramCacheKey=()=>name
    }
    if(name==='lashes')mat.onBeforeCompile=s=>{
      s.uniforms.blink=u.blink
      s.vertexShader='attribute vec3 blinkDelta; uniform float blink;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+blinkDelta*blink;')
    }
    const obj=detail[name]=new T.Mesh(pieces(new T.BufferGeometry(),data),mat)
    head.add(obj)
  }
  const source=[-1,1].map(sign=>['shoulder','elbow','hand','upper-leg','knee','ankle'].map(k=>{
    const [x,y,z]=joints['l-'+k]
    return new V(sign*x,y,z)
  }))
  const neutral=new T.Color(0xffffff),natural=new T.Color('#c27b58')
  function update(p,pose,phase,time,q,shape,motion,rig,pelvis,bodies,glutes){
    const arms=['right','left'].map(s=>armPose(p,s,phase,time,q))
    const turn=new T.Euler((q?.nod||0)*rad-pose[3]*.52+(q?0:.023*Math.sin(2*time)),
      (q?.look||0)*rad-pose[4]*.72+(q?0:.042*Math.sin(.85*time)),-.56*pose[5],'YXZ')
    const chest=matrices[0].makeScale(1.13*shape.shoulder,1.23,1.15).setPosition(0,-38.65,-3)
    matrices[1].makeScale(1.1,1.15,1.19).setPosition(0,-39,-2.1).premultiply(pelvis)
    const pivot=new V(...joints.neck)
    matrices[2].makeRotationFromEuler(turn).scale(new V(1.105,1.105,1.105))
      .setPosition(pivot.clone().applyMatrix4(chest).sub(pivot.clone().applyMatrix4(matrices[2])))
    head.matrix.copy(matrices[2]).scale(new V(p.faceWidth/100,1,1))
    head.matrixWorldNeedsUpdate=true
    for(let i=0;i<2;i++){
      const [s,e,w,h,k,a]=source[i],{shoulder,elbow,wrist}=arms[i],{hip,knee,ankle}=rig.legs[i],j=3+4*i
      segmentMatrix(matrices[j],s,e,shoulder,elbow,1.12*shape.arm)
      segmentMatrix(matrices[j+1],e,w,elbow,wrist,1.09*shape.arm)
      segmentMatrix(matrices[j+2],h,k,hip,knee,1.12*shape.leg*(p.thigh/111)**.5).premultiply(pelvis)
      segmentMatrix(matrices[j+3],k,a,knee,ankle,1.09*shape.leg).premultiply(pelvis)
      for(const [index,b] of [[i,bodies[i]],[i+2,glutes[i]]]){
        u.drift.value[index].copy(b.marker()).sub(b.baseline).clampLength(0,4).multiplyScalar(.79)
      }
    }
    for(let i=0;i<5;i++)u.drift.value[i+4].fromArray(motion,i*3)
    u.core.value.set(shape.waist/shape.shoulder-1,shape.depth-1,.36+(p.breastSize-100)*.05)
    u.shape.value.set(shape.hip*p.pelvis/106-1,2.1+(p.buttSize-126)*.068+(p.buttDepth-109)*.06,0)
    u.headShape.value.set(p.faceWidth/100-1,p.jaw/100-1,0)
    sway.value.set(-motion[15]*14-motion[18]*7,1.4*Math.abs(motion[17]),-motion[17]*6-motion[20]*4).multiplyScalar(p.hairMotion/100)
    u.blink.value=q?0:Math.max(0,Math.cos(1.81*time+1.4))**240
    u.breathing.value=q?0:p.breath*.01*Math.sin(time*1.55)
    u.wrapLight.value=p.scattering*.01
    u.suit.value.set(p.tint)
    u.pants.value.set(p.bottomTint).multiplyScalar(.41)
    u.skinTone.value.set(p.skinColor)
    for(const c of ['r','g','b'])u.skinTone.value[c]=Math.pow(u.skinTone.value[c]/natural[c],.64)
    detail.eyes.material.color.set(p.eyeColor).lerp(neutral,.7)
    for(const name of hair){
      const obj=detail[name]
      obj.visible=name===p.hairstyle
      obj.material.color.set(p.hairColor).multiplyScalar(3.5).addScalar(.018)
      obj.material.color.b*=.62
    }
    return arms
  }
  return {group,update}
}
