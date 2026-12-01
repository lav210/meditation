import { useCallback, useEffect, useRef, useState } from 'react'
import { tracks, trackGradients, type Track } from './tracks'
import { OFFLINE_SIZE_MB, countCached, downloadAll, offlineProblem, removeAll } from './offline'
import './App.css'

const SPEED_MIN = 0.9
const SPEED_MAX = 1.1
const SPEED_STEP = 0.01
const SEEK_STEP_SEC = 15
const STORAGE_KEY = 'meditation:state:v1'
const SAVE_INTERVAL_MS = 5000
const HINT_MS = 2500
/** A saved position this close to the end is treated as "finished": start over. */
const RESUME_TAIL_SEC = 5

type PlayMode = 'stop' | 'next' | 'repeat'

const MODE_ORDER: PlayMode[] = ['stop', 'next', 'repeat']
const MODE_LABEL: Record<PlayMode, string> = {
  stop: 'Остановиться после трека',
  next: 'Играть подряд',
  repeat: 'Повторять текущий',
}

interface SavedState {
  trackId: string | null
  position: number
  mode: PlayMode
  rate: number
}

function loadState(): SavedState {
  const fallback: SavedState = { trackId: null, position: 0, mode: 'stop', rate: 1 }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const s = JSON.parse(raw) as Partial<SavedState>
    const trackId = tracks.some((t) => t.id === s.trackId) ? (s.trackId as string) : null
    const position = Number(s.position)
    const rate = Number(s.rate)
    return {
      trackId,
      position: trackId && Number.isFinite(position) && position > 0 ? position : 0,
      mode: MODE_ORDER.includes(s.mode as PlayMode) ? (s.mode as PlayMode) : 'stop',
      rate: Number.isFinite(rate) ? normalizeRate(rate) : 1,
    }
  } catch {
    return fallback
  }
}

/** Clamps to the allowed range and snaps to the step grid (also cures float drift). */
function normalizeRate(rate: number): number {
  const snapped = Math.round(rate / SPEED_STEP) * SPEED_STEP
  return Math.round(Math.min(SPEED_MAX, Math.max(SPEED_MIN, snapped)) * 100) / 100
}

