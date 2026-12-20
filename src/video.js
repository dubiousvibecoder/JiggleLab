import {$,notice} from './ui.js'

export function video(compare){
  const view=$('view'),start=$('video'),stop=$('stopVideo'),format=$('format')
  const status=$('videoStatus'),save=$('download')
  let session,url
  const choices=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4;codecs=avc1.42E01E','video/mp4']
  for(const type of ['webm','mp4']){
    const mime=choices.find(c=>c.startsWith('video/'+type)&&window.MediaRecorder?.isTypeSupported?.(c))
    if(mime&&view.captureStream)format.add(new Option(type==='webm'?'WebM':'MP4',mime))
  }
  if(!format.length){
    start.disabled=format.hidden=true
    status.textContent='Video capture is unavailable in this browser.'
  }
  function finish(error){
    if(!session)return
    const {timer,stream,parts,mime}=session
    clearTimeout(timer)
    stream?.getTracks().forEach(track=>track.stop())
    session=null
    stop.hidden=true
    start.disabled=format.disabled=$('compare').disabled=$('closeB').disabled=false
    start.textContent='Record video'
    if(error||!parts.length){
      status.textContent='Recording failed. Try a different format or browser.'
      notice(status.textContent)
      return
    }
    if(url)URL.revokeObjectURL(url)
    const blob=new Blob(parts,{type:mime})
    save.href=url=URL.createObjectURL(blob)
    save.download='JiggleLab-'+Date.now()+'.'+(mime.includes('mp4')?'mp4':'webm')
    save.hidden=false
    status.textContent='Video ready · '+(blob.size/1048576).toFixed(2)+' MB'
    notice(status.textContent)
    save.click()
  }
  stop.onclick=()=>{
    if(session?.recorder.state==='recording'){
      session.recorder.stop()
      stop.disabled=true
    }
  }
  start.onclick=()=>{
    if(session)return
    const output=document.createElement('canvas')
    const second=compare.capture()
    if($('compareView')&&!second){notice('Loading model B');return}
    const scale=Math.min(1,1920/(view.width*(second?2:1)),1080/view.height)
    output.width=2*Math.ceil(view.width*scale*(second?2:1)/2)
    output.height=2*Math.ceil(view.height*scale/2)
    const mime=format.value,parts=[]
    session={output,second,mime,parts}
    try{
      const stream=session.stream=output.captureStream(30)
      const recorder=session.recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6500000})
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      recorder.onerror=()=>{session.failed=true}
      recorder.onstop=()=>finish(session.failed)
      recorder.start()
      stop.hidden=stop.disabled=false
      start.disabled=format.disabled=$('compare').disabled=$('closeB').disabled=true
      start.textContent='Recording…'
      session.timer=setTimeout(()=>stop.click(),60000)
      status.textContent='Use Stop video in the viewport to save.'
    }catch{finish(true)}
  }
  return ()=>{
    if(!session)return
    const {output,second}=session,w=output.width/(second?2:1),h=output.height
    const ctx=output.getContext('2d')
    ctx.fillStyle='#131d28';ctx.fillRect(0,0,output.width,h)
    for(const [i,canvas] of [view,second].entries()){
      if(!canvas?.width)continue
      const scale=Math.min(w/canvas.width,h/canvas.height)
      const width=canvas.width*scale,height=canvas.height*scale
      ctx.drawImage(canvas,i*w+(w-width)/2,(h-height)/2,width,height)
    }
  }
}
