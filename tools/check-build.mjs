import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {Script} from 'node:vm'

const read = path => readFileSync(path, 'utf8')
const web = read('dist/index.html')
const portable = read('JiggleLab.html')
const worker = read('dist/sw.js')
const manifest = JSON.parse(read('dist/site.webmanifest'))

for (const [file, html] of [['dist/index.html', web], ['JiggleLab.html', portable]]) {
  assert.doesNotMatch(html, /\/\*(css|bundle|pwa)\*\/|<script[^>]+src=|<link[^>]+rel="stylesheet"/i, file)
  assert.match(html, /<canvas[^>]*id="view"/, file)
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/gi))
  assert.ok(scripts.length, 'Missing JS in ' + file)
  for (const [, source] of scripts) new Script(source, {filename: file})
}
assert.match(portable, /href="data:image\/svg\+xml;base64,/)
assert.doesNotMatch(portable, /rel="manifest"|serviceWorker\.register/)
assert.match(web, /rel="manifest" href="site\.webmanifest"/)
assert.match(web, /serviceWorker\.register\('\.\/sw\.js'/)
new Script(worker, {filename: 'dist/sw.js'})
assert.match(worker, /const version=prefix\+'[a-f0-9]{16}'/)
assert.doesNotMatch(worker, /__VERSION__|__ASSETS__/)
const assets = readdirSync('src/icons').sort()
assert.ok(worker.includes(JSON.stringify(['./', ...assets])), 'Offline asset list is out of date')
for (const asset of assets) {
  assert.deepEqual(readFileSync('dist/' + asset), readFileSync('src/icons/' + asset), asset)
}
assert.equal(manifest.start_url, './')
assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'))
for (const icon of manifest.icons) assert.ok(assets.includes(icon.src), 'Missing icon ' + icon.src)
assert.deepEqual(readFileSync('dist/social-preview.jpg'), readFileSync('docs/media/social-preview.jpg'), 'Social preview')
console.log('Portable HTML, web app, manifest, offline assets and worker verified.')
assert.deepEqual(readFileSync('dist/athlete-v1.bin'),readFileSync('assets/athlete-v1.bin'))
assert.ok(!worker.includes('athlete-v1.bin'),'HD must stay opt-in')
