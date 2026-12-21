import * as T from 'three'
import {clamp} from './physics.js'
import {lowerOutfit} from './hips.js'
import {Drape} from './drape.js'
import {SkinContact} from './contact.js'
import {cutSurface} from './patterns.js'

const waist=name=>({thong:-27,briefs:-25,dress:-13.7,suit:-14.4,leggings:-19,jeans:-23}[name]??-22)
export function lowerPattern(name){
  return (u,y,z)=>{
    const x=Math.abs(u),top=waist(name)-y
    let hem=y+({sport:52,shorts:58,leggings:120,jeans:121,rubber:54}[name]||48)
    if(['suit','briefs','thong'].includes(name)){
      const rear=z<0,thong=name==='thong'
      hem=Math.max(y+(rear&&!thong?47:45)-x*(rear&&!thong?.49:thong?2.1:.97),
        (thong?2.3:3.6)-top)
      if(thong&&rear)hem=Math.max(y+46-4.4*x,2-top,1-x)
      hem=Math.min(hem,y+47)
    }
    if(name==='harness')hem=Math.max(3-top,1.32-Math.abs(y+47),Math.min(y+47,1.12-Math.abs(x-12-.12*(y+32))))
    return Math.min(top,hem)
  }
}

// A continuous tube spanning both legs. Fit rings to the moving hip and
// thigh envelope, leaving space for folds instead of binding the hem to skin.
function skirt(source,name){
  const cols=72,rows=32,start=waist(name),end=name==='dress'?-64:-56
  const geo=new T.CylinderGeometry(1,1,1,cols,rows,true)
  const base=geo.attributes.position.array.slice(),normal=geo.attributes.normal.array.slice()
  const edge=new Float32Array(base.length/3),rx=new Float32Array(rows+1),front=rx.slice(),back=rx.slice()
  function fit(v){
    rx.fill(0);front.fill(0);back.fill(0)
    for(let i=0;i<v.length;i+=3){
      const j=Math.round((v[i+1]-start)/(end-start)*rows)
      if(j<0||j>rows)continue
      rx[j]=Math.max(rx[j],Math.abs(v[i]))
      front[j]=Math.max(front[j],v[i+2]);back[j]=Math.max(back[j],-v[i+2])
    }
    for(let j=0;j<=rows;j++){
      const y=start+(end-start)*j/rows,t=clamp((-y-15)/22,0,1)
      const w=Math.max(rx[j]+.35,12+7*t)+Math.max(0,-y-37)*.13
      const d=Math.max(back[j]+.4,9+6*t),f=Math.max(front[j]+.4,9+4*t)
      for(let k=0;k<=cols;k++){
        const a=k*Math.PI*2/cols,i=3*(j*(cols+1)+k),s=Math.sin(a),c=Math.cos(a)
        const ease=.19*t,fold=.46*t*(1+Math.cos(a*16+.04*y))
        base[i]=(w+fold)*s*(1+ease*c*c)
        base[i+1]=y
        base[i+2]=((c>0?f:d)+fold)*c*(1+ease*s*s)
        normal[i]=s;normal[i+1]=0;normal[i+2]=c
        edge[i/3]=Math.min(start-y,y-end)
      }
    }
  }
  fit(source.attributes.original.array)
  geo.setAttribute('original',new T.BufferAttribute(base.slice(),3))
  geo.setAttribute('edge',new T.BufferAttribute(edge,1))
  geo.setAttribute('tension',new T.BufferAttribute(edge.slice(),1))
  return {geo,base,normal,follow:()=>fit(source.attributes.position.array)}
}

const clearance={
  move(pos,{amount,grab}){
    const t=Math.abs(amount),sign=Math.sign(amount)
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],z=pos[i+2],y=pos[i+1]
      const weight=Math.exp(-((x-grab[0])**2+(y-grab[1])**2+(z-grab[2])**2)/200)
      const scale=1+Math.sin(t*Math.PI)*(.45+.15*weight)
      pos[i]*=scale;pos[i+2]*=scale
      pos[i+1]+=sign*(t*t*(sign>0?120:80)+weight*12*Math.sin(t*Math.PI))
    }
  }
}

