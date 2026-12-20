// All distances are in solver cm. Use the same fixed clock as the tissue
// lattice, including during slow motion and single-step playback.
const limit=(x,r)=>Math.max(-r,Math.min(r,x))
function integrate(x,v,i,dt,force,k,damping,radius){
  // Backward Euler for the diagonal stiffness and damping terms.
  v[i]=(v[i]+dt*(force-k*x[i]))/(1+dt*(damping+dt*k))
  x[i]+=dt*v[i]
  if(Math.abs(x[i])>radius){x[i]=Math.sign(x[i])*radius;v[i]=0}
}

// Two strips of three masses per side. Index 0 starts at the hamstring,
// index 2 ends near the iliac crest. Neighbouring stations exchange shear.
// The outer strip can slide over the active inner strip.
export class HipLayers {
  x=new Float64Array(18)
  v=new Float64Array(18)
  f=new Float64Array(18)
  reset(){this.x.fill(0);this.v.fill(0)}
  step(dt,p,drive,support,side,stiff){
    const {x,v,f}=this
    const mass=p.fat/100,active=p.activation
    const k=Math.max(.55,Math.min(1.7,stiff))
    const compression=p.seat?Math.max(0,Math.min(1,(p.seat+52)/6)):0
    for(let i=0;i<18;i++){
      const q=i%3,station=Math.floor(i/3)%3,outer=i>=9
      const across=outer?i-9:i+9
      const coupling=(900-470*mass)*(x[across]-x[i])+10*(v[across]-v[i])
      let shear=0
      if(station>0)shear+=x[i-3]-x[i]
      if(station<2)shear+=x[i+3]-x[i]
      // Excite the inferior station at foot strike, then let the wave
      // travel through the strips. Isometric shortening lifts the upper pole.
      const strike=station===0?p.load:0
      const squeeze=station===0?compression:0
      const contraction=outer?0:active*(.4+station*.35)
      const load=q===0?side*(145*strike+390*squeeze+230*contraction)
        :q===1?310*strike+520*squeeze+510*contraction
        :-165*strike-310*squeeze-610*contraction
      f[i]=limit(drive[q],3200)*(outer?.72:.45)+load+shear*(outer?380:590)+coupling
    }
    for(let i=0;i<18;i++){
      const outer=i>=9
      const spring=(outer?660-310*mass+support*930:1360+780*active)*k
      const damping=(outer?17:28)+.15*p.viscosity+10*support
      integrate(x,v,i,dt,f[i],spring,damping,outer?2.4:1.4)
    }
  }
  sample(height,outer,q){
    const i=(height>0?3:0)+q,t=height>0?height:1+height
    const a=this.x[i]+t*(this.x[i+3]-this.x[i])
    const b=this.x[i+9]+t*(this.x[i+12]-this.x[i+9])
    return a+outer*(b-a)
  }
}

// Abdomen, right/left thigh and calf, and two links of a ponytail.
export class BodyDynamics {
  x=new Float64Array(21)
  v=new Float64Array(21)
  angles=[0,0]
  rates=[0,0]
  reset(){
    this.x.fill(0);this.v.fill(0)
    this.started=false
  }
  step(dt,p,trunk,pelvis,legs,lower){
    const {x,v}=this
    const soft=p.region==='full'?p.bodyFat/100:p.fat*.006
    const amount=p.secondary/100
    for(let q=0;q<3;q++){
      const a=limit(trunk.translation[q]+16*trunk.accel[3+q],3200)
      integrate(x,v,q,dt,amount*(.09+.4*soft)*a,480,24,1.35)
      // The ponytail swings opposite to the head acceleration. The tip
      // lags behind the first link. Angles are in radians.
      const head=trunk.translation[q]-45*trunk.accel[3+q]+10*trunk.accel[6+q]
      integrate(x,v,15+q,dt,-limit(head,2200)*.014,94,9,.51)
      integrate(x,v,18+q,dt,x[15+q]*61,61,7,.57)
    }
    if(!pelvis||!lower.length)return
    for(let b=0;b<2;b++){
      const w=this.started?(legs[b]-this.angles[b])/dt:0
      const accel=limit((w-this.rates[b])/dt,120)
      this.angles[b]=legs[b];this.rates[b]=w
      for(let q=0;q<3;q++){
        const i=3+6*b+q
        const drive=limit(pelvis.translation[q]+55*pelvis.accel[3+q]-(q===2?13*accel:0),3200)
        const fold=lower[b].layers.sample(-1,.85,q)
        integrate(x,v,i,dt,amount*((.09+.32*soft)*drive+145*fold),660,28,1.12)
        integrate(x,v,i+3,dt,amount*.09*drive+215*x[i],875,26,.75)
      }
    }
    this.started=true
  }
}
