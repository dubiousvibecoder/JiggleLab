import * as T from 'three'

// One optional full-screen pass. Opposite depth samples cancel the slope
// of planar surfaces. Only nearby occluders contribute to contact shading.
const fragmentShader=`
uniform sampler2D colorMap, depthMap;
uniform vec2 pixel;
uniform float nearPlane,farPlane,focus,aperture,ao;
varying vec2 at;
float distanceAt(vec2 p){
  return nearPlane*farPlane/(farPlane-texture2D(depthMap,p).r*(farPlane-nearPlane));
}
void main(){
  vec4 color=texture2D(colorMap,at);
  float distance0=distanceAt(at);
  float shade=0.;
  if(ao>0. && distance0<farPlane*.97){
    for(int i=0;i<8;i++){
      float a=float(i)*2.4;
      vec2 offset=vec2(cos(a),sin(a))*pixel*(2.+1.25*float(i));
      float d1=distance0-distanceAt(at+offset);
      float d2=distance0-distanceAt(at-offset);
      float nearHit=max(d1,d2);
      shade+=smoothstep(.35,5.,d1+d2)*(1.-smoothstep(9.,32.,nearHit));
    }
  }
  float radius=aperture*min(11.,abs(1.-focus/distance0)*35.);
  if(radius>.45){
    float weight=1.;
    for(int i=0;i<20;i++){
      float a=float(i)*2.39996;
      vec2 sampleAt=at+pixel*radius*sqrt((float(i)+.5)/20.)*vec2(cos(a),sin(a));
      float z=distanceAt(sampleAt);
      float w=smoothstep(-22.,-3.,z-distance0);
      color+=texture2D(colorMap,sampleAt)*w;
      weight+=w;
    }
    color/=weight;
  }
  color.rgb*=1.-.09*ao*shade;
  gl_FragColor=color;
  #include <colorspace_fragment>
}`

export function lens(renderer){
  let target
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const u={colorMap:{value:null},depthMap:{value:null},pixel:{value:new T.Vector2()},
    nearPlane:{value:1},farPlane:{value:1},focus:{value:0},aperture:{value:0},ao:{value:0}}
  const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader})
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  return (scene,camera,p,aim)=>{
    if(p.region!=='full'||(!p.occlusion&&!p.aperture)){
      if(target){target.dispose();target=null}
      renderer.render(scene,camera)
      return
    }
    const {width,height}=renderer.domElement
    if(!target){
      target=new T.WebGLRenderTarget(width,height,{depthTexture:new T.DepthTexture(width,height)})
      u.colorMap.value=target.texture
      u.depthMap.value=target.depthTexture
    }
    target.setSize(width,height)
    u.pixel.value.set(1/width,1/height)
    u.nearPlane.value=camera.near;u.farPlane.value=camera.far
    u.focus.value=Math.max(camera.near,camera.position.distanceTo(aim)+p.focusDepth)
    u.ao.value=p.occlusion*.01;u.aperture.value=p.aperture*.01
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(screen,ortho)
  }
}
