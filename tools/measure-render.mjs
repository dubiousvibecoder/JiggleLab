import {chromium} from 'playwright-core'
import {preview} from './preview.mjs'

// Count geometry submissions independently of the time spent in software WebGL.
// Buffer traffic excludes textures, uniforms, initial geometry and shader setup.
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  args:['--enable-unsafe-swiftshader']
})
const host=await preview()
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.on('pageerror',error=>{throw error})
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    let calls=0,triangles=0,bytes=0
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','bufferSubData']){
      const original=gl[name]
      gl[name]=function(...args){
        if(name==='bufferSubData')bytes+=args[2].byteLength
        else{
          calls++
          const count=args[name.startsWith('drawElements')?1:2]
          if(args[0]===this.TRIANGLES)triangles+=count/3*(name.endsWith('Instanced')?args.at(-1):1)
        }
        return original.apply(this,args)
      }
    }
    window.sample=()=>{
      const result={calls,triangles,bufferSourceBytes:bytes}
      calls=triangles=bytes=0
      return result
    }
  })
  await page.goto(host.url+'#jl=1&region=full&mode=heels&locationSet=photo')
  await page.waitForFunction(()=>document.body.dataset.region==='full')
  for(const model of ['standard','hd','high']){
    if(model==='hd'){
      if(!await page.locator('#hdLoad').count())break
      await page.locator('#hdLoad').evaluate(button=>button.click())
      await page.waitForFunction(()=>document.querySelector('#hdLoad').textContent==='Use standard')
    }
    if(model==='high')await page.locator('#quality').evaluate(el=>{el.value='fine';el.dispatchEvent(new Event('change'))})
    const report=await page.evaluate(async()=>{
      const frames=[]
      for(let i=0;i<20;i++){
        await new Promise(requestAnimationFrame)
        const sample=window.sample()
        if(i>=10)frames.push(sample)
      }
      const canvas=document.querySelector('#view')
      const median=key=>frames.map(f=>f[key]).sort((a,b)=>a-b)[5]
      return {width:canvas.width,height:canvas.height,calls:median('calls'),
        triangles:median('triangles'),bufferSourceBytes:median('bufferSourceBytes')}
    })
    console.log(model,report)
  }
}finally{
  await browser.close()
  host.server.close()
}
