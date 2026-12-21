import {refine,microSurface,eyeMaterial,hairMaterial,templeLocks} from './finish.js'
import * as T from 'three'
import {decodePack} from './hdPack.js'
import {armPose} from './performance.js'

const V=T.Vector3,M=T.Matrix4,rad=Math.PI/180
const uniform=value=>({value})
const vec=()=>uniform(new V())
const params=()=>({roots:uniform(new T.Color()),bun:uniform(0),micro:uniform(microSurface()),suit:uniform(new T.Color()),pants:uniform(new T.Color()),skinTone:uniform(new T.Color()),
  blink:uniform(0),core:vec(),shape:vec(),headShape:vec(),breathing:uniform(0),wrapLight:uniform(0),
  drift:uniform(Array.from({length:9},()=>new V()))})

// In the atlas only the face uses a skin texture. The training suit is the
// actual outer mesh and remains opaque independently of the clothing solver.
function textile(map,u,depth){
  const mat=new T.MeshStandardMaterial({map,roughness:.64})
  const deform=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader=`attribute vec2 makeupUV; varying vec2 beautyUV; attribute float visibility; varying float exposure; attribute vec3 blinkDelta; uniform float blink; uniform vec3 core,shape,headShape,drift[9];
      uniform float breathing;
      varying vec3 rest;
      varying float arm;
      `+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position+blinkDelta*blink;
      rest=position;
      exposure=visibility;
      beautyUV=makeupUV;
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
  }
  depth.onBeforeCompile=deform
  mat.onBeforeCompile=s=>{
    deform(s)
    s.fragmentShader=`varying vec3 rest;
      varying float exposure;
      uniform sampler2D micro,makeup; varying vec2 beautyUV;
      float patchAt(vec2 d){return exp(-dot(d,d));}
      varying float arm;
      uniform vec3 suit,pants,skinTone,roots;
      uniform float wrapLight,bun;
      float stripe(float d,float r){return 1.-smoothstep(r,r+max(.025,fwidth(d)),abs(d));}
      `+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 p=rest;
      float x=abs(p.x),y=p.y,z=p.z;
      float wrist=dot(vec3(x,y,z)-vec3(42.27,15.94,16.02),vec3(.52,-.56,.64));
      float collar=y-56.2+.076*z;
      float face=smoothstep(-.05,.06,collar);
      float hands=step(.6,arm)*smoothstep(-1.6,-1.42,wrist);
      float skin=max(face,hands);
      vec3 complexion=vec3(0.);
      float lips=0.,nose=0.,pigmentNoise=0.;
      vec2 clothUV=vec2(p.x+z*.68,y+z*.22);
      vec2 faceUV=vec2(p.x+z*.4,y+z*.15);
      vec4 grain=texture2D(micro,mix(clothUV*.166,faceUV*.24,skin))-.5;
      float frontMask=smoothstep(6.,11.,z);
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec2 du=dFdx(beautyUV),dv=dFdy(beautyUV);
      float rootLod=log2(max(1.,length(fwidth(p)) * 15.));
      if(skin>0.){
        complexion=textureGrad(map,vMapUv,dx,dy).rgb;
        // Fade to the neck tone before the edge of the original atlas.
        float atlas=smoothstep(.0,.045,vMapUv.x)*smoothstep(58.,62.,y);
        complexion=mix(vec3(.61,.35,.225),complexion,atlas);
        complexion*=skinTone;
        vec3 pigment=textureLod(micro,faceUV*.018,0.).rgb-.5;
        float cheek=patchAt(vec2((x-4.1)*.46,(y-65.3)*.8))*frontMask;
        lips=patchAt(vec2(x*.48,(y-62.4)*1.64))*frontMask;
        nose=patchAt(vec2(x*.9,(y-65.2)*.8))*frontMask;
        float brow=patchAt(vec2((x-3.)*.48,(y-68.36)*1.12))*frontMask;
        pigmentNoise=dot(pigment,vec3(.44,.32,.24));
        complexion*=vec3(.97,.947,.941)+vec3(.06,-.1,-.075)*cheek+vec3(.01,-.07,-.05)*nose;
        complexion*=1.+.18*grain.z+.15*pigmentNoise;
        complexion*=1.-.28*brow;
        // UVs follow the bind mesh through expressions. Blend out before
        // the temples and under the chin, retaining the wraparound atlas.
        float coverage=smoothstep(8.3,11.3,z)*smoothstep(58.55,59.8,y)
          *(1.-smoothstep(72.7,74.55,y))*(1.-smoothstep(5.12,6.36,x));
        float jawEdge=5.85-.086*pow(max(65.8-y,0.),2.);
        coverage*=1.-smoothstep(jawEdge-1.6,jawEdge+.02,x);
        vec3 paint=textureGrad(makeup,beautyUV,du,dv).rgb;
        float contourLight=patchAt(vec2((x-3.8)*.54,(y-64.)*.56));
        paint*=vec3(1.13,1.23,1.32)+vec3(.14,.36,.37)*contourLight;
        complexion=mix(complexion*vec3(.98,.94,.91),paint*skinTone,coverage*.96);
        complexion*=1.-.31*smoothstep(71.,74.8,y);
        // Blend the first rows of fine temple hairs into the scalp.
        float contour=74.63+.09*sin(p.x*2.37)+.065*sin(p.x*4.1)-x*x*(.032+.00182*x*x);
        float scalp=(y-contour)/max(1.,x*.35);
        float lane=atan(p.x,max(.001,y-66.5))*8.+.09*sin(z-2.5+1.2*p.x);
        vec2 locks=vec2(lane,(z-2.5)*.7+(y-68.)*.5);
        float rootNoise=textureLod(micro,locks*vec2(.07,.003),rootLod).r-.5;
        float tuft=textureLod(micro,locks*vec2(.016,.0014),max(0.,rootLod-2.)).g-.5;
        float hairline=smoothstep(-.77,.02,scalp+.46*rootNoise+.25*tuft);
        hairline*=smoothstep(7.4-.72*bun,8.95-.65*bun,z)*smoothstep(66.,69.,y);
        complexion=mix(complexion,(.008+roots*vec3(1.88,1.61,.65))*(1.+rootNoise+.68*tuft),.98*hairline);
      }
      float band=y-14.+.012*x*x;
      float front=smoothstep(5.,9.,z);
      vec3 fabric=mix(pants,suit,max(smoothstep(0.,.14,band),smoothstep(.3,.7,arm)));
      fabric=vec3(.009,.009,.014)+fabric*.104;
      float panel=z-2.2-.005*pow(max(y-12.,0.),2.);
      float legSeam=z-(2.5-1.8*sin(y*.095));
      float line=mix(legSeam,panel,smoothstep(12.,16.,y));
      float side=smoothstep(9.,14.,x)*(1.-smoothstep(.32,.8,arm));
      float piping=stripe(line,1.35)*side;
      fabric+=.32*piping*suit;
      fabric+=vec3(.52,.45,.35)*stripe(line-1.25,.085)*side;
      float belt=stripe(band+1.8,1.9)*(1.-arm);
      fabric*=1.-.36*belt;
      float seams=stripe(band,.12)+stripe(band+3.7,.09);
      fabric+=.012*seams*(1.-arm);
      float shoulderSeam=y-54.7+1.15*x+.08*z;
      float raglan=stripe(shoulderSeam,.105)*smoothstep(34.,43.,y);
      float stitch=stripe(shoulderSeam+.3,.045)*smoothstep(34.,43.,y);
      fabric*=1.-.56*raglan;
      fabric+=.028*stitch*(.72+.28*cos(x*21.));
      float zip=smoothstep(2.,6.,z)*smoothstep(30.,31.,y);
      fabric=mix(fabric,vec3(.014,.023,.034),zip*stripe(x,.32));
      float teeth=zip*stripe(x,.135);
      float pull=zip*stripe(x,.29)*stripe(y-52.93,.91);
      float slider=zip*stripe(x,.36)*stripe(y-53.95,.32);
      slider+=pull*(1.-stripe(x,.146)*stripe(y-52.8,.51));
      fabric+=vec3(.18,.135,.083)*teeth*(.68+.32*sin(y*30.))+vec3(.35,.25,.145)*slider;
      fabric*=1.-.48*max(stripe(collar+1.7,1.7),arm*stripe(wrist+3.,1.58));
      float logo=stripe(x-7.8+.55*(y-39.),.16)+stripe(x-8.5+.55*(y-39.),.16);
      fabric+=vec3(.65,.51,.31)*min(logo,1.)*stripe(y-39.,.8)*step(0.,p.x)*front;
      // Shallow, asymmetric creases near the cuffs, waist and knees.
      float diagonal=x*.18+p.x*.12+sin(x*.43+z*.25);
      float fold=sin(y*2.46+diagonal)*.55+.29*sin(y*4.67-diagonal)+.16*cos(y*1.22+z);
      float tension=exp(-.063*pow(abs(y-18.-.1*p.x),2.))+.82*exp(-.065*pow(abs(y+38.),2.));
      tension=mix(tension,.7*exp(-.08*pow(abs(wrist+6.),2.))+.6*exp(-.13*pow(abs(y-31.),2.)),arm);
      tension+=.38*exp(-.32*pow(abs(collar+2.),2.));
      float edge=raglan+.52*seams*(1.-arm)+.5*stripe(line-1.25,.18)*side;
      float weave=grain.w;
      fabric*=1.+.16*weave+.14*fold*tension+.025*sin(.95*y+.48*z+.27*x);
      float relief=mix(.143*tension*fold+.016*weave-.047*edge+.043*teeth+.15*slider+.076*zip*stripe(x,.33),
        .006*grain.z+.003*pigmentNoise,skin);
      fabric*=1.-.37*(1.-smoothstep(0.,6.,x))*smoothstep(-27.,-7.,y)*(1.-smoothstep(-5.,2.,y));
      fabric*=1.-.23*patchAt(vec2((x-14.5)*.35,(y-38.)*.26))*(1.-frontMask);
      diffuseColor.rgb=mix(fabric,complexion,skin);
      `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(.66+.05*belt-.28*slider,
        .49-.135*lips-.095*nose+.055*grain.z,skin);
      `).replace('#include <normal_fragment_maps>',`
      // Screen-space surface gradient, following the deformed material.
      vec3 sx=-dFdx(vViewPosition),sy=-dFdy(vViewPosition);
      vec3 rx=cross(sy,normal),ry=cross(normal,sx);
      float det=dot(sx,rx);
      vec3 grad=rx*dFdx(relief)+ry*dFdy(relief);
      normal=normalize(normal-grad*sign(det)/max(abs(det),1.e-6));
      `).replace('#include <aomap_fragment>',`
      float openness=mix(.19,1.,smoothstep(.02,.98,exposure));
      reflectedLight.indirectDiffuse*=openness;
      reflectedLight.directDiffuse*=mix(.63,1.,openness);
      reflectedLight.directSpecular*=openness;
      `).replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float nl=dot(normal,directionalLights[0].direction);
        float wrap=max(0.,(nl+.48)/1.48)-max(0.,nl);
        outgoingLight+=openness*skin*wrapLight*diffuseColor.rgb*vec3(.95,.43,.29)*wrap*directionalLights[0].color;
        // Wide softbox reflection and a grazing sheen on the knit.
        vec3 viewDir=normalize(vViewPosition);
        vec3 halfDir=normalize(viewDir+directionalLights[0].direction);
        float broad=pow(max(0.,dot(normal,halfDir)),18.);
        float sheen=pow(1.-clamp(dot(normal,viewDir),0.,1.),3.);
        vec3 clothLight=vec3(.017,.026,.035)*sheen+.175*broad*fabric;
        outgoingLight+=openness*directionalLights[0].color*mix(clothLight,
          vec3(.025,.019,.015)*broad,skin);
      #endif
      // A soft shoulder preserves color near the display white point.
      vec3 lightPeak=max(outgoingLight-.69,vec3(0.));
      outgoingLight-=lightPeak-lightPeak/(1.+lightPeak*3.2);
      #include <opaque_fragment>`)
  }
  return mat
}

