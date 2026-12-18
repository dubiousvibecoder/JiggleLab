import test from 'node:test'
import assert from 'node:assert/strict'
import {initial} from '../src/settings.js'
import {outfit,outfits,wear} from '../src/wardrobe.js'
import {Tissue} from '../src/physics.js'
import {measure} from '../tools/measure.mjs'
import {Group,Vector3} from 'three'
import {makeSkirt} from '../src/skirt.js'

test('a legacy top preset and new garment presets retain their support',()=>{
  assert.equal(outfit({...initial,cloth:true}),outfits.sport)
  const p={...initial}
  const ids=new Set()
  for(const [key,item] of Object.entries(outfits)){
    wear(p,key)
    assert.equal(p.support,item.support)
    assert.equal(p.compression,item.compression)
    ids.add(item.id)
    p.tint='#31423f'
    p.support=37
    const saved={...initial,...JSON.parse(JSON.stringify(p))}
    assert.equal(outfit(saved),item)
    assert.equal(saved.tint,p.tint)
    assert.equal(saved.support,37)
  }
  assert.equal(ids.size,Object.keys(outfits).length)
  wear(p,'')
  assert.equal(outfit(p),null)
})

test('changing clothes updates local support and preserves a finite simulation',()=>{
  for(const breastSize of [55,100,150]){
    const p={...initial,breastSize}
    const b=new Tissue(p,1)
    for(const key of [...Object.keys(outfits),'']){
      wear(p,key)
      for(let i=0;i<30;i++)b.step(1/p.hz,p,[0,-981,0])
      assert.ok(b.x.every(Number.isFinite))
      if(key==='leather'||key==='cross'){
        const values=b.coverage.filter((v,i)=>b.weight[i])
        assert.ok(Math.max(...values)>5*Math.min(...values))
      }
    }
    assert.equal(b.coverage,null)
  }
})

test('a structured corset provides more restraint than a soft dress',()=>{
  function span(key){
    const p={}
    wear(p,key)
    return measure('run',p).Ymm
  }
  assert.ok(span('corset')<span('satin')*.8)
})

test('skirt follows the torso at the waist and swings at the hem',()=>{
  const root=new Group(),update=makeSkirt(root),mesh=root.children[0]
  const tint=new Vector3(.5,.6,.7)
  for(const item of [outfits.satin,outfits.fitted]){
    update(item,tint,[0,0])
    const pos=mesh.geometry.attributes.position.array
    const baseline=pos.slice()
    update(item,tint,[2,1])
    assert.ok(mesh.visible&&pos.every(Number.isFinite))
    assert.equal(pos[0],baseline[0])
    assert.ok(Math.abs(pos.at(-3)-baseline.at(-3)-2)<.0001)
  }
  update(outfits.lace,tint,[0,0])
  assert.equal(mesh.visible,false)
})