function trackUrl(track: Track): string {
  return `${import.meta.env.BASE_URL}${track.file}`
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function ModeIcon({ mode }: { mode: PlayMode }) {
  const common = {
    className: 'player-opt-icon',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  if (mode === 'stop') {
    return (
      <svg {...common}>
        <path d="M3 12h12" />
        <path d="M11 7l5 5-5 5" />
        <path d="M20 5v14" />
      </svg>
    )
  }
  if (mode === 'next') {
    return (
      <svg {...common}>
        <path d="M3 6h11" />
        <path d="M3 12h11" />
        <path d="M3 18h7" />
        <path d="M15.5 13.5l5 3.25-5 3.25z" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M17 1l4 4-4 4" />
      <path d="M3 11V9a4 4 0 014-4h14" />
      <path d="M7 23l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 01-4 4H3" />
      <path d="M11 10.5l1.5-1v5" strokeWidth={1.6} />
    </svg>
  )
}

type OfflineState =
  | { kind: 'checking' }
  | { kind: 'idle' }
  | { kind: 'loading'; done: number }
  | { kind: 'ready' }
  | { kind: 'error'; reason: string }

/** Lets the user keep all audio on the device; without it only the app shell works offline. */
function OfflineControl() {
  const [problem] = useState(offlineProblem)
  const [state, setState] = useState<OfflineState>({ kind: 'checking' })

  useEffect(() => {
    if (problem) return
    countCached()
      .then((n) => setState({ kind: n === tracks.length ? 'ready' : 'idle' }))
      // An unanswered check must not hide the button: let the user try anyway.
      .catch(() => setState({ kind: 'idle' }))
  }, [problem])

  const download = useCallback(() => {
    setState({ kind: 'loading', done: 0 })
    downloadAll((done) => setState({ kind: 'loading', done }))
      .then(() => setState({ kind: 'ready' }))
      // Tracks stored before the failure stay cached, so a retry continues from there.
      .catch((e: unknown) =>
        setState({ kind: 'error', reason: e instanceof Error ? e.message : String(e) }),
      )
  }, [])

  const remove = useCallback(() => {
    removeAll().finally(() => setState({ kind: 'idle' }))
  }, [])

  // The reason is shown instead of silently hiding the control, so a screenshot
  // from a phone is enough to tell what is missing.
  if (problem) {
    return (
      <div className="offline">
        <span className="offline-text">Офлайн недоступен: {problem}</span>
      </div>
    )
  }
  if (state.kind === 'checking') return null

  return (
    <div className="offline" aria-live="polite">
      {state.kind === 'idle' && (
        <button type="button" className="offline-btn" onClick={download}>
          Скачать для офлайна · около {OFFLINE_SIZE_MB} МБ
        </button>
      )}
      {state.kind === 'loading' && (
        <span className="offline-text">
          Скачивается: {state.done} из {tracks.length}
        </span>
      )}
      {state.kind === 'ready' && (
        <>
          <span className="offline-text">Доступно без интернета</span>
          <button type="button" className="offline-btn" onClick={remove}>
            Удалить
          </button>
        </>
      )}
      {state.kind === 'error' && (
        <button type="button" className="offline-btn" onClick={download}>
          Не удалось скачать ({state.reason}). Повторить
        </button>
      )}
    </div>
  )
}

export default function App() {
  const [initial] = useState(loadState)
  const [currentTrack, setCurrentTrack] = useState<Track | null>(
    () => tracks.find((t) => t.id === initial.trackId) ?? null,
  )
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(initial.position)
  const [duration, setDuration] = useState(0)
  const [mode, setMode] = useState<PlayMode>(initial.mode)
  const [playbackRate, setPlaybackRate] = useState(initial.rate)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  /** Latest values for audio event handlers, which are attached once. */
  const stateRef = useRef({ track: currentTrack, mode, rate: playbackRate })
  stateRef.current = { track: currentTrack, mode, rate: playbackRate }
  /** Position to restore once metadata of the restored track is loaded. */
  const pendingSeekRef = useRef(initial.position)
  const saveRef = useRef<() => void>(() => {})
  const startTrackRef = useRef<(track: Track) => void>(() => {})

  const currentIndex = currentTrack ? tracks.findIndex((t) => t.id === currentTrack.id) : -1
  const prevTrack = currentIndex > 0 ? tracks[currentIndex - 1] : null
  const nextTrack =
    currentIndex >= 0 && currentIndex < tracks.length - 1 ? tracks[currentIndex + 1] : null

  const playAudio = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.error) audio.load()
    // Failures surface through the 'error' event; a rejected play() (interrupted
    // by a new load, blocked autoplay) just leaves the player paused.
    audio.play().catch(() => {})
  }, [])

  const startTrack = useCallback(
    (track: Track) => {
      const audio = audioRef.current
      if (!audio) return
      pendingSeekRef.current = 0
      stateRef.current = { ...stateRef.current, track }
      audio.src = trackUrl(track)
      setCurrentTrack(track)
      setCurrentTime(0)
      setDuration(0)
      setError(null)
      playAudio()
    },
    [playAudio],
  )
  startTrackRef.current = startTrack

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'metadata'
    // Tells iOS this is continuous media. Without it a home screen app resumed
    // from the lock screen can report playback while staying silent.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) {
      try {
        session.type = 'playback'
      } catch {
        // Not settable in this browser.
      }
    }
    audioRef.current = audio
    const init = stateRef.current
    audio.loop = init.mode === 'repeat'
    audio.defaultPlaybackRate = init.rate
    audio.playbackRate = init.rate
    if (init.track) audio.src = trackUrl(init.track)

    let lastSave = 0
    const save = () => {
      lastSave = Date.now()
      const { track, mode, rate } = stateRef.current
      const position = pendingSeekRef.current > 0 ? pendingSeekRef.current : audio.currentTime
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ trackId: track?.id ?? null, position, mode, rate }),
        )
      } catch {
        // Storage unavailable (private mode, quota): playback still works.
      }
    }
    saveRef.current = save

    const ms = 'mediaSession' in navigator ? navigator.mediaSession : null
    const syncPosition = () => {
      if (!ms || !Number.isFinite(audio.duration) || audio.duration <= 0) return
      try {
        ms.setPositionState({
          duration: audio.duration,
          playbackRate: audio.playbackRate,
          position: Math.min(audio.currentTime, audio.duration),
        })
      } catch {
        // Not supported in this browser.
      }
    }
    const neighbour = (offset: number): Track | null => {
      const { track } = stateRef.current
      const idx = track ? tracks.findIndex((t) => t.id === track.id) : -1
      return idx >= 0 ? tracks[idx + offset] ?? null : null
    }
    const seekBy = (delta: number) => {
      const max = Number.isFinite(audio.duration) ? audio.duration : Infinity
      audio.currentTime = Math.max(0, Math.min(max, audio.currentTime + delta))
    }
    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => void audio.play().catch(() => {})],
      ['pause', () => audio.pause()],
      ['previoustrack', () => { const t = neighbour(-1); if (t) startTrackRef.current(t) }],
      ['nexttrack', () => { const t = neighbour(1); if (t) startTrackRef.current(t) }],
      ['seekbackward', (d) => seekBy(-(d.seekOffset ?? SEEK_STEP_SEC))],
      ['seekforward', (d) => seekBy(d.seekOffset ?? SEEK_STEP_SEC)],
      ['seekto', (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime }],
    ]
    for (const [action, handler] of actions) {
      try {
        ms?.setActionHandler(action, handler)
      } catch {
        // Action not supported in this browser.
      }
    }

    const onTime = () => {
      // Until the restored position is applied, currentTime is a meaningless 0.
      if (pendingSeekRef.current > 0) return
      setCurrentTime(audio.currentTime)
      if (Date.now() - lastSave > SAVE_INTERVAL_MS) save()
    }
    const onMeta = () => {
      setDuration(audio.duration)
      const pending = pendingSeekRef.current
      pendingSeekRef.current = 0
      if (pending > 0) {
        const target = pending < audio.duration - RESUME_TAIL_SEC ? pending : 0
        audio.currentTime = target
        setCurrentTime(target)
      }
      syncPosition()
    }
    const onPlay = () => {
      setIsPlaying(true)
      setError(null)
      // iOS drops the lock-screen player unless the state is stated explicitly.
      if (ms) ms.playbackState = 'playing'
      syncPosition()
    }
    const onPause = () => {
      setIsPlaying(false)
      if (ms) ms.playbackState = 'paused'
      save()
      syncPosition()
    }
    const onEnded = () => {
      // 'repeat' never gets here: audio.loop restarts the track natively.
      if (stateRef.current.mode === 'next') {
        const next = neighbour(1)
        if (next) {
          startTrackRef.current(next)
          return
        }
      }
      audio.currentTime = 0
      setCurrentTime(0)
      save()
    }
    const onError = () => {
      if (!audio.getAttribute('src')) return
      setIsPlaying(false)
      setError('Запись не загрузилась, нажмите ▶')
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        save()
        return
      }
      // Back on screen: the system may have paused or suspended audio meanwhile.
      setIsPlaying(!audio.paused && !audio.error)
      if (pendingSeekRef.current === 0) setCurrentTime(audio.currentTime)
    }

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    audio.addEventListener('seeked', syncPosition)
    audio.addEventListener('ratechange', syncPosition)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)

    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.removeEventListener('seeked', syncPosition)
      audio.removeEventListener('ratechange', syncPosition)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      for (const [action] of actions) {
        try {
          ms?.setActionHandler(action, null)
        } catch {
          // Action not supported in this browser.
        }
      }
      audioRef.current = null
      saveRef.current = () => {}
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.loop = mode === 'repeat'
    // defaultPlaybackRate survives a src change, playbackRate does not.
    audio.defaultPlaybackRate = playbackRate
    audio.playbackRate = playbackRate
    saveRef.current()
  }, [mode, playbackRate])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = currentTrack
      ? new MediaMetadata({
          title: currentTrack.title,
          artist: 'Медитации',
          artwork: [
            {
              src: `${import.meta.env.BASE_URL}icons/icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
            },
          ],
        })
      : null
  }, [currentTrack])

  useEffect(() => {
    if (!hint) return
    const timer = setTimeout(() => setHint(null), HINT_MS)
    return () => clearTimeout(timer)
  }, [hint])

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    // After a failed load the element can still report paused === false.
    if (audio.paused || audio.error) playAudio()
    else audio.pause()
  }, [playAudio])

  const selectTrack = useCallback(
    (track: Track) => {
      if (currentTrack?.id === track.id) togglePlayPause()
      else startTrack(track)
    },
    [currentTrack?.id, togglePlayPause, startTrack],
  )

  const seek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current
    if (!audio) return
    const t = Number(e.target.value)
    audio.currentTime = t
    setCurrentTime(t)
  }, [])

  const cycleMode = useCallback(() => {
    const next = MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length]
    setMode(next)
    setHint(MODE_LABEL[next])
  }, [mode])

  const baseUrl = import.meta.env.BASE_URL

  return (
    <div className="app">
      <div
        className="app-bg"
        style={{ backgroundImage: `url(${baseUrl}bg-app.webp)` }}
        aria-hidden
      />
      <header className="header">
        <p className="subtitle">Выберите практику</p>
      </header>

      <main className="main">
        <ul className="track-list" role="list">
          {tracks.map((track, index) => {
            const bgStyle = track.cover
              ? track.coverSlice !== undefined
                ? {
                    backgroundImage: `url(${baseUrl}${track.cover})`,
                    backgroundSize: '100% 690%',
                    backgroundPosition: `center ${(track.coverSlice! / 5) * 100 + (track.coverSliceAdjust ?? 0)}%`,
                  }
                : {
                    backgroundImage: `url(${baseUrl}${track.cover})`,
                    ...(track.id === '1' && { backgroundPosition: '69% center' }),
                    ...(track.id === '2' && { backgroundPosition: 'right center' }),
                  }
              : { background: trackGradients[index % trackGradients.length] }
            return (
              <li key={track.id}>
                <button
                  type="button"
                  className={`track-card ${currentTrack?.id === track.id ? 'track-card--active' : ''}`}
                  onClick={() => selectTrack(track)}
                >
                  <span className="track-card-bg" style={bgStyle} aria-hidden />
                  <span className="track-card-overlay" aria-hidden />
                  <span className="track-number">{track.id.padStart(2, '0')}</span>
                  <span className="track-title">{track.title}</span>
                  {currentTrack?.id === track.id && isPlaying && (
                    <span className="track-indicator" aria-hidden>▶</span>
                  )}
                  {track.duration && <span className="track-duration">{track.duration}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <OfflineControl />
      </main>

      {currentTrack && (
        <footer className="player">
          <span
            className="player-bg"
            style={{ backgroundImage: `url(${baseUrl}bg-player.webp)` }}
            aria-hidden
          />
          <input
            type="range"
            className="player-progress"
            min={0}
            max={duration || 100}
            value={duration ? currentTime : 0}
            onChange={seek}
            disabled={!duration}
            aria-label="Прогресс"
            style={{
              ['--progress-percent' as string]: `${duration ? (currentTime / duration) * 100 : 0}%`,
              ...(currentTrack.accent && { ['--track-accent' as string]: currentTrack.accent }),
            }}
          />
          <div className="player-info">
            <div className="player-head">
              <span className="player-title">{currentTrack.title}</span>
              <div className="player-secondary">
                <div className="player-speed-wrap" role="group" aria-label="Скорость воспроизведения">
                  <button
                    type="button"
                    className="player-speed-btn"
                    onClick={() => setPlaybackRate(normalizeRate(playbackRate - SPEED_STEP))}
                    disabled={playbackRate <= SPEED_MIN}
                    aria-label="Медленнее"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="player-speed-label"
                    onClick={() => setPlaybackRate(1)}
                    title="Сбросить скорость"
                    aria-label={`Скорость ${playbackRate.toFixed(2)}. Нажмите, чтобы сбросить`}
                  >
                    {playbackRate.toFixed(2)}×
                  </button>
                  <button
                    type="button"
                    className="player-speed-btn"
                    onClick={() => setPlaybackRate(normalizeRate(playbackRate + SPEED_STEP))}
                    disabled={playbackRate >= SPEED_MAX}
                    aria-label="Быстрее"
                  >
                    +
                  </button>
                </div>
              <button
                type="button"
                className="player-opt-btn"
                onClick={cycleMode}
                title={`Режим: ${MODE_LABEL[mode]}`}
                aria-label={`Режим: ${MODE_LABEL[mode]}. Нажмите, чтобы сменить`}
                data-mode={mode}
              >
                <ModeIcon mode={mode} />
              </button>
              </div>
            </div>
            <div className="player-status">
              {error ? (
                <span className="player-error" role="alert">{error}</span>
              ) : (
                <span className="player-time">
                  {formatTime(currentTime)} / {duration ? formatTime(duration) : '--:--'}
                </span>
              )}
              <span className="player-hint" aria-live="polite">{hint}</span>
            </div>
          </div>
          <div className="player-controls">
            <div className="player-row">
                <button
                  type="button"
                  className="player-nav-btn"
                  onClick={() => prevTrack && startTrack(prevTrack)}
                  disabled={!prevTrack}
                  title="Предыдущая медитация"
                  aria-label="Предыдущая медитация"
                >
                  <svg className="player-nav-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
                  </svg>
                </button>
              <button
                type="button"
                className="player-btn player-btn--play"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Пауза' : 'Воспроизведение'}
              >
                {isPlaying ? (
                  <svg className="player-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg className="player-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M8 5v14l11-7L8 5z" />
                  </svg>
                )}
              </button>
                <button
                  type="button"
                  className="player-nav-btn"
                  onClick={() => nextTrack && startTrack(nextTrack)}
                  disabled={!nextTrack}
                  title="Следующая медитация"
                  aria-label="Следующая медитация"
                >
                  <svg className="player-nav-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M6 18V6l8.5 6L6 18zm11 0V6h2v12h-2z" />
                  </svg>
                </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}