export function lowerClothing(root){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true})
  // Resolve narrow stripes per pixel even on a coarse panel.
  const stripes={value:0}
  mat.onBeforeCompile=s=>{
    s.uniforms.stripes=stripes
    const coords='varying vec3 panelPoint;\n'
    s.vertexShader=coords+'attribute vec3 original;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n panelPoint=original;')
    s.fragmentShader=coords+'uniform float stripes;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(stripes>0.){
        float x=abs(panelPoint.x),z=abs(panelPoint.z),y=panelPoint.y;
        float aa=max(.04,fwidth(panelPoint.z)*.6);
        float line=(1.-smoothstep(1.-aa,1.+aa,z))*smoothstep(11.8,12.2,x);
        float pipe=abs(z-2.3-.6*sin(y*.12));
        float accent=(1.-smoothstep(.25-aa,.25+aa,pipe))*smoothstep(13.8,14.2,x);
        accent*=step(1.5,stripes)*(1.-smoothstep(-24.2,-23.8,y));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*1.72,line);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*2.1,accent);
      }`)
  }
  const mesh=new T.Mesh(new T.BufferGeometry(),mat)
  mesh.visible=false;root.add(mesh)
  const fill=new T.DirectionalLight(0xd0eafa,1.55)
  fill.position.set(1,.65,-1);fill.visible=false;root.add(fill)
  let drape,name,previous=0,removal,full,previousHeat
  function reset(){
    previousHeat=undefined
    fill.visible=mesh.visible=false;mesh.geometry.dispose()
    drape=name=removal=null
  }
  function update(source,p,time,drive,pull,replay,inertia,heat){
    const next=lowerOutfit(p)
    if(name!==next){
      reset();previous=time;name=next
      if(name==='none')return
      full=name==='dress'||name==='suit'
      const loose=name==='skirt'||name==='dress'
      const layer=loose?skirt(source,name):cutSurface(source,lowerPattern(name))
      const geo=mesh.geometry=layer.geo
      geo.setAttribute('color',new T.BufferAttribute(layer.base.slice(),3))
      const wide=source.userData.compact&&['jeans','leggings'].includes(name)
      drape=new Drape(layer,{id:loose?6:name==='harness'?4:1},loose,name==='harness'?1.65:wide?3.1:2.25)
      drape.contact=new SkinContact(source)
      for(let i=0;i<drape.anchor.length;i+=3)drape.anchor[i]=clamp((drape.rest[i+1]-waist(name)+5)/4,0,1)
      fill.visible=mesh.visible=true
    }
    if(!drape)return
    const params={...p,censor:true,pasties:'',fit:0,folds:p.bottomFolds,taut:p.bottomTight,slipRate:p.bottomSlip}
    removal=replay?.removal||((full||pull?.removal?.lower)?pull?.removal:null)
    const elapsed=clamp(time-previous,0,.075),steps=Math.ceil(elapsed*60-1e-6)
    previous=time
    drape.contact.update(params)
    drape.layer.follow()
    drape.sample()
    if(replay)drape.restore(replay.data,params)
    else for(let i=0;i<steps;i++)drape.step(elapsed/steps,params,drive,pull,inertia)
    drape.render(params,removal,clearance,false)
    stripes.value=heat?0:name==='leggings'?2:name==='sport'?1:0
    mat.color.set(heat?'#ffffff':full?p.tint:p.bottomTint)
    mat.roughness=['rubber','suit'].includes(name)?.15:name==='harness'?.35:.76
    // Ordinary panel colors are a function of rest coordinates only.
    if(!heat&&previousHeat===false)return
    previousHeat=heat
    const {original,edge,color,tension}=mesh.geometry.attributes
    for(let i=0;i<color.count;i++){
      const x=Math.abs(original.getX(i)),y=original.getY(i)
      const band=edge.getX(i),stress=Math.min(1,tension.getX(i)*5)
      const seam=band<.72||Math.abs(y-waist(name)+2.1)<.23
      const denim=name==='jeans'?.14*Math.sin(x*8+y*6):0
      const panel=name==='leggings'&&y<-24&&x>14
      const knit=name==='leggings'?.024*Math.cos(3*x-4*y):0
      const light=(seam?.54:panel?.82:1)+denim+knit
      if(heat)color.setXYZ(i,.1+stress,.67-.36*stress,.85-.68*stress)
      else color.setXYZ(i,light,light,light)
    }
    color.needsUpdate=true
  }
  function pick(ray){
    if(!drape)return
    const hit=ray.intersectObject(mesh,false)[0]
    if(!hit)return
    const point=root.worldToLocal(hit.point)
    const vertex=new T.Vector3(),dist=i=>vertex.fromBufferAttribute(mesh.geometry.attributes.position,i).distanceToSquared(point)
    const index=[hit.face.a,hit.face.b,hit.face.c].sort((a,b)=>dist(a)-dist(b))[0]
    return {lower:true,full,point,normal:hit.normal.normalize(),index,drape,distance:hit.distance}
  }
  return {update,reset,pick,snapshot:live=>drape?{data:live?drape.live():drape.pack(),
    removal:!live&&removal?{amount:removal.amount,grab:removal.grab}:null}:null}
}
