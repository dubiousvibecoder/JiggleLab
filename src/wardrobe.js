// Dimensions in centimetres. Support and compression are adjustable visual
// presets, not measured material coefficients.
export const outfits={
  sport:    {id:1,name:'Sports bra',       color:'#246071',support:55,compression:48},
  bra:      {id:2,name:'Cupped bra',color:'#993f63',support:43,compression:28},
  lace:     {id:3,name:'Lace bralette',    color:'#574276',support:24,compression:16},
  leather:  {id:4,name:'Leather harness',       color:'#472b26',support:18,compression:36},
  cross:    {id:5,name:'Crossed harness', color:'#21222d',support:26,compression:42},
  satin:    {id:6,name:'Satin dress',      color:'#136860',support:13,compression:12,skirt:true},
  fitted:   {id:7,name:'Ribbed dress',      color:'#883454',support:31,compression:37,skirt:true},
  latex:    {id:8,name:'Latex bodysuit',       color:'#232438',support:39,compression:65},
  bustier:  {id:9,name:'Latex bustier',     color:'#851939',support:48,compression:61},
  corset:   {id:10,name:'Lace-up corset', color:'#433563',support:65,compression:72}
}
export function wear(p,name){
  const item=outfits[name]
  p.cloth=!!item
  if(!item)return
  p.garment=name
  p.tint=item.color
  p.support=item.support
  p.compression=item.compression
}
export function outfit(p){
  return p.cloth?(outfits[p.garment]||outfits.sport):null
}

// Approximate the coverage of each garment on the coarser volume lattice.
// Straps concentrate restraint along their paths, cups support the lower pole.
export function garmentWeights(body,item){
  const {rest,form:{y,c,r,h,d,side}}=body
  const weights=new Float32Array(rest.length)
  const band=(dist,width)=>Math.exp(-((dist/width)**2))
  for(let i=0;i<rest.length;i+=3){
    const x=side*rest[i],depth=rest[i+2]-7.65+.25*(x-c)
    const dy=rest[i+1]-y-.085*d,u=x-c-.12*d
    let w=1
    if(item.id===4||item.id===5){
      const strap=item.id===4?dy-.17*u:Math.abs(dy)-Math.abs(.72*x-4.9)
      const across=item.id===4||x<10.6?band(strap,1.55):0
      w=.07+2.5*across+1.3*band(dy+h*.83,1.9)+.7*band(x-10,1.3)
    }else if([2,3,9,10].includes(item.id)){
      w=.28+1.06/(1+Math.exp(6*(dy/h-.33)))+.32*band(u/r,.55)
    }
    weights[i]=w*Math.min(1,Math.max(0,depth/d)*3)
  }
  return weights
}
