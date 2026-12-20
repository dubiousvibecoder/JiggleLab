// Shading of the separate garment in its undeformed material coordinates.
export const finish=`
uniform float cloth,hem;
uniform vec3 apex[2];
uniform vec3 tint;
float lineAt(float v,float h){return 1.-smoothstep(h,h+.09,abs(v));}
vec3 garmentColor(vec3 p,vec3 n,vec3 eye,vec3 key,float edge){
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 a=p.x>0.?apex[1]:apex[0];
  float u=x-abs(a.x),dy=y-a.y;
  float facing=smoothstep(3.,7.,z);
  float diffuse=.42+.58*max(0.,dot(n,key))+.12*n.y;
  float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  float shine=max(dot(n,normalize(key+eye)),0.);
  vec3 gold=vec3(.98,.75,.39);
  vec3 thread=mix(tint,vec3(.99,.9,.79),.47);
  vec3 dye=tint;
  float seam=0.,metal=0.,accent=0.;
  float gloss=.075;
  float warp=sin(16.*p.x+1.6*sin(y*2.))*sin(18.*y);
  if(cloth==1.){
    seam=max(lineAt(y-hem-1.65,.1),lineAt(edge,.24));
    thread=vec3(.36,.93,.82);
    float knit=warp*(1.-smoothstep(.15,.5,fwidth(y)));
    dye*=1.-.28*step(y,hem+1.48)+.07*knit;
    float panel=smoothstep(11.,11.4,x-.18*y);
    dye*=1.-.19*panel;
    seam=max(seam,.67*lineAt(x-.18*y-11.,.105)*facing);
  }else if(cloth==2.||cloth==3.){
    float cupSeam=dy+.6*(a.y-hem)-.067*u*u;
    seam=max(lineAt(cupSeam,.075)*facing,lineAt(y-hem-1.2,.085));
    if(cloth==2.){
      gloss=.2;
      seam=max(seam,lineAt(u+.24*dy,.045)*facing*step(hem+2.5,y)*step(dy,2.2)*.64);
      // The front clasp is a separate pair of meshes.
    }else{
      vec2 q=mod(vec2(x+.32*y,y)+1.3,2.6)-1.3;
      float flower=length(q)-.74-.27*cos(5.*atan(q.y,q.x+.0001));
      seam=max(seam,.52*lineAt(flower,.065));
      dye*=.84+.12*warp;
      seam=max(seam,lineAt(edge-.35-.22*sin(5.*x),.065));
    }
  }else if(cloth==4.||cloth==5.){
    gloss=.28;
    float rivet=length(vec2(x-10.-.08*(y-12.),mod(y+1.,3.)-1.5));
    metal=max(lineAt(rivet,.17),lineAt(length(vec2(x-10.,y-hem-1.5))-1.,.24));
    float ring=length(vec2(x,cloth==4.?dy+1.5:abs(dy)-4.9));
    if(cloth==5.)metal=max(metal,lineAt(length(vec2(x-6.8,dy)),.26)*facing);
    metal=max(metal,lineAt(ring-1.,.24)*facing);
    seam=.68*lineAt(edge-.24,.025)*step(0.,sin(10.*(x+y)));
    dye*=.88+.1*warp;
  }else if(cloth==6.){
    gloss=.24;
    float wrap=y-1.43*p.x-a.y+2.2;
    seam=lineAt(wrap,.18)*facing;
    dye*=1.-.18*smoothstep(-.3,.2,wrap)*facing;
    dye*=1.+.09*cos(3.*y-1.5*x)*smoothstep(-3.,-1.,-y);
  }else if(cloth==7.){
    dye*=.92+.08*cos(9.*x+z*.45);
    seam=.7*lineAt(edge-.4,.12);
  }else if(cloth==8.||cloth==9.){
    vec3 reflection=reflect(-eye,n);
    float strip=pow(max(0.,dot(reflection,normalize(vec3(-.65,.38,.7)))),22.);
    float window=pow(1.-abs(reflection.x-.38)*.6,20.)*smoothstep(-.6,.25,reflection.y);
    gloss=.7;
    accent=.52*strip+.34*window+.13*rim;
    dye*=.76;
    if(cloth==8.){
      metal=facing*lineAt(x,.14)*(.6+.4*sin(y*14.));
      metal=max(metal,lineAt(y-24.8,.12));
      seam=facing*lineAt(x-.34,.045);
    }else seam=.62*lineAt(u+.018*dy*dy,.09);
  }else{
    gloss=.17;
    seam=max(lineAt(x-2.,.12),lineAt(x-8.-.016*y*y,.085));
    float loops=abs(mod(y,2.6)-1.3);
    metal=facing*lineAt(length(vec2(x-1.4,loops))-.22,.09);
    seam=max(seam,step(x,1.43)*facing*lineAt(loops-1.3+.9*x,.11));
    dye*=.87+.13*cos(x*1.6);
  }
  dye=mix(dye,thread,max(seam,.65*lineAt(edge,.105)));
  #ifdef LAB_ALBEDO
    return mix(dye,gold,metal);
  #endif
  vec3 color=dye*diffuse+gloss*pow(shine,cloth>=8.?58.:22.)+accent+rim*vec3(.12,.2,.27);
  return mix(color,gold*(.76+.22*sin(6.*y))+.32*pow(shine,5.),metal);
}
`
