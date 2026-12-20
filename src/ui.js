import {characterPanel} from './characterPanel.js'
import {menus,palettes} from './appearance.js'
import {combined} from './settings.js'
import {Spline,MoveHorizontal,Pin,createElement,Bookmark,ChevronDown,CircleHelp,Box,Orbit,Move,Hand,HandGrab,Pointer,Scan,RotateCcw,Pause,Play,StepForward,Repeat2,PanelRight,SlidersHorizontal,Activity,Layers,Shirt,Dna,Earth,Cpu,ChartSpline,Maximize2,Minus,X,Trash2,Volleyball,Waypoints,Flame,Move3d,PersonStanding,Footprints,Plus,Square} from 'lucide'
import {regions,bottoms,finishes,ranges,modes,sections,initial,presets} from './settings.js'
import {hipForm,hipParameters} from './hips.js'
import {shape,tissueMass} from './physics.js'
import {outfits,wear} from './wardrobe.js'
import {decals} from './patterns.js'
import {bindPhone} from './gyro.js'
import {configurationLink,readConfiguration} from './share.js'
const icons={paths:Spline,slide:MoveHorizontal,pin:Pin,bookmark:Bookmark,down:ChevronDown,help:CircleHelp,box:Box,orbit:Orbit,move:Move,hand:Hand,grab:HandGrab,press:Pointer,focus:Scan,reset:RotateCcw,pause:Pause,play:Play,step:StepForward,replay:Repeat2,panel:PanelRight,settings:SlidersHorizontal,activity:Activity,layers:Layers,shirt:Shirt,dna:Dna,earth:Earth,cpu:Cpu,chart:ChartSpline,expand:Maximize2,minus:Minus,close:X,trash:Trash2,sphere:Volleyball,mesh:Waypoints,heat:Flame,vectors:Move3d,body:PersonStanding,walk:Footprints,plus:Plus,stop:Square}
export const $=id=>document.getElementById(id)
export function icon(el,key){
 const size=['down','expand','minus','plus'].includes(key)?15:el.closest('#tools,header,.panelHead')?20:18
 const svg=createElement(icons[key],{width:size,height:size,'stroke-width':1.8})
 if(el.tagName==='I')el.replaceWith(svg)
 else el.replaceChildren(svg)
}
let toast
export function notice(text){
 clearTimeout(toast)
 $('tip').textContent=text;$('tip').hidden=false
 toast=setTimeout(()=>$('tip').hidden=true,3200)
}
export function ui(p,change,apply,phone){
 const settings=$('settings')
 const choices=items=>Object.entries(items).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
 $('region').innerHTML=choices(regions)
 const names={hairstyle:'Hairstyle',locationSet:'Room',mirror:'Mirror',shadows:'Shadows'}
 function field(key){
   if(Object.hasOwn(palettes,key))return '<label class="row switch tintRow">'+palettes[key]+'<input type="color" id="'+key+'"></label>'
   if(Object.hasOwn(menus,key))return '<label class="menuLine">'+names[key]+'<select id="'+key+'">'+choices(menus[key])+'</select></label>'
   if(key==='bottomTint')return '<label class="row switch tintRow">Bottom color<input type="color" id="bottomTint"></label>'
   if(key==='bottom'||key==='finish')return '<label class="select mode"><select id="'+key+'" aria-label="'+(key==='bottom'?'Lower clothing':'Model finish')+'">'+choices(key==='bottom'?bottoms:finishes)+'</select><i data-i="down"></i></label>'
   if(key==='censor')return '<label class="row switch">Censorship<input id="censor" type="checkbox" checked></label>'
   if(key==='nippleTint'||key==='areolaTint')return '<label class="row switch tintRow">'+(key==='nippleTint'?'Nipple color':'Areola color')+'<input type="color" id="'+key+'"></label>'
   if(key==='pasties')return '<div class="patchRow"><label class="select mode"><select id="pasties" aria-label="Pasties"><option value="">No pasties</option>'+Object.entries(decals).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')+'</select><i data-i="down"></i></label><input type="color" id="patchTint" title="Pastie color" aria-label="Pastie color"></div>'
   if(key==='mode')return '<label class="select mode"><i data-i="walk"></i><select id="mode" aria-label="Motion">'+Object.entries(modes).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select><i data-i="down"></i></label>'
   if(key==='garment')return '<label class="select mode"><i data-i="shirt"></i><select id="garment" aria-label="Clothing"><option value="">No clothing</option>'+Object.entries(outfits).map(([id,item])=>'<option value="'+id+'">'+item.name+'</option>').join('')+'</select><i data-i="down"></i></label>'
   if(key==='tint'){
     const colors={'Graphite':'#232438','Ivory':'#e6dbc7','Cherry':'#991e46','Lilac':'#9771ca','Ocean':'#246071','Emerald':'#136860','Cognac':'#874329'}
     return '<div id="palette">'+Object.entries(colors).map(([name,hex])=>'<button title="'+name+'" data-hex="'+hex+'" style="background:'+hex+'"></button>').join('')+'<input id="tint" type="color" aria-label="Custom color" title="Custom color"></div>'
   }
   const [name,,min,max,step]=ranges[key]
   return `<label class="setting"><div>${name}<output id="val-${key}"></output></div><input aria-label="${name}" id="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`
 }
 settings.insertAdjacentHTML('afterbegin','<div class="sizing">'+['breastSize','sag','fullness'].map(field).join('')+'<div id="massInfo"></div></div>')
 sections.forEach(([symbol,title,keys],i)=>{
   const details=document.createElement('details')
   details.open=i<2||title==='Tissue properties'
   if(['Butt geometry','Butt tissue','Pelvis','Lower clothing'].includes(title))details.dataset.zone='lower'
   if(['Tissue properties','Geometry','Anatomy','Clothing'].includes(title))details.dataset.zone='upper'
   if(['Character','Face & hair','Scene & camera'].includes(title))details.dataset.zone='full'
   if(symbol==='shirt')details.dataset.group='clothes'
   if(symbol==='hand')details.dataset.group='contact'
   const head='<summary><i data-i="'+symbol+'"></i>'+title+'<i data-i="down"></i></summary>'
   const visible=keys.includes('heelHeight')?4:3
   details.innerHTML=head+(i<2?keys.slice(0,visible).map(field).join('')+'<details class="more"><summary>Advanced<i data-i="down"></i></summary>'+keys.slice(visible).map(field).join('')+'</details>':keys.map(field).join(''))
   if(title==='Butt geometry')details.insertAdjacentHTML('beforeend','<div id="hipMassInfo"></div>')
   settings.append(details)
   details.ontoggle=()=>{if(i>1&&details.open&&details.matches(':focus-within'))details.scrollIntoView({block:'nearest',behavior:'smooth'})}
 })
 // Keep the character tools above the open geometry groups.
 const character=$('stature').closest('details')
 const sizing=settings.querySelector('.sizing')
 sizing.before(character,$('jaw').closest('details'),$('locationSet').closest('details'))
 characterPanel(character,p,values=>{
   if(!change('region'))return
   apply({...p,...values})
   sync()
   notice('Character loaded')
 },notice)
 const modeRow=$('mode').closest('label')
 modeRow.insertAdjacentHTML('afterend',`<div id="gyroPanel" hidden>
   <p role="status"></p><div class="row"><button class="box" id="enableGyro">Enable motion</button><button class="box" id="recenter" disabled>Recenter</button></div>
   ${field('tiltGain')}${field('shakeGain')}</div>`)
 const phoneMode=bindPhone(phone,$('gyroPanel'))
 document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i))
 for(const b of document.querySelectorAll('[data-hex]'))b.onclick=()=>{
   $('tint').value=b.dataset.hex
   $('tint').dispatchEvent(new Event('input',{bubbles:true}))
 }
 const compact=matchMedia('(max-width:900px), (max-height:540px)')
 const aside=document.querySelector('aside'),chart=$('chart')
 let opened=''
 function panel(name){
   opened=name
   document.body.dataset.panel=name
   aside.hidden=name===''||name==='chart'
   chart.hidden=name!=='chart'
   document.querySelectorAll('[data-panel]').forEach(b=>{
     if(b.tagName==='BUTTON')b.classList.toggle('selected',b.dataset.panel===name)
   })
   const section=settings.querySelector('[data-group="'+name+'"]')
   if(section)section.open=true
   if(name==='clothes'&&p.region!=='breasts')$('bottom').closest('details').open=true
   settings.scrollTop=0
   if(name==='chart'&&chart.classList.contains('mini'))$('hideChart').click()
 }
 function layout(){
   $('showPanel').hidden=true
   document.body.classList.toggle('compact',compact.matches)
   if(compact.matches){
     document.querySelector('main').append(chart)
     panel('')
   }else{
     $('stage').insertBefore(chart,$('player'))
     aside.hidden=chart.hidden=false
     delete document.body.dataset.panel
   }
 }
 document.querySelectorAll('#dock button').forEach(btn=>btn.onclick=()=>panel(btn.dataset.panel===opened?'':btn.dataset.panel))
 $('wardrobe').onclick=()=>{
   $('showPanel').click()
   const section=$(p.region==='butt'?'bottom':'garment').closest('details')
   section.open=true
   section.scrollIntoView({block:'nearest',behavior:'smooth'})
 }
 function sync(){
   const lower=p.region!=='breasts',upper=p.region!=='butt'
   $('region').value=p.region
   $('portraitOption').hidden=p.region!=='full'
   document.body.dataset.region=p.region
   $('trace').hidden=!combined(p.region)
   $('bottom').value=p.bottom
   $('bottomTint').value=p.bottomTint
   $('finish').value=p.finish
   for(const key of [...Object.keys(menus),...Object.keys(palettes)])$(key).value=p[key]
   $('focusDepth').closest('label').hidden=!p.aperture
   $('scattering').closest('label').hidden=p.region!=='full'
   $('hairMotion').closest('label').hidden=p.hairstyle==='bun'
   settings.querySelector('.sizing').hidden=!upper
   for(const d of settings.querySelectorAll('[data-zone]'))d.hidden=d.dataset.zone==='full'?p.region!=='full':d.dataset.zone==='upper'?!upper:!lower
   const extended=combined(p.region)&&p.cloth&&[6,7,8].includes(outfits[p.garment]?.id)
   if(lower){
     const mass=side=>tissueMass(hipParameters(p),hipForm(p,side)).toFixed(2)
     $('hipMassInfo').textContent='Mass · left '+mass(1)+' kg · right '+mass(-1)+' kg'
   }
   $('bottom').disabled=extended
   $('bottom').closest('label').hidden=extended
   for(const k of ['bottomTight','bottomFolds','bottomSupport','bottomSlip','bottomPull'])$(k).closest('label').hidden=!extended&&p.bottom==='none'
   $('bottom').title=extended?'Controlled by dress or bodysuit':'Lower clothing'
   $('bottomTint').closest('label').hidden=extended||p.bottom==='none'
   for(const [key,[,,min,max,step,unit]] of Object.entries(ranges)){
     const input=$(key),value=p[key]
     input.value=value
     input.style.setProperty('--pct',(value-min)/(max-min)*100+'%')
     $('val-'+key).textContent=value.toFixed(step===1||step>1?0:step<.1?2:1)+(unit==='×'?'':' ')+unit
     if(key==='gland')$('val-'+key).textContent+=' · fat '+(100-value)+' %'
   }
   const grams=side=>Math.round(1000*tissueMass(p,shape(p,side)))
   $('massInfo').textContent='Mass · left '+grams(1)+' g · right '+grams(-1)+' g'
   $('garment').value=p.cloth?p.garment:''
   $('tint').value=p.tint
   $('palette').hidden=!p.cloth
   $('pasties').value=p.pasties
   refit.hidden=!p.cloth&&!p.pasties
   $('censor').checked=p.censor
   for(const key of ['nippleTint','areolaTint'])$(key).value=p[key]
   for(const key of ['nippleDiameter','nippleHeight','areolaDiameter','nippleTint','areolaTint'])$(key).closest('label').hidden=p.censor
   $('patchTint').value=p.patchTint
   $('patchSize').closest('label').hidden=!p.pasties
   $('wardrobe').classList.toggle('selected',!!((upper&&(p.cloth||p.pasties))||(lower&&p.bottom!=='none')))
   for(const b of document.querySelectorAll('[data-hex]'))b.classList.toggle('picked',b.dataset.hex===p.tint)
   for(const k of ['support','compression','taut','folds','slipRate','pull'])$(k).closest('label').hidden=!p.cloth
   $('mode').value=p.mode
   $('heelHeight').closest('label').hidden=p.mode!=='heels'
   const belt=p.mode==='treadmill'
   for(const key of ['beltSpeed','incline'])$(key).closest('label').hidden=!belt
   $('freq').closest('label').hidden=belt
   if(belt)$('freq').closest('.more').open=true
   const gyro=p.mode==='gyro'
   phoneMode(gyro)
   for(const key of ['speed','amplitude'])$(key).closest('label').hidden=gyro||belt
   $('freq').closest('.more').hidden=gyro
 }
 const refit=document.createElement('button')
 refit.id='refit';refit.className='box'
 refit.textContent='Refasten & reapply'
 $('pasties').closest('.patchRow').after(refit)
 refit.onclick=()=>{change('refit');sync();notice('Selected items restored')}
 sync()
 $('region').oninput=settings.oninput=e=>{
   const key=e.target.id
   if(e.target.closest('[data-studio]'))return
   if(key==='garment'){change(key);wear(p,e.target.value);sync();return}
   const val=e.target.type==='range'?+e.target.value:e.target.type==='checkbox'?e.target.checked:e.target.value
   if(!change(key,val)){sync();return}
   p[key]=val
   if(key==='region'){
     if(val==='full'){
       if(!p.cloth)wear(p,'sport')
       if(p.bottom==='none')p.bottom='leggings'
     }
     settings.scrollTop=0
     if(opened==='clothes')panel('clothes')
   }
   if(key==='muscle')p.fat=100-val
   if(key==='fat')p.muscle=100-val
   if(key==='mode'&&val!=='gyro')p.freq=({heels:1.7,walk:1.7,run:2.6,bend:.55,jump:1.25,rest:1.7,squat:.45,lunge:.65,circle:.55,hips:.85,stairs:1.35,dance:1.7})[val]??1
   sync()
 }
 $('defaults').onclick=()=>{apply(initial);sync();notice('Settings reset')}
 $('hidePanel').onclick=()=>{if(compact.matches)panel('');else{aside.hidden=true;$('showPanel').hidden=false}}
 $('showPanel').onclick=()=>{document.querySelector('aside').hidden=false;$('showPanel').hidden=true}
 $('hideChart').onclick=()=>{
   if(compact.matches&&!chart.classList.contains('mini')){panel('');return}
   $('chart').classList.remove('large')
   const mini=$('chart').classList.toggle('mini')
   icon($('hideChart'),mini?'plus':'minus');$('hideChart').title=mini?'Show chart':'Collapse chart'
 }
 $('expand').onclick=()=>{
   $('chart').classList.remove('mini');icon($('hideChart'),'minus');$('chart').classList.toggle('large')
 }
 layout()
 compact.addEventListener('change',layout)
 const modal=$('modal'),article=modal.querySelector('article')
 $('close').onclick=()=>modal.close()
 function open(title){
   modal.querySelector('h2').textContent=title
   if(!modal.open)modal.showModal()
 }
 $('help').onclick=()=>{
   article.innerHTML=`<p><strong>Simulation area</strong> · Use the header to choose Breasts, Breasts &amp; Butt, Butt or Full body. Choose Full body for the character, pose editor and animation timeline. Use Pelvis for manual angles, Butt geometry for shape, and Butt tissue for material controls. Both sides share settings but respond separately. The Brazilian shape is the default. Choose Classic · walk under Presets for a smaller profile.</p>
   <p><strong>View</strong> · Right-drag to orbit and scroll to zoom. Press F to reset the camera. When paused or replaying, dragging with the rotate tool also moves the camera.</p>
   <p><strong>Model</strong> · Rotate the model (1) or move the torso (2). With Move selected, hold Shift to rotate or scroll to adjust depth. Press R to restart.</p>
   <p><strong>Touch</strong> · Drag with one finger to use a tool. Orbit with two fingers or pinch to zoom. Tap the pin before a grab to hold it. Tap × to release.</p>
   <p><strong>Gyroscope</strong> · Choose Gyroscope under Motion, hold your phone steady and tap Enable motion. Tilt or move the phone. Tap Recenter to set a new neutral pose.</p>
   <p><strong>Character</strong> · Pick a build or import a saved character. Choose Portrait in the camera menu while editing Face &amp; hair. Scene &amp; camera adds a room, mirror, shadows and depth of field.</p>
   <p><strong>Full body</strong> · Use Pose studio to drag wrists and ankles. Set keys at different times, then choose Loop. Use Motion → Treadmill for belt speed and incline.</p>
   <p><strong>Compare &amp; video</strong> · Open B for independent settings, or sync motion to A. Record video saves the scene locally. The red player button stores a separate replay in memory.</p>
   <p><strong>Share</strong> · Presets → Copy link shares your current settings. Recordings, sensor data and permissions stay on your device. Shared links open with censorship on.</p>
   <p><strong>Grab (3) and press (4)</strong> · Drag on the front of the chest or the rear of the hips. Scroll to change contact depth. Start a grab with Shift to pin a point. Esc clears all pins.</p>
   <p><strong>Hand (5)</strong> · Hold to squeeze. Pin one hand with Shift on release, then use the second. On touchscreens place two fingers directly on the tissue. Scroll to curl the fingers or hold Shift while scrolling to adjust depth. Reduce hand opacity in Contact to see the surface.</p>
   <p><strong>Pull fabric (6)</strong> · Choose a garment, then hold and drag to lift it. Scroll while holding or adjust Pull distance in Clothing.</p>
   <p><strong>Slide fabric (7)</strong> · Drag along the body. After release, the fabric stays shifted and can slip under gravity or motion. Use Slip rate in Clothing and Friction in Contact. Set Slip rate to zero to keep the fit. For Pull, Slide or Hand, release with Shift to pin the grip. Press Esc to let go.</p>
   <p><strong>Take off (8)</strong> · Drag a gold clasp sideways, a shoulder strap down or outward, or an exposed pastie in any direction. Grab other fabric and drag vertically to remove the whole outfit. Release at 100% to finish, or earlier to cancel. Use Clothing → Refasten &amp; reapply to restore the selected items.</p>
   <p><strong>Clothing</strong> · Adjust tension, folds, support and compression. Loose straps, folds and open panels automatically push against each other. Wear pasties alone or under clothes. Choose their color and size, then save a preset.</p>
   <p><strong>Anatomy</strong> · Censorship is on at startup. It hides nipples and areolas, including during replay. Turn it off to adjust diameters, height and colors. Loading a preset preserves your current censorship setting.</p>
   <p><strong>Shape</strong> · Sag changes the slope and Lower fullness rounds out the underside. Both preserve size and mass. Use Rest and the Side view to compare changes.</p>
   <p><strong>Playback</strong> · Press Space to pause or resume and period to step forward. Record up to 30 seconds in memory. Press Replay again to exit. Geometry changes clear the recording.</p>
   <p><strong>Chart</strong> · Motion paths draws the last second of travel. The chart covers four seconds in the local chest or pelvis frame. In combined mode dashed curves show the butt. Choose either region or both. X is lateral, Y vertical and Z forward and back. The two ranges show peak-to-peak motion on the model’s left and right.</p>
   <p>The stress map shows relative mesh strain. Red areas on clothing indicate stretching. Arrows show estimated forces at 1.6 cm/N with capped lengths. This model is for visual experiments.</p>`
   open('Controls')
 }
 let saved=[]
 const presetKey='jigglelab.presets'
 function refreshPresets(){
   try{
     const current=localStorage.getItem(presetKey)
     const data=JSON.parse(current??localStorage.getItem('forma.presets')??'[]')
     if(Array.isArray(data))saved=data
     if(current===null&&saved.length)localStorage.setItem(presetKey,JSON.stringify(saved))
   }catch{}
 }
 function store(){
   try{localStorage.setItem(presetKey,JSON.stringify(saved));return true}
   catch{notice('Local storage is unavailable');return false}
 }
 window.addEventListener('hashchange',()=>{
   const config=readConfiguration(location.hash)
   if(config===undefined)return
   if(!config){notice('Invalid configuration link');return}
   phoneMode(false)
   apply(config)
   sync()
   modal.close()
   notice('Shared configuration loaded')
 })
 $('presets').onclick=function show(){
   refreshPresets()
   article.innerHTML='<div class="row shareRow"><strong>Current settings</strong><button class="box" id="copyLink">Copy link</button></div><input readonly hidden id="shareUrl" aria-label="Configuration link"><div id="shareStatus" role="status"></div>'
   const copy=$('copyLink'),link=$('shareUrl'),status=$('shareStatus')
   copy.onclick=async()=>{
     const base=['file:','about:'].includes(location.protocol)?document.querySelector('link[rel=canonical]').href:location.href
     link.value=configurationLink(p,base)
     try{
       await navigator.clipboard.writeText(link.value)
       status.textContent='Link copied · Ready to share'
     }catch{
       link.hidden=false
       link.focus()
       link.select()
       status.textContent='Select and copy the link above.'
     }
   }
   function add(name,values,index){
     const row=document.createElement('div'),btn=document.createElement('button')
     row.className='saved';btn.textContent=name
     btn.onclick=()=>{apply({...initial,...values,censor:p.censor});sync();modal.close();notice(name)}
     row.append(btn)
     if(index!==undefined){
       const del=document.createElement('button');icon(del,'trash');del.title='Delete'
       del.onclick=()=>{saved.splice(index,1);store();show()}
       row.append(del)
     }
     article.append(row)
   }
   Object.entries(presets).forEach(([name,values])=>add(name,values))
   saved.forEach(({name,values},i)=>add(name,values,i))
   const form=document.createElement('form')
   form.innerHTML='<input name="presetName" required maxlength="32" placeholder="Preset name" aria-label="Preset name"><button class="box">Save</button>'
   form.onsubmit=e=>{
     e.preventDefault()
     const name=form.querySelector('input').value.trim()
     if(!name)return
     refreshPresets()
     saved.push({name,values:{...p}})
     const ok=store();modal.close();if(ok)notice('Preset saved')
   }
   article.append(form);open('Presets')
 }
 return {sync,panel}
}
let axis=1
document.querySelectorAll('[data-axis]').forEach(button=>button.onclick=()=>{
 axis=+button.dataset.axis
 document.querySelectorAll('[data-axis]').forEach(b=>b.classList.toggle('selected',b===button))
})
export function plot(samples,now){
 const canvas=$('plot'),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2}
 const ctx=canvas.getContext('2d'),m=$('metric').selectedIndex
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h)
 $('units').textContent=['mm','cm/s','m/s²'][m]
 const zone=combined($('region').value)?$('trace').value:$('region').value
 const keys=zone==='both'?['data','hip']:zone==='butt'?['hip']:['data']
 const series=samples.filter(a=>a.t>=now-4&&a.t<=now+.00001&&keys.every(key=>a[key]?.[m]?.length===2))
 let peak=0
 const ranges=keys.map(key=>[1,0].map(side=>{
   if(!series.length)return '—'
   const values=series.map(s=>s[key][m][side][axis])
   const min=Math.min(...values),max=Math.max(...values)
   peak=Math.max(peak,Math.abs(min),Math.abs(max))
   return (max-min).toFixed(1)
 }).join(' / '))
 $('span').textContent=ranges.join(' · ')
 const limit=Math.ceil(Math.max(peak,5)/5)*5
 ctx.font='10px Manrope';ctx.fillStyle='#92a1b4';ctx.textBaseline='middle'
 for(let i=-1;i<=1;i++){
   const y=h/2+i*(h/2-7)
   ctx.fillText(String(-i*limit),0,y)
   ctx.beginPath();ctx.moveTo(26,y);ctx.lineTo(w,y);ctx.strokeStyle=i?'#ffffff16':'#ffffff32';ctx.setLineDash([3,3]);ctx.stroke()
 }
 ctx.setLineDash([])
 for(const key of keys)for(let i=0;i<2;i++){
   ctx.setLineDash(key==='hip'&&keys.length===2?[4,3]:[])
   ctx.beginPath();ctx.lineWidth=1.65;ctx.strokeStyle=i?'#b394ff':'#55e5c7'
   for(const s of series)ctx.lineTo(w-(now-s.t)/4*(w-27),h/2-s[key][m][1-i][axis]/limit*(h/2-7))
   ctx.stroke()
 }
}
