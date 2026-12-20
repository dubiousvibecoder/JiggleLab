import {physiques,buildProfile,characterData,readCharacter} from './appearance.js'
import {ranges} from './settings.js'

export function characterPanel(section,p,apply,notice){
  const controls=document.createElement('div')
  controls.dataset.studio=''
  controls.innerHTML=`<div class="builds"></div>
    <div class="line"><button class="box" id="saveCharacter">Save JSON</button>
    <button class="box" id="loadCharacter">Import JSON</button></div>
    <input type="file" hidden accept="application/json,.json">
    <p>Profiles keep appearance and proportions. Clothing and motion stay in this scene.</p>`
  section.querySelector('summary').after(controls)
  for(const name of Object.keys(physiques)){
    const b=document.createElement('button')
    b.className='box';b.textContent=name
    b.onclick=()=>apply(buildProfile(name))
    controls.querySelector('.builds').append(b)
  }
  controls.querySelector('#saveCharacter').onclick=()=>{
    const file=JSON.stringify({version:1,character:characterData(p)},null,2)
    const link=document.createElement('a')
    link.download='JiggleLab-character.json'
    link.href=URL.createObjectURL(new Blob([file],{type:'application/json'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  const input=controls.querySelector('input')
  controls.querySelector('#loadCharacter').onclick=()=>input.click()
  input.onchange=async()=>{
    const file=input.files[0]
    input.value=''
    if(!file)return
    try{
      if(file.size>16384)throw Error()
      const profile=readCharacter(await file.text(),ranges)
      if(!section.inert&&p.region==='full')apply(profile)
    }catch{notice('Invalid JiggleLab character file')}
  }
}
