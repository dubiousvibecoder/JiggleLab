;(()=>{
  const button=document.getElementById('install')
  const modal=document.getElementById('modal')
  const article=modal.querySelector('article')
  const standalone=matchMedia('(display-mode: standalone)')
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  let deferred,installed=false,ready=false
  let status='Preparing offline access…'
  function visibility(){
    button.hidden=installed||standalone.matches||navigator.standalone===true
  }
  visibility()
  standalone.addEventListener('change',visibility)
  function updateStatus(){
    const label=document.getElementById('installStatus')
    if(label){
      label.textContent=status
      label.classList.toggle('ready',ready)
    }
    button.title=ready?'Install JiggleLab · Ready offline':'Install JiggleLab'
  }
  function instructions(){
    modal.querySelector('h2').textContent='Install JiggleLab'
    const steps=ios
      ? 'Open this page in <strong>Safari</strong>. Tap <strong>Share</strong>, choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>. Keep <strong>Open as Web App</strong> enabled if shown.'
      : /Android/.test(navigator.userAgent)
      ? 'Open this page in <strong>Chrome</strong>. Tap the <strong>⋮</strong> menu, choose <strong>Add to Home screen</strong> or <strong>Install app</strong>, then confirm.'
      : 'In Chrome or Edge, use the <strong>Install</strong> icon in the address bar or the browser menu. If it is missing, check whether JiggleLab is already installed.'
    article.innerHTML='<p id="installStatus" role="status"></p><p>'+steps+'</p><p>After installing, launch JiggleLab once with an internet connection to save it on this device.</p>'
    if(deferred){
      const confirm=document.createElement('button')
      confirm.className='box selected'
      confirm.textContent='Install app'
      confirm.onclick=install
      article.append(confirm)
    }
    updateStatus()
    if(!modal.open)modal.showModal()
  }
  async function install(){
    if(!deferred)return instructions()
    const prompt=deferred
    deferred=null
    if(modal.open)modal.close()
    try{
      await prompt.prompt()
    }catch{
      instructions()
    }
  }
  button.onclick=install
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault()
    deferred=event
    if(modal.open&&document.getElementById('installStatus'))instructions()
  })
  window.addEventListener('appinstalled',()=>{
    installed=true
    deferred=null
    visibility()
    if(document.getElementById('installStatus'))modal.close()
  })

  async function prepare(){
    const firstVisit=!navigator.serviceWorker?.controller
    try{
      if(!isSecureContext||!('serviceWorker' in navigator))throw new Error('Service workers unavailable')
      const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
      const worker=registration.installing
      if(worker&&!registration.active){
        await new Promise((resolve,reject)=>{
          function check(){
            if(worker.state==='redundant')reject(new Error('Offline installation failed'))
            if(worker.state==='activated')resolve()
          }
          worker.addEventListener('statechange',check)
          check()
        })
      }
      await navigator.serviceWorker.ready
      ready=true
      status='Ready offline'
    }catch(error){
      console.warn('JiggleLab offline setup',error)
      status='Offline access unavailable. Reopen this site online in a regular HTTPS browser tab.'
    }
    updateStatus()
    if(ready&&!firstVisit&&navigator.onLine)return
    const label=document.createElement('div')
    label.id='offlineNotice'
    label.role='status'
    label.textContent=ready&&!navigator.onLine?'Running offline':status
    document.body.append(label)
    setTimeout(()=>label.remove(),ready?3000:6500)
  }
  prepare()
})()
