import {palettes,menus} from './appearance.js'
import {initial,modes,ranges,regions,finishes,bottoms} from './settings.js'
import {outfits} from './wardrobe.js'
import {decals} from './patterns.js'
import {hasClasp,hasStraps} from './fasteners.js'

// Version 1 shares only preset fields. No permissions, recordings or local names.
// Older v1 links omitted the flat walk. Write the new gait explicitly.
const defaults={...initial,mode:'walk',fit:0,peeled:0}
const colors=[...Object.keys(palettes),'bottomTint','tint','patchTint','nippleTint','areolaTint']
const choices={...menus,region:regions,finish:finishes,bottom:bottoms,mode:modes,garment:outfits,pasties:decals}

export function configurationLink(p,base){
  const url=new URL(base)
  const data=new URLSearchParams({jl:'1'})
  for(const key of Object.keys(defaults)){
    const value=p[key]
    if(key==='censor'||value===undefined||(value===defaults[key]&&!(p.region==='full'&&['cloth','bottom'].includes(key))))continue
    data.set(key,String(value))
  }
  url.search=''
  url.hash=data.toString()
  return url.href
}

export function readConfiguration(hash){
  if(!hash.startsWith('#jl='))return
  if(hash.length>4096)return null
  const data=new URLSearchParams(hash.slice(1))
  if(data.get('jl')!=='1')return null
  const result={...defaults},seen=new Set()
  for(const [key,value] of data){
    if(seen.has(key))return null
    seen.add(key)
    if(key==='jl')continue
    if(Object.hasOwn(ranges,key)){
      const [,,min,max,step]=ranges[key]
      const n=Number(value),ticks=(n-min)/step
      if(!value.trim()||!Number.isFinite(n)||n<min||n>max||Math.abs(ticks-Math.round(ticks))>1e-6)return null
      result[key]=n
    }else if(Object.hasOwn(choices,key)&&Object.hasOwn(choices[key],value))result[key]=value
    else if(colors.includes(key)&&/^#[0-9a-f]{6}$/i.test(value))result[key]=value
    else if(key==='cloth'&&['true','false'].includes(value))result.cloth=value==='true'
    else if(key==='fit'&&/^[0-7]$/.test(value))result.fit=Number(value)
    else if(key==='peeled'&&/^[0-2]$/.test(value))result.peeled=Number(value)
    else return null
  }
  if(result.region==='full'){
    if(!seen.has('cloth'))result.cloth=true
    if(!seen.has('bottom'))result.bottom='leggings'
  }
  const id=result.cloth?outfits[result.garment].id:0
  if((result.fit&3)&&!hasStraps(id))return null
  if((result.fit&4)&&!hasClasp(id))return null
  if(result.peeled&&!result.pasties)return null
  return result
}
