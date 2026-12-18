import {build} from 'esbuild'
import {readFileSync as read,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const options={bundle:true,minify:true,write:false,legalComments:'none',format:'iife',target:['safari16','chrome100','firefox110']}
const worker=await build({...options,entryPoints:['src/resize.js']})
const js=await build({...options,entryPoints:['src/main.js'],define:{RESIZE_SOURCE:JSON.stringify(worker.outputFiles[0].text)}})
const fonts=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${read('node_modules/@fontsource-variable/manrope/files/manrope-'+lang+'-wght-normal.woff2').toString('base64')});unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-21FF,U+2212':'U+0400-04FF'}}`).join('')
const licenses=['three','lucide','@fontsource-variable/manrope'].map(pkg=>read('node_modules/'+pkg+'/LICENSE','utf8')).join('\n')
const page=read('src/index.html','utf8').replace('/*css*/',()=>fonts+read('src/style.css','utf8')+read('src/mobile.css','utf8')).replace('/*bundle*/',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+licenses+'\n-->'
writeFileSync('JiggleLab.html',page)
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',page)
copyFileSync('docs/media/social-preview.jpg','dist/social-preview.jpg')
