import { tracks } from './tracks'

/** Must match the runtime cache name in vite.config.ts. */
const AUDIO_CACHE = 'meditation-audio'

/** Rough total of public/audio/*.mp3, shown before downloading. Update when tracks change. */
export const OFFLINE_SIZE_MB = 160

function audioUrls(): string[] {
  return tracks.map((t) => new URL(`${import.meta.env.BASE_URL}${t.file}`, location.href).href)
}

/** Offline audio needs both the Cache API and a service worker to serve from it. */
export function offlineSupported(): boolean {
  return 'caches' in window && 'serviceWorker' in navigator
}

export async function countCached(): Promise<number> {
  const cache = await caches.open(AUDIO_CACHE)
  const hits = await Promise.all(audioUrls().map((url) => cache.match(url)))
  return hits.filter(Boolean).length
}

/** Stores every track that is not cached yet; reports the cached count as it grows. */
export async function downloadAll(onProgress: (cached: number) => void): Promise<void> {
  // Ask the browser not to evict the files under storage pressure.
  await navigator.storage?.persist?.().catch(() => false)
  const cache = await caches.open(AUDIO_CACHE)
  let cached = 0
  for (const url of audioUrls()) {
    if (!(await cache.match(url))) await cache.add(url)
    onProgress(++cached)
  }
}

export async function removeAll(): Promise<void> {
  await caches.delete(AUDIO_CACHE)
}
