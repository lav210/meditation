// Player behaviour: play modes, speed, persistence, sticky layout, load failure.
// Run after `npm run build`: node e2e/player.mjs
import puppeteer from 'puppeteer-core'
import { APP_URL as URL, SHOTS, CHROME, startServer, stopServer } from './server.mjs'
await startServer()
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
await page.evaluateOnNewDocument(() => {
  const Orig = window.Audio
  window.__audios = []
  window.Audio = function (...a) { const x = new Orig(...a); window.__audios.push(x); return x }
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const A = () => page.evaluate(() => { const a = window.__audios.at(-1); return { src: a.src.split('/').pop(), paused: a.paused, t: a.currentTime, d: a.duration, loop: a.loop, rate: a.playbackRate } })
const ui = () => page.evaluate(() => ({
  title: document.querySelector('.player-title')?.textContent ?? null,
  time: document.querySelector('.player-time')?.textContent ?? null,
  err: document.querySelector('.player-error')?.textContent ?? null,
  hint: document.querySelector('.player-hint')?.textContent ?? null,
  mode: document.querySelector('.player-opt-btn')?.dataset.mode ?? null,
  play: document.querySelector('.player-btn--play')?.getAttribute('aria-label') ?? null,
  speed: document.querySelector('.player-speed-label')?.textContent ?? null,
}))
const seekEnd = () => page.evaluate(() => { const a = window.__audios.at(-1); a.currentTime = a.duration - 1.5 })
const clickTrack = async (n) => { await page.evaluate((n) => document.querySelector(`.track-list li:nth-child(${n}) button`).scrollIntoView({ block: 'center' }), n); await page.click(`.track-list li:nth-child(${n}) button`) }
const waitMeta = () => page.waitForFunction(() => window.__audios.at(-1).duration > 0)
let fails = 0
const check = (name, ok, extra) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(extra)) }

await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload()
check('fresh: no player', (await ui()).title === null)

await clickTrack(3); await waitMeta(); await sleep(800)
let a = await A(), u = await ui()
check('click starts track 3', !a.paused && a.src === 'track-03.mp3' && u.title === 'Стихия воды' && u.play === 'Пауза', { a, u })
check('default mode is stop', u.mode === 'stop', u)
check('mediaSession title', (await page.evaluate(() => navigator.mediaSession.metadata?.title)) === 'Стихия воды')

await seekEnd(); await sleep(3000); a = await A(); u = await ui()
check('stop mode: stops after track', a.paused && a.t === 0 && a.src === 'track-03.mp3' && u.play === 'Воспроизведение' && u.time.startsWith('0:00'), { a, u })

await page.click('.player-opt-btn'); u = await ui()
check('cycle to next + hint', u.mode === 'next' && u.hint === 'Играть подряд', u)
await sleep(2800); check('hint disappears', !(await ui()).hint)
await page.click('.player-btn--play'); await sleep(500); await seekEnd(); await sleep(3500); a = await A(); u = await ui()
check('next mode: advances to track 4', !a.paused && a.src === 'track-04.mp3' && u.title === 'Стихия воздуха', { a, u })

await page.click('.player-opt-btn'); u = await ui(); a = await A()
check('cycle to repeat', u.mode === 'repeat' && a.loop === true && u.hint === 'Повторять текущий', { a, u })
await waitMeta(); await seekEnd(); await sleep(3500); a = await A()
check('repeat mode: loops same track', !a.paused && a.src === 'track-04.mp3' && a.t < 5, a)

await page.click('.player-opt-btn'); u = await ui(); a = await A()
check('cycle back to stop', u.mode === 'stop' && a.loop === false, { a, u })

// external pause (as the OS would do)
await page.evaluate(() => window.__audios.at(-1).pause()); await sleep(200)
check('external pause syncs button', (await ui()).play === 'Воспроизведение')

// last track in next mode stops at end of list
await page.click('.player-opt-btn'); await clickTrack(8); await waitMeta(); await sleep(500); await seekEnd(); await sleep(3000); a = await A(); u = await ui()
check('next mode: end of list stops', a.paused && a.src === 'track-08.mp3' && a.t === 0 && u.mode === 'next', { a, u })

