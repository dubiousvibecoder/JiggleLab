import {hipBodies,hipSurface,hipParameters} from './hips.js'
import {Tissue} from './physics.js'
import {prepareSurface} from './sculpt.js'
import {meshCompute} from './meshCompute.js'

// The first edit can proceed immediately while the optional pipeline warms up.
let levels=true
meshCompute(self.navigator.gpu).then(compute=>{if(compute)levels=compute}).catch(()=>{})

// A drag may produce dozens of input events during one triangulation.
// The main thread keeps at most one outstanding request and coalesces the rest.
async function resize(p){
  const bodies=p.lower?hipBodies(p):[-1,1].map(side=>new Tissue(p,side))
  const task=p.lower?hipSurface(p,bodies,levels):prepareSurface(bodies,p.region==='full',levels)
  const params=p.lower?hipParameters(p):p
  for(const b of bodies){
    for(let i=0;i<Math.ceil(.8*p.hz);i++)b.step(1/p.hz,params,[-100*p.ax,-100*(p.gravity+p.ay),-100*p.az])
  }
  const surface=await task
  surface.settled=bodies.map(b=>b.x)
  const arrays=[surface,surface.compact].flatMap(s=>[s.positions,s.faces,...s.bindings.flatMap(b=>Object.values(b))])
  self.postMessage(surface,arrays.map(a=>a.buffer))
}

self.onmessage=({data})=>resize(data).catch(()=>self.postMessage({failed:true}))
