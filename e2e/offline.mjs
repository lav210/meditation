// PWA behaviour: service worker, offline download, playback with the server stopped.
// Run after `npm run build`: node e2e/offline.mjs
import puppeteer from 'puppeteer-core'
import { APP_URL as URL, SHOTS, CHROME, startServer, stopServer } from './server.mjs'
await startServer()
const out = SHOTS
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
})
const page = await browser.newPage()
await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const external = []
page.on('request', (r) => { if (!r.url().startsWith(URL) && !r.url().startsWith('data:')) external.push(r.url()) })
await page.evaluateOnNewDocument(() => {
  const Orig = window.Audio
  window.__audios = []
  window.Audio = function (...a) { const x = new Orig(...a); window.__audios.push(x); return x }
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let fails = 0
const check = (name, ok, extra) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(extra)) }
const offlineText = () => page.evaluate(() => document.querySelector('.offline')?.textContent ?? null)

await page.goto(URL)
await page.evaluate(() => navigator.serviceWorker.ready)
await page.reload(); await sleep(500)
check('service worker controls page', await page.evaluate(() => !!navigator.serviceWorker.controller))
check('manifest linked', await page.evaluate(() => !!document.querySelector('link[rel=manifest]')))
check('no external requests', external.length === 0, external)
check('font is local Outfit', await page.evaluate(() => document.fonts.check('16px "Outfit"') && document.fonts.check('500 16px "Outfit"') && document.fonts.check('300 16px "Outfit"') && getComputedStyle(document.body).fontFamily.includes('Outfit') && [...document.fonts].every((f) => !/Variable/.test(f.family))))
let t = await offlineText()
check('offline control offers download', /Скачать для офлайна/.test(t), t)
await page.screenshot({ path: out + '/s3-idle.png' })

await page.click('.offline-btn')
await page.waitForFunction(() => /Доступно без интернета/.test(document.querySelector('.offline')?.textContent ?? ''), { timeout: 120000 })
check('all tracks cached', (await page.evaluate(async () => (await (await caches.open('meditation-audio')).keys()).length)) === 8)

await stopServer()
await page.reload(); await sleep(800)
check('app shell loads offline', (await page.evaluate(() => document.querySelectorAll('.track-card').length)) === 8)
check('offline state remembered', /Доступно без интернета/.test(await offlineText()))
const bg = await page.evaluate(() => new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); i.src = './bg-app.webp' }))
check('background image available offline', bg > 0, bg)
await page.click('.track-list li:nth-child(3) button')
await page.waitForFunction(() => window.__audios.at(-1).duration > 0, { timeout: 10000 })
await page.evaluate(() => { window.__audios.at(-1).currentTime = 900 }); await sleep(2000)
let a = await page.evaluate(() => { const x = window.__audios.at(-1); return { paused: x.paused, t: x.currentTime, d: x.duration, err: x.error?.code ?? null } })
check('offline playback with seek (range from cache)', !a.paused && a.t > 900.5 && a.err === null, a)
await page.screenshot({ path: out + '/s3-offline-playing.png' })
await page.evaluate(() => window.__audios.at(-1).pause())

await startServer()
await page.evaluate(() => [...document.querySelectorAll('.offline-btn')].find((b) => b.textContent.includes('Удалить')).click()); await sleep(500)
check('remove clears cache', (await page.evaluate(() => caches.has('meditation-audio'))) === false && /Скачать/.test(await offlineText()))
// A browser without the Cache API must say so instead of hiding the control.
const bare = await browser.newPage()
await bare.evaluateOnNewDocument(() => { delete window.caches; delete Window.prototype.caches })
await bare.setViewport({ width: 375, height: 667, deviceScaleFactor: 2 })
await bare.goto(URL); await sleep(500)
await bare.evaluate(() => scrollTo(0, 1e6)); await bare.screenshot({ path: out + '/s3-no-cache-api.png' })
t = await bare.evaluate(() => ({ has: 'caches' in window, text: document.querySelector('.offline')?.textContent ?? null }))
check('missing Cache API is reported in the UI', t.has === false && /Офлайн недоступен: браузер закрыл хранилище.*Lockdown Mode/.test(t.text ?? ''), t)
await bare.close()
check('no console/page errors', errors.length === 0, errors)
console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
process.exitCode = fails ? 1 : 0
await browser.close(); await stopServer()
