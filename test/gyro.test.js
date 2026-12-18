import test from 'node:test'
import assert from 'node:assert/strict'
import {PhoneMotion} from '../src/gyro.js'
import {initial} from '../src/settings.js'

const manual=[1,2,3,0,0,0]
function settle(s,p=initial){
  for(let i=0;i<160;i++)s.drivePose(manual,1/120,p,100)
  return Array.from(s.pose)
}
function loads(s,gain=100){
  const frame={drive:[0,-981,0],translation:[0,0,0]}
  s.applyAcceleration(frame,gain)
  return frame
}
test('tilt is relative to the first sample and handles heading wraparound',()=>{
  const s=new PhoneMotion()
  s.orientation({alpha:359,beta:0,gamma:0})
  assert.deepEqual(settle(s),manual)
  s.orientation({alpha:1,beta:0,gamma:0})
  assert.ok(Math.abs(settle(s)[5]-2*Math.PI/180)<.001)
  s.center(0)
  s.orientation({alpha:25,beta:85,gamma:12})
  assert.ok(settle(s).slice(3).every(x=>Math.abs(x)<.001))
})
test('landscape maps tilt and acceleration to the screen axes without adding gravity twice',()=>{
  const s=new PhoneMotion()
  s.center(90)
  s.orientation({beta:0,gamma:0})
  s.orientation({beta:30,gamma:0})
  s.motion({accelerationIncludingGravity:{x:0,y:9.81,z:0}},90)
  const pose=settle(s)
  assert.ok(Math.abs(pose[4]-Math.PI/6)<.001)
  assert.equal(loads(s).drive[1],-981)
  s.motion({acceleration:{x:3,y:0,z:0}},100)
  settle(s)
  const f=loads(s,50)
  assert.ok(Math.abs(f.drive[1]+1131)<.01)
  assert.ok(Math.abs(f.translation[1]+150)<.01)
  assert.deepEqual(loads(s,0).drive,[0,-981,0])
})
test('invalid samples are ignored, stale acceleration decays and rotation rate works on its own',()=>{
  const s=new PhoneMotion()
  s.orientation({beta:null,gamma:0})
  s.motion({rotationRate:{beta:90,gamma:0,alpha:0}},0)
  s.motion({rotationRate:{beta:90,gamma:0,alpha:0},acceleration:{x:1000,y:0,z:0}},50)
  assert.ok(Math.abs(settle(s)[3]-Math.PI/40)<.001)
  assert.ok(Math.abs(loads(s).drive[0])<=1800)
  s.motion({acceleration:{x:null,y:Infinity,z:0}},90)
  for(let i=0;i<120;i++)s.drivePose(manual,1/120,initial,500)
  assert.ok(Math.abs(loads(s).drive[0])<.001)
  assert.ok(Math.abs(settle(s,{...initial,tiltGain:0})[3])<.001)
})
