// Benchmark a private bundle with the final WebGL submission disabled.
// No test entry points or timing hooks are included in the shipped HTML.
import {readFileSync as read} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {compileKernels} from './compile-kernels.mjs'

const harness=`
window.sampleFrames=async(region,hd)=>{
  const full=region==='full'
  Object.assign(p,{region,mode:'walk',cloth:full,bottom:full?'leggings':'none'})
  rebuild()
  if(hd)await scene.installHD(Uint8Array.from(atob(window.pack),c=>c.charCodeAt(0)).buffer)
  display.hd=hd
  const samples=[]
  for(let i=0;i<145;i++){
    const t=performance.now()
    frame(last+1000/60)
    if(i>=45)samples.push(performance.now()-t)
  }
  samples.sort((a,b)=>a-b)
  return {mode:hd?'HD':region,medianMs:+samples[50].toFixed(2),p95Ms:+samples[94].toFixed(2)}
}
`
const pack=read('assets/athlete-v1.bin')
const bundle=await build({
  stdin:{contents:read('src/main.js','utf8')+harness,resolveDir:process.cwd()+'/src'},
  bundle:true,minify:true,write:false,
  define:{
    HD_SIZE:String(pack.length),
    HD_VISIBILITY:JSON.stringify(read('assets/visibility.bin').toString('base64')),
    KERNELS:JSON.stringify((await compileKernels()).toString('base64'))
  },
  plugins:[{name:'cpu-only',setup(builder){
    builder.onLoad({filter:/[\\/]lens\.js$/},()=>({contents:'export function lens(){return ()=>{}}'}))
  }}]
})
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  args:['--enable-unsafe-swiftshader']
})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>{throw e})
  const pageText=read('src/index.html','utf8')
    .replace('/*css*/',()=>read('src/style.css','utf8')+read('src/mobile.css','utf8'))
    .replace('/*bundle*/',()=> 'window.requestAnimationFrame=()=>0;'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  await page.setContent(pageText)
  await page.evaluate(bytes=>{window.pack=bytes},pack.toString('base64'))
  console.log('Chromium',browser.version(),'CPU work only, simulated 60 Hz, milliseconds')
  for(const mode of ['breasts','butt','both','full','HD']){
    console.log(await page.evaluate(m=>window.sampleFrames(m==='HD'?'full':m,m==='HD'),mode))
  }
}finally{await browser.close()}
