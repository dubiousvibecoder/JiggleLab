import {clamp} from './physics.js'

const smooth=(a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}

// The pointer controls the direction and progress. Once the garment
// clears its fastening, release completes the motion over the hips or neck.
export class TakeOff {
  constructor(point,startY,height){
    this.start=startY
    this.travel=clamp(height*.23,48,180)
    this.amount=0
    this.goal=0
    this.grab=point.toArray()
  }
  drag(y){
    const ratio=clamp((this.start-y)/this.travel,-1.15,1.15)
    this.goal=.54*ratio
    return Math.min(1,Math.abs(ratio))
  }
  release(cancel=false){
    this.goal=!cancel&&Math.abs(this.goal)>=.54?Math.sign(this.goal):0
    this.released=true
  }
  advance(dt){
    const rate=this.released?1.24:3.8
    this.amount+=clamp(this.goal-this.amount,-dt*rate,dt*rate)
    return this.released&&this.amount===this.goal
  }
  get support(){
    return 1-smooth(.03,.48,Math.abs(this.amount))
  }
}

// A polar clearance map rounds over narrow gaps in the body. It is only
// needed during removal, when the cloth leaves its usual material patch.
const sides=96,rows=65,turn=sides/(2*Math.PI)
export class RemovalSurface {
  radius=new Float32Array(sides*rows)
  buffer=this.radius.slice()
  update(points){
    const r=this.radius,b=this.buffer
    // Most torso samples are fixed, even while the chest moves. Cache
    // their polar coordinates and reuse the contour for a stationary pose.
    if(this.previous?.length!==points.length){
      this.previous=new Float32Array(points.length).fill(NaN)
      this.polar=new Float32Array(points.length)
    }
    const {previous,polar}=this
    let changed=false
    for(let i=0;i<points.length;i+=3){
      if(points[i]===previous[i]&&points[i+1]===previous[i+1]&&points[i+2]===previous[i+2])continue
      const x=points[i],y=points[i+1],z=points[i+2]
      if(x!==previous[i]||z!==previous[i+2]){
        polar[i]=(sides+Math.round(Math.atan2(x,z)*turn))%sides
        polar[i+1]=Math.sqrt(x*x+z*z)
      }
      previous[i]=x;previous[i+1]=y;previous[i+2]=z
      changed=true
    }
    if(!changed)return
    r.fill(0)
    for(let i=0;i<points.length;i+=3){
      const y=Math.round(points[i+1])+32
      if(y<0||y>=rows)continue
      const key=y*sides+polar[i]
      r[key]=Math.max(r[key],polar[i+1])
    }
    // Cover gaps between skin samples before smoothing the outline.
    for(let y=0;y<rows;y++)for(let a=0;a<sides;a++){
      const k=y*sides+a,l=a?k-1:k+sides-1,h=a<sides-1?k+1:k-sides+1
      b[k]=Math.max(r[k],r[l],r[h],y?r[k-sides]:0,y<rows-1?r[k+sides]:0)
    }
    for(let y=0;y<rows;y++)for(let a=0;a<sides;a++){
      const k=y*sides+a,l=a?k-1:k+sides-1,h=a<sides-1?k+1:k-sides+1
      r[k]=.4*b[k]+.15*(b[l]+b[h]+b[y?k-sides:k]+b[y<rows-1?k+sides:k])
    }
  }
  at(angle,y){
    const col=(angle*turn+sides)%sides,row=clamp(y,-30,30)+32
    const a=Math.floor(col),k=Math.floor(row)*sides+a,h=a<sides-1?k+1:k-sides+1
    const u=col-a,v=row-Math.floor(row),r=this.radius
    return (1-v)*(r[k]*(1-u)+r[h]*u)+v*(r[k+sides]*(1-u)+r[h+sides]*u)
  }
  // Both parts of a dress use the same travel and gathering field so
  // that the waistband stays continuous as the garment bunches up.
  move(pos,state,dress){
    const {amount,grab}=state,t=Math.abs(amount),dir=Math.sign(amount)
    const wrap=smooth(0,.10,t),loose=smooth(.6,1,t)
    // Open the garment around the rib cage before it crosses the lower fold.
    const travel=wrap*(28*t+37*smooth(.54,1,t))
    const gather=.74*smooth(0,.94,t)*wrap
    const center=grab[1]*(1-loose)-(dress?9:0)*loose
    const pull=Math.sin(Math.PI*t)*wrap
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2],r=Math.sqrt(x*x+z*z)||1
      const angle=Math.atan2(x,z)
      const d2=(x-grab[0])**2+(y-grab[1])**2+(z-grab[2])**2
      const pinch=d2<1100?Math.exp(-d2/150)*pull:0
      const pleat=Math.sin(1.02*y+1.3*Math.sin(angle*4))+.24*Math.sin(2.1*y+angle*7)
      let height=y+dir*(travel+2.1*pinch)-gather*(y-center)
      const rim=this.at(angle,height)+.55
      // At an undercut, the shortest radial path would cut through the
      // overhang. Let those folds move down and out before lifting them.
      if(wrap<1&&z>3&&height<10){
        height-=Math.min(5,Math.max(0,rim-r-.9))*(4*wrap*(1-wrap))
      }
      const free=smooth(31,42,Math.abs(height))
      const fitted=r+(rim-r)*wrap*(rim>r?1:.74)
      const radius=(fitted+pinch+gather*(1.05+.67*pleat))*(1-.42*free*loose)
      pos[i]=radius*x/r
      pos[i+1]=height
      pos[i+2]=radius*z/r
    }
  }
}