function pieces(geo,data){
  for(const key of ['position','normal','uv','makeupUV','skinIndex','skinWeight','blinkDelta']){
    if(data[key])geo.setAttribute(key,new T.BufferAttribute(data[key],key==='uv'||key==='makeupUV'?2:key.startsWith('skin')?4:3))
  }
  geo.setIndex(new T.BufferAttribute(data.index,1))
  return geo
}
async function texture(data,type='image/webp'){
  const img=new Image()
  const url=URL.createObjectURL(new Blob([data],{type}))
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
  const hair=['pony','bun','bob'],names=['eyes','lashes',...hair]
  const [makeup,...maps]=await Promise.all([texture(parts.athlete.makeup,'image/png'),
    ...[parts.athlete,...names.map(k=>parts[k])].map(data=>texture(data.texture))])
  u.makeup=uniform(makeup)
  const coarse=pieces(new T.BufferGeometry(),parts.athlete)
  const visibility=Float32Array.from(atob(HD_VISIBILITY),c=>c.charCodeAt(0)/255)
  coarse.setAttribute('visibility',new T.BufferAttribute(visibility,1))
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  const body=new T.SkinnedMesh(coarse,textile(maps[0],u,depth))
  body.customDepthMaterial=depth
  const iris=uniform(new T.Color())
  let smooth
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
    if(name==='lashes'){
      mat.transparent=true;mat.depthWrite=false;mat.alphaTest=.035;mat.alphaToCoverage=false
      mat.color.set(0x211114)
    }
    if(eye)eyeMaterial(mat,iris)
    if(hair.includes(name))hairMaterial(mat,name,sway,u.micro)
    if(name==='lashes')mat.onBeforeCompile=s=>{
      s.uniforms.blink=u.blink
      s.vertexShader='attribute vec3 blinkDelta; uniform float blink;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+blinkDelta*blink;')
    }
    const obj=detail[name]=new T.Mesh(pieces(new T.BufferGeometry(),data),mat)
    head.add(obj)
  }
  const locks=templeLocks(sway)
  head.add(locks)
  const hoop=new T.TorusGeometry(.55,.096,8,28)
  const gold=new T.MeshStandardMaterial({color:0xe9b778,roughness:.23,metalness:.56})
  for(const side of [-1,1]){
    const earring=new T.Mesh(hoop,gold)
    earring.position.set(side*7.02,62.95,4.54)
    earring.rotation.y=side*.79
    head.add(earring)
  }
  const source=[-1,1].map(sign=>['shoulder','elbow','hand','upper-leg','knee','ankle'].map(k=>{
    const [x,y,z]=joints['l-'+k]
    return new V(sign*x,y,z)
  }))
  const natural=new T.Color('#c27b58')
  function update(p,pose,phase,time,q,shape,motion,rig,pelvis,bodies,glutes,fine){
    if(fine&&!smooth)smooth=refine(coarse)
    body.geometry=fine?smooth:coarse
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
    u.blink.value=.135+(q?0:.865*Math.max(0,Math.cos(1.81*time+1.4))**240)
    u.breathing.value=q?0:p.breath*.01*Math.sin(time*1.55)
    u.wrapLight.value=p.scattering*.01
    u.suit.value.set(p.tint)
    u.pants.value.set(p.bottomTint).multiplyScalar(.41)
    u.skinTone.value.set(p.skinColor)
    for(const c of ['r','g','b'])u.skinTone.value[c]=Math.pow(u.skinTone.value[c]/natural[c],.64)
    iris.value.set(p.eyeColor)
    u.roots.value.set(p.hairColor)
    u.bun.value=+(p.hairstyle==='bun')
    locks.visible=p.hairstyle!=='bob'
    locks.material.color.copy(u.roots.value).multiplyScalar(1.9)
    locks.material.color.b*=.37
    for(const name of hair){
      const obj=detail[name]
      obj.visible=name===p.hairstyle
      obj.material.color.set(p.hairColor).multiplyScalar(3.5).addScalar(.018)
      obj.material.color.b*=.32
      obj.material.color.r*=1.32
    }
    return arms
  }
  return {group,update}
}
