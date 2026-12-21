// Cosine-weighted visibility on the fixed suit and head, in bind space.
// Rasterize an orthographic depth map from each point on a Fibonacci sphere.
// No external renderer is required. Run once when changing the athlete asset.
import {readFileSync,writeFileSync} from 'node:fs'
import {decodePack} from '../src/hdPack.js'
const {parts:{athlete:{position,normal,index}}}=decodePack(readFileSync('assets/athlete-v1.bin').buffer)
const count=position.length/3,side=1536,scale=8
const depth=new Float32Array(side*side)
const point=()=>new Float32Array(count)
const u=point(),v=point(),z=point(),sum=point(),open=point()
function raster(a,b,c){
  const ax=u[a],ay=v[a],bx=u[b],by=v[b],cx=u[c],cy=v[c]
  const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
  if(Math.abs(det)<.00001)return
  const l=Math.ceil(Math.min(ax,bx,cx)),r=Math.floor(Math.max(ax,bx,cx))
  const t=Math.ceil(Math.min(ay,by,cy)),bottom=Math.floor(Math.max(ay,by,cy))
  for(let y=t;y<=bottom;y++)for(let x=l;x<=r;x++){
    const s=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det
    const w=((y-ay)*(bx-ax)-(x-ax)*(by-ay))/det
    if(s<0||w<0||s+w>1)continue
    const j=x+side*y
    depth[j]=Math.max(depth[j],z[a]+s*(z[b]-z[a])+w*(z[c]-z[a]))
  }
}
const samples=192
for(let j=0;j<samples;j++){
  const angle=j*2.39996323,h=2*(j+.5)/samples-1,d=Math.sqrt(1-h*h)
  const c=Math.cos(angle),s=Math.sin(angle)
  depth.fill(-Infinity)
  for(let i=0;i<count;i++){
    const x=position[3*i],y=position[3*i+1],b=position[3*i+2]
    u[i]=side/2+scale*(c*x-s*b)
    v[i]=side/2+scale*(d*y-h*(s*x+c*b))
    z[i]=d*(s*x+c*b)+h*y
  }
  for(let i=0;i<index.length;i+=3)raster(index[i],index[i+1],index[i+2])
  for(let i=0;i<count;i++){
    const weight=d*(s*normal[3*i]+c*normal[3*i+2])+h*normal[3*i+1]
    if(weight<.05)continue
    const delta=depth[Math.round(v[i])*side+Math.round(u[i])]-z[i]
    sum[i]+=weight
    if(delta<.12/weight)open[i]+=weight
  }
}
const visibility=Buffer.alloc(count)
for(let i=0;i<count;i++)visibility[i]=Math.round(255*open[i]/(sum[i]||1))
writeFileSync('assets/visibility.bin',visibility)
