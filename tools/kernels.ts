// AssemblyScript. Each invocation uses the caller's bounded scratch region.
// Accumulate in double precision and round on Float32Array stores, as in JS.
@inline
function get(p: usize, i: i32): f64 {
  return load<f32>(p + (i << 2))
}
@inline
function put(p: usize, i: i32, v: f64): void {
  store<f32>(p + (i << 2), <f32>v)
}
@inline
function add(p: usize, i: i32, x: f64, y: f64, z: f64): void {
  put(p,i,get(p,i)+x)
  put(p,i+1,get(p,i+1)+y)
  put(p,i+2,get(p,i+2)+z)
}
@inline
function unit(src: usize, out: usize, count: i32): void {
  for(let i=0;i<count;i+=3){
    const x=get(src,i), y=get(src,i+1), z=get(src,i+2)
    const d=Math.sqrt(x*x+y*y+z*z)
    const t=d>0?1.0/d:1.0
    put(out,i,x*t)
    put(out,i+1,y*t)
    put(out,i+2,z*t)
  }
}
export function normals(pos: usize, indices: usize, n: usize, count: i32, size: i32, smooth: bool): void {
  memory.fill(n,0,count*4)
  for(let j=0;j<size;j+=12){
    const a=3*load<i32>(indices+j), b=3*load<i32>(indices+j+4), c=3*load<i32>(indices+j+8)
    const u=get(pos,b)-get(pos,a), v=get(pos,b+1)-get(pos,a+1), w=get(pos,b+2)-get(pos,a+2)
    const r=get(pos,c)-get(pos,a), s=get(pos,c+1)-get(pos,a+1), t=get(pos,c+2)-get(pos,a+2)
    const x=v*t-w*s, y=w*r-u*t, z=u*s-v*r
    add(n,a,x,y,z)
    add(n,b,x,y,z)
    add(n,c,x,y,z)
  }
  unit(n,n,count)
  if(smooth){
    const avg=n+count*4
    memory.copy(avg,n,count*4)
    for(let j=0;j<size;j+=12){
      const a=3*load<i32>(indices+j), b=3*load<i32>(indices+j+4), c=3*load<i32>(indices+j+8)
      add(avg,a,get(n,b),get(n,b+1),get(n,b+2))
      add(avg,b,get(n,c),get(n,c+1),get(n,c+2))
      add(avg,c,get(n,a),get(n,a+1),get(n,a+2))
    }
    unit(avg,n,count)
  }
}

// Map cage displacements to the visible surface. The caller keeps contact
// corrections and heat inspection on the reference path.
export function skin(pos: usize, ids: usize, starts: usize, influence: usize, weights: usize, delta: usize, count: i32): void {
  for(let k=0;k<count;k+=4){
    const i=load<i32>(ids+k), end=load<i32>(starts+k+4)
    let x=0.0,y=0.0,z=0.0
    for(let j=load<i32>(starts+k);j<end;j++){
      const a=delta+(<usize>load<u16>(influence+2*j))*8
      const w=get(weights,j)
      x+=w*load<f64>(a)
      y+=w*load<f64>(a+8)
      z+=w*load<f64>(a+16)
    }
    add(pos,i,x,y,z)
  }
}
