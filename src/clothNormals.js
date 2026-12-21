import {kernels} from './kernels.js'
// Area weighted cloth normals. Reuse the geometry's buffers each frame.
export function clothNormals(geo){
  if(kernels?.normals(geo))return
  const n=geo.attributes.normal.array,x=geo.attributes.position.array,t=geo.index.array
  n.fill(0)
  for(let j=0;j<t.length;j+=3){
    const a=t[j]*3,b=t[j+1]*3,c=t[j+2]*3
    const u=x[b]-x[a],v=x[b+1]-x[a+1],w=x[b+2]-x[a+2]
    const r=x[c]-x[a],s=x[c+1]-x[a+1],p=x[c+2]-x[a+2]
    const dx=v*p-w*s,dy=w*r-u*p,dz=u*s-v*r
    n[a]+=dx;n[a+1]+=dy;n[a+2]+=dz
    n[b]+=dx;n[b+1]+=dy;n[b+2]+=dz
    n[c]+=dx;n[c+1]+=dy;n[c+2]+=dz
  }
  for(let i=0;i<n.length;i+=3){
    const inv=1/(Math.sqrt(n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])||1)
    n[i]*=inv;n[i+1]*=inv;n[i+2]*=inv
  }
  geo.attributes.normal.needsUpdate=true
}
