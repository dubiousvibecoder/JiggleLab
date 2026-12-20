import {hipBodies,hipSurface,hipParameters} from './hips.js'
import {Tissue} from './physics.js'
import {prepareSurface} from './sculpt.js'

// A drag may produce dozens of input events during one triangulation.
// The main thread keeps at most one outstanding request and coalesces the rest.
self.onmessage=({data:p})=>{
  const bodies=p.lower?hipBodies(p):[-1,1].map(side=>new Tissue(p,side))
  const surface=p.lower?hipSurface(p,bodies):prepareSurface(bodies,p.region==='full')
  const params=p.lower?hipParameters(p):p
  for(const b of bodies){
    for(let i=0;i<Math.ceil(.8*p.hz);i++)b.step(1/p.hz,params,[-100*p.ax,-100*(p.gravity+p.ay),-100*p.az])
  }
  surface.settled=bodies.map(b=>b.x)
  const arrays=[surface.positions,surface.faces,...surface.bindings.flatMap(b=>Object.values(b))]
  self.postMessage(surface,arrays.map(a=>a.buffer))
}
