import * as T from 'three'

// Split an edge once, even when two triangles use it in reverse order. The
// midpoint follows the endpoint tangent planes. Keep all UV seams and carry
// the four strongest bone influences across each new point.
export function refine(source){
  const count=source.attributes.position.count,indices=source.index.array
  const edges=new Map(),pairs=[]
  function middle(a,b){
    const key=Math.min(a,b)*count+Math.max(a,b)
    if(edges.has(key))return edges.get(key)
    const i=count+pairs.length/2
    edges.set(key,i);pairs.push(a,b)
    return i
  }
  const output=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2],ab=middle(a,b),bc=middle(b,c),ca=middle(c,a)
    output.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca)
  }
  const result=new T.BufferGeometry()
  result.setIndex(output)
  for(const [name,attr] of Object.entries(source.attributes)){
    const {array,itemSize}=attr
    const v=new array.constructor((count+pairs.length/2)*itemSize)
    v.set(array)
    result.setAttribute(name,new T.BufferAttribute(v,itemSize))
    if(name==='skinWeight'||name==='skinIndex')continue
    for(let i=0,j=array.length;i<pairs.length;i+=2){
      const a=pairs[i]*itemSize,b=pairs[i+1]*itemSize
      for(let k=0;k<itemSize;k++)v[j++]=(array[a+k]+array[b+k])*.5
    }
  }
  const {position,normal,skinIndex,skinWeight}=result.attributes
  const p=position.array,n=normal.array,ids=skinIndex.array,w=skinWeight.array
  const blend=new Float32Array(11)
  for(let i=0;i<pairs.length;i+=2){
    const a=pairs[i],b=pairs[i+1],j=count+i/2
    let da=0,db=0
    for(let k=0;k<3;k++){
      const d=p[b*3+k]-p[a*3+k]
      da+=n[3*a+k]*d;db+=n[3*b+k]*d
    }
    for(let k=0;k<3;k++)p[3*j+k]+=(db*n[3*b+k]-da*n[3*a+k])*.125
    blend.fill(0)
    for(let k=0;k<4;k++){
      blend[ids[4*a+k]]+=w[4*a+k]
      blend[ids[4*b+k]]+=w[4*b+k]
    }
    let total=0
    for(let k=0;k<4;k++){
      let best=0
      for(let h=1;h<blend.length;h++)if(blend[h]>blend[best])best=h
      ids[4*j+k]=best;w[4*j+k]=blend[best]
      total+=blend[best];blend[best]=0
    }
    for(let k=0;k<4;k++)w[4*j+k]/=total
  }
  result.normalizeNormals()
  return result
}

// Small periodic fields for pore relief, pigment variation and interlocking
// threads. Hardware mipmaps average the fine structure outside close-ups.
export function microSurface(){
  let seed=18471
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const size=256,data=new Uint8Array(size*size*4)
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*Math.PI/4,v=y*Math.PI/8
    data[i++]=255*random()
    data[i++]=255*random()
    data[i++]=255*random()
    data[i++]=128+96*Math.sin(u+.94*Math.cos(v))*Math.cos(v)+24*Math.sin(2*u-v)
  }
  const map=new T.DataTexture(data,size,size)
  map.generateMipmaps=true
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// The eye atlas has a separate transparent corneal shell. Keep the original
// cutout and model its catchlights on the convex surface above each iris.
export function eyeMaterial(mat,iris){
  mat.roughness=.39
  mat.onBeforeCompile=s=>{
    s.uniforms.iris=iris
    s.fragmentShader='uniform vec3 iris;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 uv=vMapUv;
        vec2 center=uv.y>.5?vec2(.292,.706):vec2(.706,.292);
        vec2 eye=(uv-center)/.108;
        float radius=length(eye);
        float rim=1.-smoothstep(.96,1.06,radius);
        float fiber=dot(diffuseColor.rgb,vec3(.29,.58,.13));
        float pupil=smoothstep(.41,.49,radius);
        vec3 color=(.018+iris*.39)*(.23+fiber*2.45)*(.84+.25*eye.y);
        color*=1.-.82*smoothstep(.74,.96,radius);
        vec3 whites=diffuseColor.rgb*vec3(1.12,1.06,1.03);
        whites*=1.-.34*smoothstep(1.06,2.25,radius);
        color+=vec3(.052,.026,.005)*(1.-smoothstep(.46,.72,radius));
        diffuseColor.rgb=mix(whites,mix(vec3(.004,.005,.006),color,pupil),rim);
        diffuseColor.rgb*=.57+.43*smoothstep(-.68,.23,eye.y);
      `)
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 ray=normalize(vec3(eye.x,-eye.y,2.05));
          vec3 halfDir=normalize(directionalLights[0].direction+normalize(vViewPosition));
          vec2 box=abs(ray.xy-halfDir.xy);
          float glint=1.-smoothstep(.036,.093,max(box.x,box.y*.78));
          float fill=1.-smoothstep(.021,.069,length(ray.xy-vec2(.14,-.085)));
          outgoingLight+=rim*(glint*.72+fill*.48)*directionalLights[0].color;
        #endif
        #include <opaque_fragment>`)
  }
}