// persistence
await clickTrack(5); await waitMeta(); await sleep(300)
await page.click('.player-speed-btn[aria-label="Медленнее"]'); await page.click('.player-speed-btn[aria-label="Медленнее"]')
check('speed floor: 0.90 and minus disabled', (await ui()).speed === '0.90×' && await page.evaluate(() => document.querySelector('.player-speed-btn[aria-label="Медленнее"]').disabled))
await page.click('.player-speed-btn[aria-label="Быстрее"]'); await page.click('.player-speed-btn[aria-label="Быстрее"]'); await page.click('.player-speed-btn[aria-label="Быстрее"]')
check('three steps up gives 1.05', (await ui()).speed === '1.05×')
await page.click('.player-speed-btn[aria-label="Быстрее"]')
check('speed ceiling: 1.10 and plus disabled', (await ui()).speed === '1.10×' && await page.evaluate(() => document.querySelector('.player-speed-btn[aria-label="Быстрее"]').disabled))
await page.click('.player-speed-label'); check('tap on number resets to 1.00', (await ui()).speed === '1.00×')
await page.click('.player-speed-btn[aria-label="Медленнее"]')
await page.evaluate(() => { window.__audios.at(-1).currentTime = 300 }); await sleep(600)
await page.click('.player-btn--play'); await sleep(300)
console.log('saved:', await page.evaluate(() => localStorage.getItem('meditation:state:v1')))
await page.reload(); await waitMeta(); await sleep(500); a = await A(); u = await ui()
check('reload restores track/pos/mode/speed, paused', a.paused && a.src === 'track-05.mp3' && Math.abs(a.t - 300) < 3 && u.title === 'Стихия дерева' && u.time.startsWith('5:0') && u.mode === 'next' && u.speed.startsWith('0.95') && Math.abs(a.rate - 0.95) < 0.001, { a, u })
await page.click('.player-btn--play'); await sleep(1200); a = await A()
check('resume continues from saved position at saved speed', !a.paused && a.t > 300 && a.t < 310 && Math.abs(a.rate - 0.95) < 0.001, a)
await clickTrack(6); await waitMeta(); await sleep(500); a = await A()
check('speed survives track change', Math.abs(a.rate - 0.95) < 0.001 && a.t < 3, a)

// sticky player + screenshot
const geo = await page.evaluate(() => { const r = document.querySelector('.player').getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight, scrollH: document.documentElement.scrollHeight } })
check('player pinned to viewport bottom', geo.bottom === geo.vh, geo)
await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: SHOTS + '/s1-mobile.png' })
await page.evaluate(() => scrollTo(0, 1e6)); const last = await page.evaluate(() => { const o = document.querySelector('.offline')?.getBoundingClientRect(); const p = document.querySelector('.player').getBoundingClientRect(); return { offlineBottom: o ? Math.round(o.bottom) : null, playerTop: Math.round(p.top) } })
check('list end reachable above player', last.offlineBottom !== null && last.offlineBottom <= last.playerTop, last)
await page.screenshot({ path: SHOTS + '/s1-bottom.png' })
await page.click('.player-opt-btn'); await sleep(150)
await page.screenshot({ path: SHOTS + '/s1-hint.png' })

// load failure
await stopServer()
await clickTrack(2); await sleep(1500); u = await ui()
check('load failure shows message', !!u.err && u.play === 'Воспроизведение', u)
await page.screenshot({ path: SHOTS + '/s1-error.png' })
await startServer(); await page.click('.player-btn--play'); await sleep(1500); u = await ui(); a = await A()
check('retry after failure plays', !a.paused && u.err === null && u.play === 'Пауза', { a, u })

check('no console/page errors (besides aborted request)', errors.filter((e) => !/ERR_FAILED|Failed to load resource/.test(e)).length === 0, errors)
console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
process.exitCode = fails ? 1 : 0
await browser.close(); await stopServer()
