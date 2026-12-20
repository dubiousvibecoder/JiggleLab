import {covered} from './fasteners.js'

// Tangent planes sampled from the live torso, in torso-local centimetres.
// A query straddles 8 bins. A sliding contact can cross from one side of
// a fold to the other, so never restrict the search to its starting triangle.
const pitch=1.25, width=64, plane=width*width
const corners=[0,1,width,width+1,plane,plane+1,plane+width,plane+width+1]
const bin=(x,size=pitch)=>Math.floor(x/size+32)

export class SkinContact {
  constructor(source,apex){
    this.source=source
    this.lower=!apex
    // The lower mesh extends to the ankles. Cover it with the same number
    // of bins, including the back swing and deep hip flexion.
    this.cell=this.lower?2.4:pitch
    this.centerY=this.lower?-65:0
    this.head=new Int32Array(plane*width)
    this.inner=new Float32Array(plane)
    const rest=source.attributes.original.array
    this.next=new Int32Array(rest.length)
    this.points=new Float32Array(rest.length)
    this.radius2=new Float32Array(rest.length)
    for(let i=0;i<rest.length;i+=3){
      if(!apex)continue
      const a=apex[+(rest[i]>0)]
      this.radius2[i]=(rest[i]-a.x)**2+(rest[i+1]-a.y)**2+(rest[i+2]-a.z)**2
    }
  }
  update(p,outlineOnly=false){
    const {head,next,points,radius2,inner}=this
    const {position,normal}=this.source.attributes
    const v=position.array,n=this.n=normal.array
    const height=p.censor?0:p.nippleHeight*.1
    const rest=this.source.attributes.original.array
    const width4=(p.nippleDiameter*.05)**4
    const patch=p.pasties?(p.patchSize*.6)**2:0
    const left=covered(p,-1),right=covered(p,1)
    head.fill(-1)
    inner.fill(Infinity)
    for(let i=0;i<v.length;i+=3){
      // Match the shader displacement, including changes made during a grab.
      const r=radius2[i]
      const shield=rest[i]>0?right:left
      let h=shield&&r<patch ? .14 : 0
      if(!shield&&height&&r<6.25)h=height*(.24*Math.exp(-r/1.45)+.76*Math.exp(-r*r/width4))
      const x=points[i]=v[i]+n[i]*h,y=points[i+1]=v[i+1]+n[i+1]*h,z=points[i+2]=v[i+2]+n[i+2]*h
      if(outlineOnly)continue
      const bx=bin(x,this.cell),by=bin(y-this.centerY,this.cell),bz=bin(z,this.cell)
      if(bx<0||bx>=width||by<0||by>=width||bz<0||bz>=width)continue
      const column=bx+width*by
      // Keep the deepest front-facing sample in each chest column. The
      // inner envelope remains usable when a tight fold closes over cloth
      // and the nearest skin moves outside the local contact band.
      if(z>3&&n[i+2]>0&&z<inner[column])inner[column]=z
      const key=column+plane*bz
      next[i]=head[key]
      head[key]=i
    }
  }
  nearest(x,y,z){
    const {head,next,points:v}=this
    const s=this.cell
    const key=bin(x-s*.5,s)+width*bin(y-this.centerY-s*.5,s)+plane*bin(z-s*.5,s)
    let best=Infinity,index=-1
    for(let k=0;k<8;k++){
      for(let j=head[key+corners[k]];j>=0;j=next[j]){
        const dx=x-v[j],dy=y-v[j+1],dz=z-v[j+2]
        const d=dx*dx+dy*dy+dz*dz
        if(d<best){index=j;best=d}
      }
    }
    return index
  }
  // The solver uses zero clearance at the nodes. The fine surface gets
  // a separate margin to account for triangles spanning curved skin.
  project(pos,i,gap,cache,stick=false){
    const x=pos[i],y=pos[i+1]
    let z=pos[i+2]
    if(this.lower?(Math.abs(y-this.centerY)>74||Math.abs(z)>74||Math.abs(x)>74):(y< -34||y>34||Math.abs(x)>32||Math.abs(z)>35))return
    if(!this.lower&&z>3&&Math.abs(x)<12&&y> -12&&y<20){
      const floor=this.inner[bin(x)+width*bin(y)]
      if(floor!==Infinity&&z<floor-.15)z=pos[i+2]=floor
    }
    const {points:v,n}=this
    // Reuse the previous sample only within its small tangent disk. Both
    // its position and normal still come from the current animation frame.
    let j=cache?cache[i]:-1
    if(j>=0){
      const u=x-v[j],w=y-v[j+1],s=z-v[j+2]
      const d=u*u+w*w+s*s
      const dot=u*n[j]+w*n[j+1]+s*n[j+2]
      if(d>.64||d-dot*dot>.085)j=-1
    }
    if(j<0){
      j=this.nearest(x,y,z)
      if(cache)cache[i]=j
      if(j<0)return
    }
    const h=(x-v[j])*n[j]+(y-v[j+1])*n[j+1]+(z-v[j+2])*n[j+2]
    if(h<gap||stick){
      const lift=gap-h
      pos[i]+=lift*n[j];pos[i+1]+=lift*n[j+1];pos[i+2]+=lift*n[j+2]
    }
  }
}
