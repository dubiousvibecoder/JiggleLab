import {pathToFileURL} from 'node:url'
import {initial} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {prepareSurface} from '../src/sculpt.js'
import {measure} from './measure.mjs'

// Uniform density, mass of each tetrahedron shared by its four nodes.
// Rest volume keeps mass constant even under local compression.
export function massWeights({cells,count}){
  const weights=new Float64Array(count)
  let total=0
  for(let i=0;i<cells.length;i+=6){
    const volume=Math.abs(cells[i+4])
    for(let j=i;j<i+4;j++)weights[cells[j]/3]+=volume/4
    total+=volume
  }
  return weights.map(v=>v/total)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const bodies=[-1,1].map(s=>new Tissue(initial,s))
  const weights=massWeights(bodies[1])
  const surface=prepareSurface(bodies)
  const result={}
  for(const [mode,freq] of [['run',2.6],['walk',Number(process.argv[2]||32/15)]]){
    const samples=[]
    measure(mode,{freq},surface,{side:1,trace({x},marker,cycle){
      if(cycle<1.95)return
      const com=[0,0,0]
      for(let i=0;i<weights.length;i++)for(let q=0;q<3;q++)com[q]+=weights[i]*x[3*i+q]
      samples.push([cycle,...com.map(v=>v*10),...marker.toArray().map(v=>v*10)])
    }})
    result[mode]=Array.from({length:100},(_,i)=>{
      const row=Array(6).fill(0)
      for(let n=2;n<7;n++){
        const t=n+i/100,k=samples.findIndex(a=>a[0]>=t)
        const a=samples[k-1],b=samples[k],f=(t-a[0])/(b[0]-a[0])
        for(let q=0;q<6;q++)row[q]+=(a[q+1]*(1-f)+b[q+1]*f)/5
      }
      return row.map(v=>+v.toFixed(3))
    })
  }
  console.log(JSON.stringify(result))
}
