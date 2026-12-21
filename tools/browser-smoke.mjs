import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from './preview.mjs'

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'}),
  args: ['--enable-unsafe-swiftshader']
})
const errors = []
async function open(context, url) {
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const response = await page.goto(url)
  await running(page)
  return {page, response}
}
async function running(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#view')
    return canvas?.width > 0 && /[1-9]/.test(document.querySelector('#timer')?.textContent)
  })
  const time = await page.locator('#timer').innerText()
  await page.waitForFunction(last => document.querySelector('#timer').textContent !== last, time)
}

let server
try {
  const offline = await browser.newContext({offline: true})
  const portable = await open(offline, new URL('../JiggleLab.html', import.meta.url).href)
  assert.equal(await portable.page.locator('#region').inputValue(), 'breasts')
  assert.equal(await portable.page.locator('#censor').isChecked(), true)
  await portable.page.waitForFunction(()=>document.querySelector('#renderStats').textContent.includes('WASM'))
  assert.match(await portable.page.locator('#timeStats').textContent(),/CPU .* ms .* GPU/)
  assert.equal(await portable.page.locator('#quality').inputValue(),'auto')
  assert.ok(await portable.page.locator('#hdLoad').isHidden())
  await offline.close()
  console.log('Standalone file runs offline with the expected defaults.')

  const host = await preview()
  server = host.server
  const mobile = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true})
  let downloads = 0
  mobile.on('request', req => { if (req.url().includes('athlete-v1.bin')) downloads++ })
  const {page} = await open(mobile, host.url)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.locator('#dock [data-panel="settings"]').tap()
  await page.locator('#quality').selectOption('eco')
  await running(page)
  await page.locator('#quality').selectOption('auto')
  await page.locator('#region').selectOption('both')
  await page.locator('#dock [data-panel="chart"]').tap()
  await page.waitForFunction(() => document.querySelector('#span').textContent.includes('·'))
  assert.ok(await page.locator('#trace').isVisible())
  assert.ok(await page.evaluate(() => document.querySelector('header').scrollWidth <= innerWidth))
  console.log('Mobile combined view and chart rendered.')

  await mobile.setOffline(true)
  const cached = await open(mobile, host.url + '?offline#jl=1&region=butt&mode=squat&bottom=leggings')
  assert.ok(cached.response.fromServiceWorker(), 'Navigation did not use the offline worker')
  for (const [id, value] of Object.entries({region: 'butt', mode: 'squat', bottom: 'leggings'})) {
    assert.equal(await cached.page.locator('#' + id).inputValue(), value)
  }
  console.log('Offline PWA opened a shared squat configuration.')
  await page.close()
  const studio = cached.page
  await studio.locator('#region').selectOption('full')
  await studio.locator('#dock [data-panel="settings"]').tap()
  await studio.locator('#poseStudio summary').tap()
  await studio.locator('#poseEdit').tap()
  await studio.evaluate(() => {
    const click = id => document.getElementById(id).click()
    const set = (selector, value) => {
      const field = document.querySelector(selector)
      field.value = value
      field.dispatchEvent(new Event('input', {bubbles: true}))
    }
    click('addKey')
    set('#cursor', 2)
    set('input[name="drop"]', 20)
    click('poseSave')
    click('addKey')
    set('#cursor', 1)
  })
  assert.equal(await studio.locator('input[name="drop"]').inputValue(), '10')
  assert.equal(await studio.locator('#keys button').count(), 2)
  assert.equal(await studio.locator('#library option').count(), 1)
  await studio.locator('#poseEdit').tap()
  assert.equal(await studio.locator('#mode').inputValue(), 'squat')
  console.log('Offline full-body pose editing, key interpolation and motion restoration verified.')
  await studio.evaluate(() => {
    const options = {locationSet: 'home', hairstyle: 'bun', mirror: 'left', shadows: 'soft', occlusion: 30, aperture: 20}
    for (const [id, value] of Object.entries(options)) {
      const control = document.getElementById(id)
      control.value = value
      control.dispatchEvent(new Event('input', {bubbles: true}))
    }
  })
  await studio.locator('#camera').selectOption('portrait')
  await running(studio)
  assert.equal(await studio.locator('#locationSet').inputValue(), 'home')
  assert.equal(await studio.locator('#censor').isChecked(), true)
  console.log('Offline portrait, mirror, shadows and lens effects rendered.')
  assert.equal(downloads, 0)
  await cached.page.close()
  await mobile.setOffline(false)
  const hdURL = host.url + '#jl=1&region=full&mode=heels'
  for (const offline of [false, true]) {
    await mobile.setOffline(offline)
    const {page: athlete} = await open(mobile, hdURL)
    await athlete.locator('#dock [data-panel="settings"]').tap()
    assert.equal(downloads, Number(offline))
    if (!offline) await athlete.locator('#hdLoad').tap()
    await athlete.waitForFunction(() => document.querySelector('#hdStatus').textContent.includes('saved offline'))
    await running(athlete)
    assert.equal(downloads, 1)
    assert.equal(await athlete.locator('#locationSet').inputValue(), 'neutral')
    await athlete.locator('#quality').selectOption(offline ? 'fine' : 'eco')
    await running(athlete)
    await athlete.locator('#wire').evaluate(button => button.click())
    await running(athlete)
    await athlete.locator('#surface').evaluate(button => button.click())
    await running(athlete)
    if (offline) {
      await athlete.locator('#hdLoad').tap()
      assert.equal(await athlete.locator('#hdLoad').textContent(), 'Use HD')
    }
    await athlete.close()
  }
  const {page: standard} = await open(mobile, hdURL)
  assert.match(await standard.locator('#hdLoad').textContent(), /^Load HD/)
  assert.equal(downloads, 1)
  await standard.close()
  console.log('HD restored offline without another request, then respected the standard choice.')
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  server?.close()
}