// Sweep strand coordinates around the crown, switching to vertical strands
// below the nape. Filter both scales of highlights through the same mip chain.
export function hairMaterial(mat,name,sway,micro){
  mat.roughness=.63
  mat.customProgramCacheKey=()=>name
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{sway,micro})
    s.vertexShader='uniform vec3 sway; varying vec3 rootP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      rootP=position;
      vec3 transformed=position;
      float tip=1.-smoothstep(${name==='pony'?'43.,68.':'55.,66.'},position.y);
      transformed+=tip*sway*${name==='pony'?'1.':name==='bob'?'.21':'0.'};
    `)
    s.fragmentShader='uniform sampler2D micro; uniform mat3 normalMatrix; varying vec3 rootP;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 p=rootP-vec3(0.,68.,2.5);
        float arc=atan(p.x,p.y+1.5)*8.+.09*sin(p.z+1.2*p.x);
        // The tail hangs behind the crown, including above the nape.
        float swept=smoothstep(-6.,-1.,p.y)*smoothstep(-9.4,-7.6,p.z);
        float lane=mix(p.x+.55*p.z+.12*sin(.51*p.y),arc,swept);
        vec2 locks=vec2(lane,p.z*.7+p.y*.5);
        float strand=texture2D(micro,locks*vec2(.07,.003)).r-.5;
        float tuft=texture2D(micro,locks*vec2(.016,.0014)).g-.5;
        float fine=texture2D(micro,locks*vec2(.147,.0025)).b-.5;
        float grain=strand+.58*tuft+.62*fine;
        diffuseColor.rgb*=max(.16,.68+1.09*grain);
      `).replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 halfDir=normalize(directionalLights[0].direction+normalize(vViewPosition));
          float lobe=dot(normal,halfDir)+.08*grain;
          float sheen=pow(clamp(lobe,0.,1.),13.);
          // A broad highlight across the swept-back fibres.
          vec3 axis=normalize(normalMatrix*vec3(.001,swept-1.,-swept));
          vec3 tangent=axis-dot(axis,normal)*normal;
          float alignment=dot(tangent,halfDir);
          float ribbon=exp(-22.*alignment*alignment)*max(0.,lobe);
          float edge=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
          outgoingLight*=.84+.38*grain;
          outgoingLight+=directionalLights[0].color*(.012*sheen+.009*edge+.024*ribbon)*(.84+grain);
        #endif
        #include <opaque_fragment>`)
  }
}

// A few loose locks along the temples break up the outline of the pulled-back
// styles. Each strand tapers along a curve in head space. Batch both sides in
// one mesh and move just the free ends with the existing hair motion.
export function templeLocks(sway){
  const positions=[],colors=[],indices=[],weights=[]
  let seed=938
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const profiles=[
    [[3.89,74.6,10.1],[5.42,72.3,10.84],[6.35,69.9,10.86],[6.51,67.6,10.29],[6.07,65.4,10.44],[6.16,63.55,10.63],[6.76,61.68,9.84]],
    [[5.32,72.5,9.25],[6.18,70.87,9.33],[6.74,68.64,8.91],[6.98,66.25,8.03],[6.68,64.48,7.81]],
    [[6.36,69,6.6],[6.7,67.4,7.51],[6.58,66.26,7.56],[6.65,65.31,7.21]]
  ]
  const segments=18
  for(const side of [-1,1])for(const [layer,path] of profiles.entries()){
    for(let i=0;i<11;i++){
      const offset=random()-.5,depth=random()-.5
      const radius=i<4?.069:.016+random()*.022
      const light=.29+random()**2*1.53
      const length=.76+random()*.24
      const curve=new T.CatmullRomCurve3(path.map(([x,y,z],j)=>
        new T.Vector3(side*(x+offset*.41+.16*Math.sin(j+offset*4)),
          y+(side===1?.43:0)*j/path.length,z+depth*.4+offset*.19*j)))
      const first=positions.length/3
      for(let j=0;j<=segments;j++){
        const t=j/segments,p=curve.getPoint(t*length),r=radius*(1.-t*t)
        for(let k=0;k<3;k++){
          const a=k*2*Math.PI/3
          positions.push(p.x+r*Math.cos(a),p.y,p.z+r*Math.sin(a))
          colors.push(light,light,light)
          weights.push(t*t*.078/(layer+1))
          if(j===segments)continue
          const a0=first+j*3+k,b0=first+j*3+(k+1)%3
          indices.push(a0,b0,a0+3,b0,b0+3,a0+3)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('freedom',new T.Float32BufferAttribute(weights,1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({roughness:.55,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.sway=sway
    s.vertexShader='uniform vec3 sway; attribute float freedom;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','vec3 transformed=position+sway*freedom;')
  }
  return new T.Mesh(geo,mat)
}
