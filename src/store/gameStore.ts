import { create } from 'zustand'
import type { Speed } from '../game/data/balancing'
import { createInitialState, type GameState } from '../game/state'
import { advanceDays } from '../game/tick'

interface GameStore {
  game: GameState
  speed: Speed
  /** Tempo vor der letzten Pause, für die Leertaste. */
  lastSpeed: Exclude<Speed, 0>
  setSpeed: (speed: Speed) => void
  togglePause: () => void
  advance: (days: number) => void
  newGame: (seed: number) => void
}

export const useGameStore = create<GameStore>()((set) => ({
  game: createInitialState(1),
  speed: 0,
  lastSpeed: 1,
  setSpeed: (speed) => set((s) => ({ speed, lastSpeed: speed === 0 ? s.lastSpeed : speed })),
  togglePause: () => set((s) => (s.speed === 0 ? { speed: s.lastSpeed } : { speed: 0 })),
  advance: (days) => set((s) => ({ game: advanceDays(s.game, days) })),
  newGame: (seed) => set({ game: createInitialState(seed), speed: 0 }),
}))
