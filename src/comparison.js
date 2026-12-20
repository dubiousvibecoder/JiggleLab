import {$,icon} from './ui.js'

// Capture the original controls before UI initialization. Reuse the same
// bundled simulator offline, with a separate DOM, GL context and solver.
export const peer=document.body.classList.contains('peer')
const script=document.currentScript
const template=peer?null:document.body.cloneNode(true)
template?.querySelectorAll('script,#offlineNotice').forEach(el=>el.remove())

export function comparison(panels,getConfig,follow,draw){
  if(peer){
    // Render both views in the same animation callback. The video encoder
    // can then read both GL buffers before the browser clears either one.
    window.modelB={view:$('view'),render(packet){follow(packet);draw(performance.now())}}
    $('settingsB').hidden=false
    $('settingsB').onclick=()=>panels.panel(document.querySelector('aside').hidden?'settings':'')
    return {render(){},syncing:()=>false}
  }
  let frame
  const section=document.createElement('details')
  section.dataset.studio=''
  section.id='output'
  section.innerHTML=`<summary><i></i>Compare & video<i></i></summary>
    <div class="line"><button class="box" id="compare">Compare A / B</button><label id="syncRow" hidden><input type="checkbox" id="linkMotion"> Sync motion</label></div>
    <p id="compareHint" hidden>B has separate settings. Sync follows A’s motion and clock. Uncheck to resume B.</p>
    <div class="line"><button class="box" id="video">Record video</button><select id="format" aria-label="Video format"></select></div>
    <p id="videoStatus" role="status">Records the visible models without controls or audio. Up to 60 s.</p>
    <a id="download" hidden>Save video</a>`
  $('settings').prepend(section)
  icon(section.querySelector('i'),'expand');icon(section.querySelector('i:last-child'),'down')
  const model=()=>frame?.contentWindow?.modelB
  function toggle(){
    if(frame){
      frame.remove()
      frame=null
    }else{
      frame=document.createElement('iframe')
      frame.id='compareView'
      frame.initialB=getConfig()
      frame.title='Model B'
      // All markup comes from the static page. Configuration is passed
      // separately and never interpolated into the document.
      frame.srcdoc='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
        document.querySelector('link[rel=canonical]').outerHTML+document.querySelector('style').outerHTML+'</head><body class="peer">'+
        template.innerHTML+script.outerHTML+'</body></html>'
      $('stage').append(frame)
    }
    $('stage').classList.toggle('comparing',!!frame)
    $('compare').textContent=frame?'Close B':'Compare A / B'
    $('closeB').hidden=$('syncRow').hidden=$('compareHint').hidden=!frame
    $('linkMotion').checked=false
  }
  $('compare').onclick=$('closeB').onclick=toggle
  const syncing=()=>!!(frame&&$('linkMotion').checked&&model())
  return {
    syncing,
    render(snapshot){model()?.render(syncing()?snapshot():null)},
    capture(){return model()?.view}
  }
}
