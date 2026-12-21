import {readPack,packName} from './hdPack.js'

export function graphics(p,display,scene,controller,panels,notice,peer){
  const section=document.createElement('details')
  section.dataset.studio=''
  section.open=true
  section.id='graphics'
  const fileMode=!/^https?:/.test(document.baseURI)
  const label=fileMode?'Open HD pack…':'Load HD · '+(HD_SIZE/1e6).toFixed(1)+' MB'
  section.innerHTML=`<summary>Graphics <span>Render quality</span></summary>
  <div class="line"><button id="hdLoad" data-zone="full" class="box">${label}</button><input type="file" accept=".bin" hidden>
  <select id="quality" aria-label="Render quality"><option value="auto">Auto</option><option value="eco">Performance</option><option value="fine">High</option></select></div>
  <output id="renderStats"></output><output id="timeStats"></output><p id="hdStatus" data-zone="full" role="status">${fileMode?'Choose '+packName+' from the release.':'Studio athlete · remembers your choice when storage is available.'} Fixed training suit. Contact and wardrobe use the standard model.</p>`
  document.getElementById('stature').closest('details').before(section)
  for(const el of section.querySelectorAll('[data-zone]'))el.hidden=p.region!=='full'
  const button=section.querySelector('button'),input=section.querySelector('input')
  const status=section.querySelector('p'),info=status.textContent
  section.querySelector('select').onchange=e=>{display.quality=e.target.value}
  const scope=fileMode?document.baseURI.split(/[?#]/)[0]:new URL('.',document.baseURI).href
  const preference='jl:hd:'+scope+(peer?':B':':A')
  let loaded=false,saved=false,attempted=false,cancelled=false
  function chooseHD(on){
    toggle(on)
    try{
      if(on)localStorage.setItem(preference,'on')
      else localStorage.removeItem(preference)
    }catch{/* Private browsing can block preferences. */}
  }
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
  async function load(file,cacheOnly=false){
    cancelled=false
    button.disabled=true
    status.textContent='Loading athlete…'
    try{
      const pack=await readPack(file,{cacheOnly})
      if(!pack){status.textContent=info;return}
      await scene.installHD(pack.bytes)
      loaded=true;saved=pack.cached
      if(!cancelled&&p.region==='full')chooseHD(true)
      else toggle(false)
    }catch(e){
      status.textContent='Could not load HD. '+(fileMode?'Choose the matching '+packName+'.':'Check the connection and retry.')
    }finally{button.disabled=false}
  }
  button.onclick=()=>loaded?chooseHD(!display.hd):fileMode?input.click():load()
  input.onchange=()=>{if(input.files[0])load(input.files[0]);input.value=''}
  function standard(){
    cancelled=true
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
  // Called on region changes, including initial and shared configurations.
  // A missing or outdated copy always requires a new explicit download.
  return function restore(){
    if(p.region!=='full'||attempted||loaded||button.disabled)return
    attempted=true
    try{
      if(localStorage.getItem(preference)==='on')load(undefined,true)
    }catch{/* Standard is always available. */}
  }
}
