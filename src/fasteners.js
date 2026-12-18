import * as T from 'three'

export const sideBit=x=>x>0?2:1
export const clasp=4
export const hasClasp=id=>[2,3,4,5,9,10].includes(id)
export const hasStraps=id=>id>=2&&id<=5
export const covered=(p,x)=>!!p.pasties&&!(p.peeled&sideBit(x))
export function restraint(p,side){
  return ((p.fit&clasp) ? .38:1)*((p.fit&sideBit(side)) ? .52:1)
}

// Material coordinates keep the picking zones attached to moving fabric.
export function target(id,fit,x,y,z,hem){
  if(hasClasp(id)&&!(fit&clasp)&&z>4&&Math.abs(x)<2.3&&Math.abs(y-hem-1.4)<2)return 'clasp'
  if(hasStraps(id)&&!(fit&sideBit(x))&&y>13&&Math.abs(x)>7)return 'strap'
}
export function dragPart(part,dx,dy,height){
  const length=Math.max(36,Math.min(104,height*.13))
  const travel=part.kind==='clasp'?Math.abs(dx)*1.6:part.kind==='strap'?Math.max(0,dy,Math.abs(dx)):Math.hypot(dx,dy)
  part.progress=Math.min(1,travel/length)
  return part.progress
}

// Split only triangles crossing the front seam, leaving the back continuous.
export function seam(geo,hem){
  const closed=geo.index,t=closed.array,r=geo.attributes.original.array
  const open=[]
  const anchors=[0,0],best=[Infinity,Infinity]
  for(let i=0;i<r.length;i+=3){
    if(r[i+2]<4)continue
    const k=+(r[i]>0),d=r[i]**2+(r[i+1]-hem-1.4)**2
    if(d<best[k]){best[k]=d;anchors[k]=i/3}
  }
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3
    if(r[a+2]>4&&Math.min(r[a],r[b],r[c])<=0&&Math.max(r[a],r[b],r[c])>0)continue
    open.push(t[i],t[i+1],t[i+2])
  }
  // Track the horizontal direction of each half of the clasp as it turns.
  const guides=anchors.map((a,k)=>{
    let index=a,min=Infinity
    for(let i=0;i<r.length;i+=3){
      if(r[i+2]<4||+(r[i]>0)!==k)continue
      const d=(r[i]-r[3*a]-(k?1:-1)*1.2)**2+(r[i+1]-r[3*a+1])**2
      if(d<min){index=i/3;min=d}
    }
    return index
  })
  geo.setIndex(open)
  const split=geo.index
  geo.setIndex(closed)
  return {anchors,guides,closed,split}
}

// The hand carries the strap over the arm. At release these coordinates
// become initial conditions, never targets for the free cloth.
export function carryStrap(v,i,r,id,progress){
  const x=r[i],y=r[i+1],z=r[i+2],side=x>0?1:-1
  if(y<=8)return
  const f=T.MathUtils.smoothstep(y,8,23)
  const outer=T.MathUtils.smoothstep(progress,.48,1)
  const across=Math.abs(x)-(id>=4?10+.08*(y-12):10.35)
  const turn=outer*T.MathUtils.smoothstep(y,9,15)
  const width=Math.max(-1.2,Math.min(1.2,across))
  v[i]+=side*(progress*f*14.3-turn*width)
  v[i+1]+=f*2*Math.sin(Math.PI*progress)-turn*width
  v[i+1]+=outer*T.MathUtils.smoothstep(y,8,14)*(10.5-y)
  v[i+2]+=progress*f*Math.max(-1,Math.min(1,(z+1)*.68))*4.5
}

// Lift the picked edge first. The bend travels across the original patch
// while the unpeeled vertices continue following the live skin.
export function peel(geo,action,apex,size){
  const r=geo.attributes.original.array,v=geo.attributes.position.array
  const {bit,progress,ux,uy}=action
  if(!progress)return
  const center=apex[bit-1]
  for(let i=0;i<v.length;i+=3){
    if(sideBit(r[i])!==bit)continue
    const d=((r[i]-center.x)*ux+(r[i+1]-center.y)*uy)/size
    const free=Math.max(0,progress*1.55+Math.min(.65,d)-.66)
    const bend=Math.min(free,.46)
    const arc=bend*4.4
    const lift=size*((1-Math.cos(arc))/4.4+Math.max(0,free-bend)*.9)
    const fold=size*(free-Math.sin(arc)/4.4)
    const follow=T.MathUtils.smoothstep(free,0,.68)
    v[i]+=follow*(action.dx||0)-ux*fold
    v[i+1]+=follow*(action.dy||0)-uy*fold
    v[i+2]+=lift
  }
}
