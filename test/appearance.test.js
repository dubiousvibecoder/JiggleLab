import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,ranges} from '../src/settings.js'
import {buildProfile,physiques,characterData,readCharacter,contour,proportions} from '../src/appearance.js'
import {configurationLink,readConfiguration} from '../src/share.js'
import {armPose,spinePose} from '../src/performance.js'

const full={...initial,region:'full',cloth:true,bottom:'leggings',fit:0,peeled:0}
test('character JSON round trips all builds while excluding clothing, camera, scene, motion and privacy fields',()=>{
  for(const name in physiques){
    const p={...full,...buildProfile(name),hairstyle:'bun',hairColor:'#bca564',censor:false}
    const character=characterData(p)
    assert.equal(character.hairColor,'#bca564')
    assert.deepEqual(readCharacter(JSON.stringify({version:1,character}),ranges),character)
    for(const key of ['cloth','locationSet','mode','shadows','censor'])assert.ok(!(key in character))
  }
})

test('character validation rejects unknown, incomplete and incompatible files',()=>{
  const base=characterData(full)
  for(const override of [{jaw:125},{stature:155.2},{fat:99},{eyeColor:'blue'},{hairstyle:'constructor'},{jaw:null},{censor:false}]){
    assert.throws(()=>readCharacter(JSON.stringify({version:1,character:{...base,...override}}),ranges))
  }
  assert.throws(()=>readCharacter('{}'.repeat(10000),ranges))
  assert.throws(()=>readCharacter('{"version":1,"character":{}}',ranges))
})

test('upper and lower waist contours stay joined and endpoints stay anchored',()=>{
  const p={...full,...buildProfile('Curvy')},shape=proportions(p)
  const motion=new Float64Array(21).fill(.63)
  const rest=[10,-15,7,11,-16,-6,7,-124,0],upper=rest.slice(),lower=rest.slice()
  contour(upper,rest,shape,motion,false)
  contour(lower,rest,shape,motion,true,[.5,.8])
  assert.deepEqual(lower,upper)
  assert.ok(lower[0]>10)
  assert.deepEqual(lower.slice(6),rest.slice(6))
  const a=armPose({...p,shoulders:88},'left',0,0,null)
  const b=armPose({...p,shoulders:112},'left',0,0,null)
  assert.ok(a.shoulder.x<b.shoulder.x)
  assert.ok(spinePose(new Float64Array(6),null,{...p,posture:10})[3]>0)
})

test('room and appearance links are validated and start with censorship on',()=>{
  const p={...full,locationSet:'gym',mirror:'right',occlusion:40,aperture:15,shadows:'soft',hairstyle:'bob',eyeColor:'#336689'}
  assert.deepEqual(readConfiguration(new URL(configurationLink({...p,censor:false},'https://example.test/')).hash),p)
  for(const invalid of ['locationSet=foo','hairstyle=__proto__','mirror=on','occlusion=99','jaw=80','hairColor=red']){
    assert.equal(readConfiguration('#jl=1&'+invalid),null)
  }
})
