import test from 'node:test'
import assert from 'node:assert/strict'
import {measure} from '../tools/measure.mjs'
import {massWeights} from '../tools/trace.mjs'
import {initial} from '../src/settings.js'
import {Tissue} from '../src/physics.js'
import {prepareSurface} from '../src/sculpt.js'

const surface=prepareSurface([-1,1].map(side=>new Tissue(initial,side)))

// Regression checks on the default scene, not clinical acceptance limits.
for(const [mode,min,max] of [['walk',20,50],['run',44,95],['jump',65,125]]){
  test(mode+' transmits torso acceleration to the visible surface in three axes',()=>{
    const m=measure(mode,{},surface)
    const supported=measure(mode,{cloth:true},surface)
    assert.ok(Object.values(m).every(Number.isFinite))
    assert.ok(m.Ymm>min && m.Ymm<max)
    assert.ok(m.Xmm>9&&m.Zmm>7)
    assert.ok(supported.Ymm<m.Ymm*.75)
    assert.ok(supported.Xmm<m.Xmm&&supported.Zmm<m.Zmm)
    if(mode==='run'){
      assert.ok(m.lagMs>15&&m.lagMs<110)
      assert.ok(Math.abs(m.downCmS-90.6)<1)
      assert.ok(m.upCmS>36&&m.upCmS<55)
      assert.ok(m.Ymm>59&&m.Ymm<75)
    }
    if(mode==='jump')assert.ok(m.trunkMm>350&&m.trunkMm<480)
  })
}

test('changing the timestep preserves the default running range',()=>{
  const values=[90,120,240].map(hz=>measure('run',{hz},surface).Ymm)
  assert.ok(Math.max(...values)-Math.min(...values)<8)
})

test('running centre of mass moves fore and aft over a two-step cycle',()=>{
  const weights=massWeights(new Tissue(initial,1))
  const samples=[]
  measure('run',{},surface,{side:1,trace({x},marker,cycle){
    if(cycle<5||cycle>=6)return
    const com=[0,0,0]
    weights.forEach((w,i)=>{
      for(let j=0;j<3;j++)com[j]+=10*w*x[i*3+j]
    })
    samples.push(com)
  }})
  const span=j=>{
    const values=samples.map(row=>row[j])
    return Math.max(...values)-Math.min(...values)
  }
  assert.ok(Math.abs(span(2)-22)<1.5)
  assert.ok(Math.abs(span(0)-27)<3)
  assert.ok(Math.abs(span(1)-50)<3)
})

test('running moves the upper and lower surfaces together with the apex',()=>{
  const {positions,bindings}=surface
  const {ids,starts,influence,coeff}=bindings[1]
  const bands=[[],[]]
  const body=new Tissue(initial,1)
  const {c,d,y,h}=body.form
  for(let k=0;k<ids.length;k++){
    const i=ids[k],depth=(positions[i+2]-7.65+.25*(positions[i]-c))/d
    if(depth<.44||depth>.58||Math.abs(positions[i]-c)>2)continue
    if(Math.abs(positions[i+1]-y)>.6*h)bands[+(positions[i+1]>y)].push(k)
  }
  for(const band of bands)assert.ok(band.length>5)
  const rows=[]
  measure('run',{},surface,{side:1,trace({x,rest},marker,cycle){
    if(cycle<5)return
    rows.push([marker.y,...bands.map(band=>{
      let sum=0
      for(const k of band)for(let j=starts[k];j<starts[k+1];j++){
        const i=influence[j]+1
        sum+=coeff[j]*(x[i]-rest[i])
      }
      return sum/band.length
    })])
  }})
  const highest=rows.reduce((a,b)=>a[0]>b[0]?a:b)
  const lowest=rows.reduce((a,b)=>a[0]<b[0]?a:b)
  for(const j of [1,2]){
    const fraction=(highest[j]-lowest[j])/(highest[0]-lowest[0])
    assert.ok(fraction>.65&&fraction<1.1,'surface band '+j+' moves '+fraction+' of apex travel')
  }
})
