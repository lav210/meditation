import { useCallback, useEffect, useRef, useState } from 'react'
import { tracks, trackGradients, type Track } from './tracks'
import './App.css'

const SPEED_MIN = 0.8
const SPEED_MAX = 1.2
const SPEED_STEP = 0.05

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function App() {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loop, setLoop] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const loopRef = useRef(loop)
  const currentTrackRef = useRef<Track | null>(null)
  const playTrackRef = useRef<(track: Track, startFromZero?: boolean) => void>(() => {})

  loopRef.current = loop
  currentTrackRef.current = currentTrack

  const currentIndex = currentTrack ? tracks.findIndex((t) => t.id === currentTrack.id) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < tracks.length - 1
  const prevTrack = hasPrev ? tracks[currentIndex - 1] : null
  const nextTrack = hasNext ? tracks[currentIndex + 1] : null

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio()
      const audio = audioRef.current
      audio.addEventListener('timeupdate', () => setCurrentTime(audio.currentTime))
      audio.addEventListener('loadedmetadata', () => setDuration(audio.duration))
      audio.addEventListener('ended', () => {
        if (loopRef.current) {
          audio.currentTime = 0
          audio.play()
        } else {
          const idx = currentTrackRef.current
            ? tracks.findIndex((t) => t.id === currentTrackRef.current!.id)
            : -1
          if (idx >= 0 && idx < tracks.length - 1) {
            playTrackRef.current(tracks[idx + 1], true)
          } else {
            setIsPlaying(false)
            setCurrentTime(0)
          }
        }
      })
    }
    return audioRef.current
  }, [])

  const playTrack = useCallback((track: Track, startFromZero = true) => {
    const audio = getAudio()
    audio.src = `${import.meta.env.BASE_URL}${track.file}`
    if (startFromZero) audio.currentTime = 0
    audio.playbackRate = playbackRate
    setCurrentTrack(track)
    setCurrentTime(0)
    setDuration(0)
    audio.play()
    setIsPlaying(true)
  }, [playbackRate, getAudio])

  playTrackRef.current = playTrack

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate
  }, [playbackRate])

  const play = useCallback((track: Track) => {
    const audio = getAudio()
    if (currentTrack?.id === track.id) {
      if (isPlaying) {
        audio.pause()
      } else {
        audio.play()
      }
      setIsPlaying(!isPlaying)
      return
    }
    playTrack(track)
  }, [currentTrack?.id, isPlaying, getAudio, playTrack])

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return
    const audio = getAudio()
    if (isPlaying) {
      audio.pause()
    } else {
      audio.play()
    }
    setIsPlaying(!isPlaying)
  }, [currentTrack, isPlaying, getAudio])

  const seek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = getAudio()
    const t = Number(e.target.value)
    audio.currentTime = t
    setCurrentTime(t)
  }, [getAudio])

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
    }
  }, [])

  const baseUrl = import.meta.env.BASE_URL

  return (
    <div className="app">
      <div
        className="app-bg"
        style={{ backgroundImage: `url(${baseUrl}bg-app.png)` }}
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
                    backgroundImage: `url(${baseUrl}${track.cover}?v=2)`,
                    ...(track.id === '1' && { backgroundPosition: '69% center' }),
                    ...(track.id === '2' && { backgroundPosition: 'right center' }),
                  }
              : { background: trackGradients[index % trackGradients.length] }
            return (
              <li key={track.id}>
                <button
                  type="button"
                  className={`track-card ${currentTrack?.id === track.id ? 'track-card--active' : ''}`}
                  onClick={() => play(track)}
                >
                  <span className="track-card-bg" style={bgStyle} aria-hidden />
                  <span className="track-card-overlay" aria-hidden />
                  <span className="track-number">{track.id.padStart(2, '0')}</span>
                  <span className="track-title">{track.title}</span>
                  {currentTrack?.id === track.id && isPlaying && (
                    <span className="track-indicator" aria-hidden>▶</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </main>

      {currentTrack && (
        <footer className="player">
          <span
            className="player-bg"
            style={{ backgroundImage: `url(${baseUrl}bg-player.png)` }}
            aria-hidden
          />
          <div className="player-info">
            <span className="player-title">{currentTrack.title}</span>
            <span className="player-time">
              {formatTime(currentTime)} / {duration ? formatTime(duration) : '--:--'}
            </span>
          </div>
          <div className="player-controls">
            <input
              type="range"
              className="player-progress"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={seek}
              aria-label="Прогресс"
              style={{
                ['--progress-percent' as string]: `${duration ? (currentTime / duration) * 100 : 0}%`,
              }}
            />
            <div className="player-row">
              <div className="player-row-left">
                <div className="player-speed-wrap" role="group" aria-label="Скорость воспроизведения">
                  <span className="player-speed-label">{Number(playbackRate).toFixed(2)}×</span>
                  <input
                    type="range"
                    className="player-speed-slider"
                    min={SPEED_MIN}
                    max={SPEED_MAX}
                    step={SPEED_STEP}
                    value={playbackRate}
                    onChange={(e) => setPlaybackRate(Number(e.target.value))}
                    aria-label="Скорость воспроизведения"
                  />
                </div>
                <button
                  type="button"
                  className="player-nav-btn"
                  onClick={() => prevTrack && playTrack(prevTrack)}
                  disabled={!prevTrack}
                  title="Предыдущая медитация"
                  aria-label="Предыдущая медитация"
                >
                  <svg className="player-nav-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
                  </svg>
                </button>
              </div>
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
              <div className="player-row-right">
                <button
                  type="button"
                  className="player-nav-btn"
                  onClick={() => nextTrack && playTrack(nextTrack)}
                  disabled={!nextTrack}
                  title="Следующая медитация"
                  aria-label="Следующая медитация"
                >
                  <svg className="player-nav-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M6 18V6l8.5 6L6 18zm11 0V6h2v12h-2z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`player-opt-btn ${loop ? 'player-opt-btn--on' : ''}`}
                  onClick={() => setLoop(!loop)}
                  title={loop ? 'Выключить повтор' : 'Зациклить трек'}
                  aria-label={loop ? 'Выключить повтор' : 'Зациклить трек'}
                  aria-pressed={loop}
                >
                  <svg className="player-opt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M17 1l4 4-4 4" />
                    <path d="M3 11V9a4 4 0 014-4h14" />
                    <path d="M7 23l-4-4 4-4" />
                    <path d="M21 13v2a4 4 0 01-4 4H3" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}
