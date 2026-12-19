import {test} from 'node:test'
import assert from 'node:assert/strict'
import {measure} from '../tools/measure-hips.mjs'
import {initial,presets} from '../src/settings.js'
import {newHipDrive,hipForm,advanceLegs,hipParameters,bendLegs} from '../src/hips.js'

test('the new shape increases projection and width without changing the default area',()=>{
  const old=hipForm({...initial,...presets['Classic · walk']},1)
  const current=hipForm(initial,1)
  assert.equal(initial.region,'breasts')
  assert.ok(current.d>old.d && current.r>old.r && current.upper>old.upper)
})

test('walking excursion is measured relative to the waist, separately from tissue travel',()=>{
  const result=measure('walk')
  assert.ok(Math.abs(result.camera12Hz[0]-10.8)<2)
  assert.ok(Math.abs(result.camera12Hz[1]-17.3)<2)
  assert.ok(Math.abs(result.flex[1]-29.6)<2)
  assert.ok(result.pelvisMM[1]<result.waistMM[1])
  assert.ok(result.pelvisMM.every(n=>n>1))
})

test('running separates stance, extension and swing, with load peaking after contact',()=>{
  const run=measure('run')
  assert.ok(run.peakActivationAt>.34&&run.peakActivationAt<.46)
  assert.ok(Math.abs(run.stanceFlex-40)<2)
  assert.ok(Math.abs(run.flex[0]+6.6)<2)
  assert.ok(run.flex[1]>run.stanceFlex+4)
  assert.ok(run.pelvisMM.every(n=>n>2&&n<55))
})

test('deep squat rolls back near the bottom and activates both sides on ascent',()=>{
  let bottom
  const squat=measure('squat',{},rows=>{bottom=rows.reduce((a,b)=>a.tilt<b.tilt?a:b)})
  assert.ok(Math.abs(squat.flex[1]-102.4)<2)
  assert.ok(Math.abs(squat.tilt[0]+10.8)<2&&Math.abs(squat.tilt[1]-10.7)<2)
  assert.ok(bottom.flex<squat.flex[1]-2)
  assert.ok(squat.peakActivationAt>squat.peakFlexAt)
  const p={...initial,mode:'squat'},drive=newHipDrive(),legs=[0,0]
  advanceLegs(legs,p,Math.PI,1,drive)
  assert.equal(hipParameters(p,legs[0],0,drive,0).activation,hipParameters(p,legs[1],0,drive,1).activation)
  const v=[-10,-82,0,10,-82,0]
  bendLegs(v,v.slice(),legs,0,null,drive.spread)
  assert.ok(v[0]<-15&&v[3]>15&&v[2]>30)
})

test('at zero amplitude movement-specific loads and leg swing settle to rest',()=>{
  const drive=newHipDrive(),legs=[0,0]
  for(const mode of ['run','walk','squat']){
    advanceLegs(legs,{...initial,mode,amplitude:0},Math.PI,1,drive)
    assert.deepEqual(legs,[0,0])
    assert.deepEqual(drive.load,[0,0])
    assert.equal(drive.spread,0)
  }
})
