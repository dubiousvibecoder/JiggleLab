import {compileKernels} from './tools/compile-kernels.mjs'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {readdirSync} from 'node:fs'
import {readFileSync as read,writeFileSync,mkdirSync,copyFileSync,cpSync} from 'node:fs'
const options={bundle:true,minify:true,write:false,legalComments:'none',format:'iife',target:['safari16','chrome100','firefox110']}
const worker=await build({...options,entryPoints:['src/resize.js']})
const athlete=read('assets/athlete-v1.bin')
const digest=createHash('sha256').update(athlete).digest('hex')
const kernels=await compileKernels()
const js=await build({...options,entryPoints:['src/main.js'],define:{KERNELS:JSON.stringify(kernels.toString('base64')),HD_VISIBILITY:JSON.stringify(read('assets/visibility.bin').toString('base64')),HD_HASH:JSON.stringify(digest),HD_SIZE:String(athlete.length),RESIZE_SOURCE:JSON.stringify(worker.outputFiles[0].text)}})
const fonts=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${read('node_modules/@fontsource-variable/manrope/files/manrope-'+lang+'-wght-normal.woff2').toString('base64')});unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-21FF,U+2212':'U+0400-04FF'}}`).join('')
const licenses=['three','lucide','@fontsource-variable/manrope'].map(pkg=>read('node_modules/'+pkg+'/LICENSE','utf8')).join('\n')
// Hash the same text on Windows and Linux, even with mixed editor line endings.
const lf=text=>text.replace(/\r\n/g,'\n')
const page=lf(read('src/index.html','utf8').replace('/*css*/',()=>fonts+read('src/style.css','utf8')+read('src/mobile.css','utf8')).replace('/*bundle*/',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+licenses+'\n-->')
// Keep the downloadable file self-contained.
const favicon=read('src/icons/favicon.svg').toString('base64')
writeFileSync('JiggleLab.html',page.replace('<script>/*pwa*/</script>','').replace(/<!-- site-icons -->[\s\S]*?<!-- \/site-icons -->/,
  `<link rel="icon" href="data:image/svg+xml;base64,${favicon}">`))
mkdirSync('dist',{recursive:true})
cpSync('src/icons','dist',{recursive:true})
const web=page.replace('/*pwa*/',()=>lf(read('src/pwa.js','utf8')))
writeFileSync('dist/index.html',web)
// A new build changes the worker URL's contents, even when only inline JS changes.
const assets=readdirSync('src/icons').sort()
const workerSource=lf(read('src/sw.js','utf8'))
const hash=createHash('sha256').update(web).update(workerSource)
for(const name of assets)hash.update(name).update(read('src/icons/'+name))
writeFileSync('dist/sw.js',workerSource.replace('__VERSION__',hash.digest('hex').slice(0,16))
  .replace('__ASSETS__',JSON.stringify(['./',...assets])))
copyFileSync('docs/media/social-preview.jpg','dist/social-preview.jpg')
writeFileSync('dist/athlete-v1.bin',athlete)
