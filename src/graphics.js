import {readPack,packName} from './hdPack.js'

export function graphics(p,display,scene,controller,panels,notice){
  const section=document.createElement('details')
  section.dataset.zone='full'
  section.dataset.studio=''
  section.hidden=p.region!=='full'
  section.open=true
  section.id='graphics'
  const fileMode=!/^https?:/.test(document.baseURI)
  const label=fileMode?'Open HD pack…':'Load HD · '+(HD_SIZE/1e6).toFixed(1)+' MB'
  section.innerHTML=`<summary>Graphics <span>Full body</span></summary>
  <div class="line"><button id="hdLoad" class="box">${label}</button><input type="file" accept=".bin" hidden>
  <select id="quality" aria-label="Render quality"><option value="auto">Auto</option><option value="eco">Performance</option><option value="fine">High</option></select></div>
  <output id="renderStats"></output><p id="hdStatus" role="status">${fileMode?'Choose '+packName+' from the release.':'Optional athletic model · saved offline when available.'} Fixed training suit. Contact and wardrobe use the standard model.</p>`
  document.getElementById('stature').closest('details').before(section)
  const button=section.querySelector('button'),input=section.querySelector('input')
  const status=section.querySelector('p'),info=status.textContent
  section.querySelector('select').onchange=e=>{display.quality=e.target.value}
  let loaded=false,saved=false
  function toggle(on){
    display.hd=on
    button.textContent=on?'Use standard':loaded?'Use HD':label
    button.classList.toggle('active',on)
    status.textContent=on?'HD · '+(saved?'saved offline':'this session')+' · Fixed suit. Contact, clothing and mesh inspection use the standard model.':info
    if(on){
      if(display.wire||display.heat)document.getElementById('surface').click()
      controller.clear()
      controller.choose('orbit')
      if(p.locationSet==='none')p.locationSet='neutral'
      panels.sync()
    }
  }
  async function load(file){
    button.disabled=true
    status.textContent='Loading athlete…'
    try{
      const {bytes,cached}=await readPack(file)
      await scene.installHD(bytes)
      loaded=true;saved=cached
      toggle(p.region==='full')
    }catch(e){
      status.textContent='Could not load HD. '+(fileMode?'Choose the matching '+packName+'.':'Check the connection and retry.')
    }finally{button.disabled=false}
  }
  button.onclick=()=>loaded?toggle(!display.hd):fileMode?input.click():load()
  input.onchange=()=>{if(input.files[0])load(input.files[0]);input.value=''}
  function standard(){
    if(display.hd){
      toggle(false)
      if(p.region==='full')notice('Standard model · Use HD in Graphics to return')
    }
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('#wardrobe,[data-panel="clothes"],[data-panel="contact"],[data-tool]:not([data-tool="orbit"],[data-tool="move"])'))standard()
  },true)
  document.addEventListener('input',e=>{
    if(e.target.closest('[data-group="clothes"]'))standard()
  },true)
}
