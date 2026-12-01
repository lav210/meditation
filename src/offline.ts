import { tracks } from './tracks'

/** Must match the runtime cache name in vite.config.ts. */
const AUDIO_CACHE = 'meditation-audio'

/** Rough total of public/audio/*.mp3, shown before downloading. Update when tracks change. */
export const OFFLINE_SIZE_MB = 160

function audioUrls(): string[] {
  return tracks.map((t) => new URL(`${import.meta.env.BASE_URL}${t.file}`, location.href).href)
}

/** Why offline audio cannot work here, as text for the user; null when it can. */
export function offlineProblem(): string | null {
  if (!window.isSecureContext) return 'страница открыта не по HTTPS'
  // On an iPhone this is what Lockdown Mode looks like: it removes the Cache API
  // and service workers from every browser and home screen app.
  if (!('caches' in window)) return 'браузер закрыл хранилище, на айфоне так делает режим блокировки (Lockdown Mode)'
  if (!('serviceWorker' in navigator)) return 'нет service worker'
  return null
}

/** Some browsers leave storage promises pending forever; fail with a readable reason instead. */
function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(what)), ms)),
  ])
}

function openCache(): Promise<Cache> {
  return withTimeout(caches.open(AUDIO_CACHE), 5000, 'хранилище не отвечает')
}

export async function countCached(): Promise<number> {
  const cache = await openCache()
  const hits = await withTimeout(
    Promise.all(audioUrls().map((url) => cache.match(url))),
    5000,
    'хранилище не отвечает',
  )
  return hits.filter(Boolean).length
}

/** Stores every track that is not cached yet; reports the cached count as it grows. */
export async function downloadAll(onProgress: (cached: number) => void): Promise<void> {
  // Ask the browser not to evict the files under storage pressure.
  await navigator.storage?.persist?.().catch(() => false)
  const cache = await openCache()
  let cached = 0
  for (const url of audioUrls()) {
    if (!(await cache.match(url))) await cache.add(url)
    onProgress(++cached)
  }
}

export async function removeAll(): Promise<void> {
  await caches.delete(AUDIO_CACHE)
}
