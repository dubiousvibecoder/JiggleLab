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
  await offline.close()
  console.log('Standalone file runs offline with the expected defaults.')

  const host = await preview()
  server = host.server
  const mobile = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true})
  const {page} = await open(mobile, host.url)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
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
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  server?.close()
}
