import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {initial} from '../src/settings.js'
import {advanceLegs,bendLegs,newHipDrive,positionRig} from '../src/hips.js'
import {advancePose} from '../src/motion.js'
import {ankleHeight,femur,shin,footTarget,stairStep,soleLift,solveKnee,skeleton} from '../src/skeleton.js'

function near(a,b){
  assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
}

test('the knee solver preserves segment lengths even at singular or unreachable targets',()=>{
  const hip=new Vector3()
  for(const target of [hip,new Vector3(0,0,130),new Vector3(0,-60,15)]){
    const {ankle,knee}=solveKnee(hip,target,new Vector3(0,0,1))
    near(hip.distanceTo(knee),femur)
    near(knee.distanceTo(ankle),shin)
    if(target.y)near(target.distanceTo(ankle),0)
  }
})

test('zero height uses the flat footpath, with a constant belt speed during stance',()=>{
  const p={...initial,mode:'heels',heelHeight:0}
  let previous
  for(let i=0;i<100;i++){
    const phase=4*Math.PI*(.36+i/100)
    const f=footTarget(p,phase,1)
    assert.deepEqual(f,footTarget({...p,mode:'walk'},phase,1))
    // Measure on the planted section. The ankle rotates about the heel
    // at strike and about the forefoot before toe-off.
    if(i>10&&i<40)near(previous-f.target.z,1.32)
    previous=f.target.z
  }
})

for(const height of [0,8,15])test(`planted soles and joint alignment over a stride at ${height} cm`,()=>{
  const p={...initial,mode:'heels',region:'both',heelHeight:height}
  const root=new Group(),pelvis=new Group(),turn=new Quaternion()
  root.add(pelvis)
  const drive=newHipDrive(),legs=[0,0],dt=1/p.hz,pose=new Float64Array(6),vel=pose.slice(),manual=pose.slice()
  const period=2*p.hz/p.freq
  const stance=[0,0],clearance=[0,0],peak=[0,0]
  for(let i=0;i<2*period;i++){
    const phase=4*Math.PI*i/period
    advancePose(phase,p,manual,dt,pose,vel)
    advanceLegs(legs,p,phase,dt,drive)
    positionRig(root,pelvis,pose,turn,p,drive)
    if(i<period)continue
    const rig=skeleton(p,phase,pose,pelvis.matrix,drive)
    for(const [j,{hip,knee,ankle,target,footMatrix,roll}] of rig.legs.entries()){
      near(hip.distanceTo(knee),femur)
      near(knee.distanceTo(ankle),shin)
      near(new Vector3().setFromMatrixPosition(footMatrix).distanceTo(target),0)
      const rest=[hip.x,-82,0,hip.x,-124,0],pos=rest.slice()
      bendLegs(pos,rest,legs,0,null,0,0,0,0,rig)
      near(new Vector3().fromArray(pos).distanceTo(knee),0)
      near(new Vector3().fromArray(pos,3).distanceTo(ankle),0)
      const gap=footMatrix.elements[13]-rig.floor-ankleHeight-height-soleLift(height,roll)
      assert.ok(gap>-1e-6)
      if(gap<1e-6)stance[j]++
      clearance[j]=Math.max(clearance[j],gap)
      peak[j]=Math.max(peak[j],knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))*180/Math.PI)
    }
  }
  for(const j of [0,1]){
    assert.ok(Math.abs(stance[j]/period-(height===0 ? .62 : .65))<.02)
    assert.ok(clearance[j]>1)
    if(height===0)assert.ok(peak[j]>60&&peak[j]<70)
    if(height===8)assert.ok(peak[j]>47&&peak[j]<56)
  }
})

test('a narrow pelvis and maximum amplitude leave room for both shoes',()=>{
  const p={...initial,mode:'heels',pelvis:85,heelHeight:15,amplitude:200}
  const left=footTarget(p,0,-1),right=footTarget(p,0,1)
  assert.ok(right.target.x-left.target.x>2*4.62*1.045)
})

test('a change of gait starts at the previous ankle position and ends on the new path',()=>{
  const p={...initial,mode:'heels'},phase=2.2
  const footStart=[-1,1].map(side=>footTarget(p,phase,side))
  const next={...p,mode:'squat'}
  for(const [j,side] of [-1,1].entries()){
    const at=footBlend=>footTarget(next,phase,side,null,{footStart,footBlend})
    near(at(0).target.distanceTo(footStart[j].target),0)
    near(at(1).target.distanceTo(footTarget(next,phase,side).target),0)
  }
})

test('walking rolls from heel to forefoot before lifting the shoe',()=>{
  for(const height of [0,8,15]){
    const p={...initial,mode:'heels',heelHeight:height}
    const at=t=>footTarget(p,(t+.36)*4*Math.PI,1)
    assert.ok(at(0).roll<-.1)
    near(at(.27).roll,0)
    assert.ok(at(.57).roll>.15)
    near(at(.57).lift,soleLift(height,at(.57).roll))
    assert.ok(at(.75).lift>soleLift(height,at(.75).roll)+1)
  }
})

test('the support leg stays put during a reverse lunge and the other foot lifts',()=>{
  const p={...initial,mode:'lunge'}
  for(let i=0;i<100;i++){
    const phase=i/100*4*Math.PI,side=i<50?1:-1
    const f=footTarget(p,phase,side)
    near(f.target.z,0)
    near(f.lift,0)
  }
  const rear=phase=>footTarget(p,phase,-1)
  assert.ok(rear(.3*Math.PI).lift>soleLift(0,rear(.3*Math.PI).roll)+4)
  near(rear(.8*Math.PI).target.z,rear(1.2*Math.PI).target.z)
  assert.ok(rear(Math.PI).target.z < -70)
})

test('a planted shoe follows its stair tread as the next step descends',()=>{
  for(const t of [.02,.15,.3,.44]){
    const f=footTarget({...initial,mode:'stairs'},(t+.36)*4*Math.PI,1)
    const step=stairStep(t,1),next=stairStep(t-.5,1)
    near(step.y,f.lift)
    near(step.z,f.target.z)
    near(next.y-step.y,16)
    near(next.z-step.z,28)
  }
})

test('the stance leg reaches the floor at slow and brisk cadences without locking',()=>{
  for(const [mode,heelHeight,freq] of [['walk',0,3],['heels',8,2.5],['heels',15,3.5],['run',0,1.2]]){
    const p={...initial,region:'both',mode,heelHeight,freq}
    const root=new Group(),pelvis=new Group(),turn=new Quaternion()
    root.add(pelvis)
    const drive=newHipDrive(),legs=[0,0],dt=1/p.hz,pose=new Float64Array(6),vel=pose.slice(),manual=pose.slice()
    const period=2*p.hz/freq
    for(let i=0;i<2*period;i++){
      const phase=4*Math.PI*i/period
      advancePose(phase,p,manual,dt,pose,vel)
      advanceLegs(legs,p,phase,dt,drive)
      if(i<period)continue
      positionRig(root,pelvis,pose,turn,p,drive)
      for(const {footMatrix,target,hip,ankle} of skeleton(p,phase,pose,pelvis.matrix,drive).legs){
        near(new Vector3().setFromMatrixPosition(footMatrix).distanceTo(target),0)
        assert.ok(hip.distanceTo(ankle)<femur+shin-.05)
      }
    }
  }
})
