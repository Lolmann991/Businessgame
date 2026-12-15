import { useEffect } from 'react'
import { BALANCING } from '../game/data/balancing'
import { useGameStore } from './gameStore'

/**
 * Treibt die Spielzeit an: Je nach Tempo vergeht alle paar hundert Millisekunden ein Spieltag.
 * Läuft außerhalb der Spiellogik, damit diese rein und testbar bleibt.
 */
export function useGameLoop(): void {
  const speed = useGameStore((s) => s.speed)
  const advance = useGameStore((s) => s.advance)

  useEffect(() => {
    if (speed === 0) return
    const id = window.setInterval(() => advance(1), BALANCING.msPerDayAtSpeed1 / speed)
    return () => window.clearInterval(id)
  }, [speed, advance])
}

/** Leertaste = Pause/Weiter, Tasten 1–3 = Tempo. */
export function useGameHotkeys(): void {
  const togglePause = useGameStore((s) => s.togglePause)
  const setSpeed = useGameStore((s) => s.setSpeed)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePause()
      } else if (e.key === '1') setSpeed(1)
      else if (e.key === '2') setSpeed(2)
      else if (e.key === '3') setSpeed(4)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePause, setSpeed])
}
