// Starts and stops `vite preview` so the suites can test real offline behaviour.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const PROJECT = fileURLToPath(new URL('..', import.meta.url))
/** Screenshots land here (gitignored). */
export const SHOTS = fileURLToPath(new URL('./screenshots', import.meta.url))
mkdirSync(SHOTS, { recursive: true })
export const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export const APP_URL = 'http://localhost:4174/'
let child = null
export async function startServer() {
  child = spawn(PROJECT + '/node_modules/.bin/vite', ['preview', '--port', '4174', '--strictPort'], { cwd: PROJECT, stdio: 'ignore' })
  for (let i = 0; i < 50; i++) {
    try { await fetch(APP_URL); return } catch { await new Promise((r) => setTimeout(r, 200)) }
  }
  throw new Error('server did not start')
}
export async function stopServer() {
  if (!child) return
  const done = new Promise((r) => child.once('exit', r))
  child.kill('SIGTERM'); await done; child = null
}
