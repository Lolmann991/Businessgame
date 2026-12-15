import { create } from 'zustand'
import type { Speed } from '../game/data/balancing'
import { createInitialState, type GameState } from '../game/state'
import { advanceDays } from '../game/tick'
import { useSettingsStore } from './settingsStore'
import { useUiStore } from './uiStore'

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

export const useGameStore = create<GameStore>()((set, get) => ({
  game: createInitialState(1),
  speed: 0,
  lastSpeed: 1,
  setSpeed: (speed) => {
    if (get().game.status !== 'running') return
    set((s) => ({ speed, lastSpeed: speed === 0 ? s.lastSpeed : speed }))
  },
  togglePause: () => {
    const { speed, lastSpeed, setSpeed } = get()
    setSpeed(speed === 0 ? lastSpeed : 0)
  },
  advance: (days) => {
    const before = get().game
    const game = advanceDays(before, days)
    set({ game })
    reactToChanges(before, game)
  },
  newGame: (seed) => {
    set({ game: createInitialState(seed), speed: 0 })
    useUiStore.setState({
      document: { kind: 'welcome' },
      openApp: null,
      selection: null,
      lastReadMessageId: 0,
    })
  },
}))

/** UI-Reaktionen auf Spielereignisse: Monatsbericht zeigen, bei Insolvenz anhalten. */
function reactToChanges(before: GameState, after: GameState) {
  if (after.status === 'bankrupt' && before.status !== 'bankrupt') {
    useGameStore.setState({ speed: 0 })
    useUiStore.getState().showDocument({ kind: 'gameOver' })
    return
  }
  if (after.reports.length > before.reports.length) {
    const settings = useSettingsStore.getState()
    if (settings.showReports) {
      useUiStore.getState().showDocument({ kind: 'report', index: after.reports.length - 1 })
    }
    if (settings.pauseOnReport) useGameStore.setState({ speed: 0 })
  }
}
