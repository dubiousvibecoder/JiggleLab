import {test} from 'node:test'
import assert from 'node:assert/strict'
import {measure} from '../tools/measure-hips.mjs'
import {advancePose} from '../src/motion.js'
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
  assert.ok(Math.abs(result.camera12Hz[0]-10.8)<1)
  assert.ok(Math.abs(result.camera12Hz[1]-17.3)<1)
  assert.ok(Math.abs(result.flex[1]-29.6)<2)
  // A matching range alone can hide both sides moving in unison.
  assert.ok(result.markerAngle12HzDeg>11 && result.markerAngle12HzDeg<14)
  assert.ok(result.markerAngleRangeDeg>=result.markerAngle12HzDeg)
  assert.ok(result.peakAngleAt>result.peakActivationAt && result.peakAngleAt<.56)
  assert.ok(result.pelvisMM[1]<result.waistMM[1])
  assert.ok(result.pelvisMM.every(n=>n>1))
})

test('running separates stance, extension and swing, with load peaking after contact',()=>{
  const run=measure('run')
  assert.ok(run.peakActivationAt>.34&&run.peakActivationAt<.46)
  assert.ok(Math.abs(run.stanceFlex-40)<2)
  assert.ok(Math.abs(run.flex[0]+6.6)<2)
  assert.ok(run.flex[1]>run.stanceFlex+4)
  assert.ok(run.kneeFlex[1]>95&&run.kneeFlex[1]<115)
  assert.ok(run.pelvisMM.every(n=>n>2&&n<55))
})

test('squat hinges at the hip and activates both sides on ascent',()=>{
  let bottom
  const squat=measure('squat',{},rows=>{bottom=rows.reduce((a,b)=>a.kneeFlex>b.kneeFlex?a:b)})
  assert.ok(Math.abs(squat.flex[1]-102.4)<2)
  assert.ok(squat.tilt[0]>=-1&&squat.tilt[1]>20&&squat.tilt[1]<35)
  assert.ok(bottom.solvedFlex>90&&bottom.solvedFlex<110)
  assert.ok(bottom.kneeFlex>85&&bottom.kneeFlex<105)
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
  for(const mode of ['run','walk','heels','stairs','squat','jump','lunge','dance','circle','hips','bend']){
    advanceLegs(legs,{...initial,mode,amplitude:0},Math.PI,1,drive)
    assert.deepEqual(legs,[0,0])
    assert.deepEqual(drive.load,[0,0])
    assert.equal(drive.spread,0)
  }
})

test('the flexed posterior thigh retains bulk while the straight side stays still',()=>{
  const rest=[-9,-49,-10,9,-49,-10],v=rest.slice()
  bendLegs(v,rest,[Math.PI/2,0],0)
  // Halfway through the blend a chord would leave only 10 cm of radius.
  const radius=Math.hypot(v[1]+39,v[2])
  assert.ok(radius>11 && radius<Math.sqrt(200))
  assert.deepEqual(v.slice(3),rest.slice(3))
  assert.ok(Math.abs(v[2])<.001)
})

test('heel walk shortens the stride and narrows the knee track without crossing',()=>{
  assert.equal(initial.mode,'heels')
  const result=measure('heels')
  assert.ok(result.flex[0]>-7&&result.flex[0]<0)
  assert.ok(result.flex[1]>22&&result.flex[1]<28)
  assert.ok(result.markerAngleRangeDeg>11&&result.markerAngleRangeDeg<15)
  const drive=newHipDrive(),legs=[0,0],rest=[-9.35,-82,0,9.35,-82,0]
  for(let i=0;i<240;i++){
    advanceLegs(legs,initial,i*Math.PI/60,1/120,drive)
    if(i<120)continue
    const v=rest.slice()
    bendLegs(v,rest,legs,0,null,drive.spread,drive.bank,drive.narrow)
    const width=v[3]-v[0]
    assert.ok(width>12&&width<18, String(width))
  }
})

test('jump flexion follows loading and releases in flight',()=>{
  const p={...initial,mode:'jump',freq:1.25},drive=newHipDrive(),legs=[0,0]
  advanceLegs(legs,p,Math.PI*.45,1,drive)
  assert.ok(legs[0]<.1&&drive.load[0]===0)
  advanceLegs(legs,p,Math.PI*1.465,1,drive)
  assert.ok(legs[0]>.7&&legs[0]===legs[1]&&drive.load[1]>.7)
})

test('sitting hinges before settling and rising starts from the seated angle',()=>{
  const p={...initial,region:'both',mode:'sit'}
  const drive=newHipDrive(),legs=[0,0],pose=new Float64Array(6),velocity=pose.slice(),manual=pose.slice()
  const transition={legs:legs.slice()}
  function tick(){
    advancePose(0,p,manual,1/120,pose,velocity,transition)
    advanceLegs(legs,p,0,1/120,drive,transition)
  }
  for(let i=0;i<60;i++)tick()
  assert.ok(pose[3]>.35 && pose[1]>-12)
  assert.ok(legs[0]>.45&&legs[0]<.9)
  for(let i=0;i<100;i++)tick()
  assert.ok(Math.abs(pose[1]+36)<.01&&pose[3]<.06)
  assert.ok(legs.every(a=>Math.abs(a-1.47)<.01))
  p.mode='heels'
  transition.legs=legs.slice()
  tick()
  assert.ok(legs.every(a=>a>1.45))
})

test('stair ascent loads the leading leg before extension',()=>{
  const drive=newHipDrive(),legs=[0,0],p={...initial,mode:'stairs',freq:1.35}
  advanceLegs(legs,p,.45*4*Math.PI,1,drive)
  assert.ok(legs[1]>.75&&legs[0]<.3)
  assert.ok(drive.load[1]>.6&&drive.load[0]<.05)
  advanceLegs(legs,p,.95*4*Math.PI,1,drive)
  assert.ok(legs[0]>.75&&legs[1]<.3)
  assert.ok(drive.load[0]>.6&&drive.load[1]<.05)
})
