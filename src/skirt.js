import * as T from 'three'
import {clothNormals} from './clothNormals.js'

// The skirt starts at the natural waist. Its lower rings can swing freely
// below the cropped torso. The upper rings have clearance around the hips.
export function makeSkirt(root,heat={value:0}){
  const rings=24,sides=112
  const geo=new T.PlaneGeometry(1,1,sides,rings)
  geo.setAttribute('tension',new T.BufferAttribute(new Float32Array(geo.attributes.position.count),1))
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{heat,tint:{value:new T.Vector3()},fitted:{value:false}},
    vertexShader:`
      attribute float tension;
      varying float load;
      varying vec3 N,V;
      varying vec2 tex;
      void main(){
        load=tension;
        N=normalMatrix*normal;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        V=-pos.xyz;tex=uv;gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying float load;
      uniform float heat;
      varying vec3 N,V;varying vec2 tex;
      uniform vec3 tint;uniform bool fitted;
      void main(){
        vec3 n=normalize(N),v=normalize(V),light=normalize(vec3(-.53,.87,.53));
        float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        float t=1.-tex.y;
        vec3 base=tint;
        if(fitted)base*=.92+.08*cos(900.*tex.x);
        else if(t<.112){
          base*=.64;
          if(abs(t-.095)<.005||abs(t-.012)<.005)base=mix(tint,vec3(1.,.84,.53),.67);
        }
        if(t>.97)base*=.7;
        vec3 color=base*(.42+.58*max(0.,dot(n,light))+.12*n.y);
        color+=rim*vec3(.12,.2,.27)+(fitted?.06:.24)*pow(max(0.,dot(n,normalize(v+light))),22.);
        if(heat>.5){
          vec3 cool=mix(vec3(.13,.34,.68),vec3(.13,.88,.73),smoothstep(0.,.12,load));
          color=mix(color,mix(cool,vec3(1.,.22,.11),smoothstep(.12,.45,load)),.78);
        }
        gl_FragColor=vec4(color,1.);
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  root.add(mesh)
  function update(item,tint,swing){
    mesh.visible=!!item?.skirt
    if(!mesh.visible)return
    const fitted=item.id===7
    mat.uniforms.fitted.value=fitted
    mat.uniforms.tint.value.copy(tint)
    const attr=geo.attributes.position
    for(let j=0;j<=rings;j++){
      const t=j/rings,fall=t*(fitted?26:32)
      const hip=Math.min(1,fall/16),curve=hip*hip*(3-2*hip)
      const free=Math.max(0,(t-.5)*2)**2
      for(let i=0;i<=sides;i++){
        const a=2*Math.PI*i/sides
        const wave=Math.cos(14*a+.48*t)+.23*Math.sin(28*a-.32*t)
        const fold=fitted?0:t*t*(wave*1.15+5.7)
        const rx=12.43+6.45*curve+fold,rz=9.73+3.48*curve+fold
        attr.setXYZ(j*(sides+1)+i,rx*Math.sin(a)+free*swing[0],
          -13.3-fall+(fitted?0:.4*t*t*wave),rz*Math.cos(a)+free*swing[1])
      }
    }
    attr.needsUpdate=true
    clothNormals(geo)
  }
  update.mesh=mesh
  return update
}
