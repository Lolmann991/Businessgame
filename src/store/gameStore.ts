import { create } from 'zustand'
import type { Speed } from '../game/data/balancing'
import type { MastGeneration } from '../game/data/network'
import {
  buildCable,
  buildDataCenter,
  buildMast,
  buildNode,
  demolish,
  demolishCable,
  upgradeDataCenter,
  upgradeMast,
  type BuildError,
} from '../game/network/build'
import { buildHome } from '../game/network/homeBuild'
import type { HomeTech } from '../game/data/home'
import {
  createHomeTariff,
  deleteHomeTariff,
  setHomeTariffStatus,
  updateHomeTariff,
  type HomeTariffError,
} from '../game/home/tariffs'
import type { HomeTariff, HomeTariffSpec } from '../game/home/types'
import {
  createTariff,
  deleteTariff,
  setTariffStatus,
  updateTariff,
  type TariffError,
} from '../game/mobile/tariffs'
import type { MobileTariff, MobileTariffSpec } from '../game/mobile/types'
import { recomputeNetwork } from '../game/network/topology'
import type { EntityRef } from '../game/network/types'
import {
  prioritizeResearch,
  queueResearch,
  setResearchBudget,
  unqueueResearch,
  type ResearchError,
  type ResearchResult,
} from '../game/research'
import { createInitialState, type GameState } from '../game/state'
import { advanceDays } from '../game/tick'
import { EMPTY_WORLD, type GameWorld } from '../game/world'
import { useSettingsStore } from './settingsStore'
import { useUiStore } from './uiStore'

export type PlaceKind = 'mast' | 'node' | 'dataCenter'
export type ActionResult = { ok: true; id?: number } | { ok: false; reason: BuildError }
export type ResearchActionResult = { ok: true } | { ok: false; error: ResearchError }
export type TariffActionResult =
  { ok: true; id: number } | { ok: false; errors: (TariffError | HomeTariffError)[] }

interface GameStore {
  game: GameState
  /** Statische Weltdaten (Städte); erst nach dem Laden der Geodaten gefüllt */
  world: GameWorld
  speed: Speed
  /** Tempo vor der letzten Pause, für die Leertaste. */
  lastSpeed: Exclude<Speed, 0>
  setWorld: (world: GameWorld) => void
  setSpeed: (speed: Speed) => void
  togglePause: () => void
  advance: (days: number) => void
  /** Neues Spiel (setzt den Spielstand zurück, Spielkennung vergibt saveStore) */
  startGame: (seed: number, companyName: string) => void
  /** Geladenen und geprüften Spielstand übernehmen */
  loadGame: (game: GameState) => void
  place: (kind: PlaceKind, at: { lat: number; lon: number }, generation?: MastGeneration) => ActionResult
  connect: (a: EntityRef, b: EntityRef) => ActionResult
  demolish: (ref: EntityRef) => void
  demolishCable: (id: number) => void
  createTariff: (spec: MobileTariffSpec) => TariffActionResult
  updateTariff: (id: number, spec: MobileTariffSpec) => TariffActionResult
  setTariffStatus: (id: number, status: MobileTariff['status']) => TariffActionResult
  deleteTariff: (id: number) => TariffActionResult
  /** Heiminternet: Ortsnetz einer Stadt bauen oder erweitern */
  buildHome: (cityId: number, technology: HomeTech, degree: number) => ActionResult
  upgradeDataCenter: (id: number) => ActionResult
  upgradeMast: (id: number, generation: MastGeneration) => ActionResult
  queueResearch: (id: string) => ResearchActionResult
  unqueueResearch: (id: string) => void
  prioritizeResearch: (id: string) => ResearchActionResult
  setResearchBudget: (budget: number) => ResearchActionResult
  createHomeTariff: (spec: HomeTariffSpec) => TariffActionResult
  updateHomeTariff: (id: number, spec: HomeTariffSpec) => TariffActionResult
  setHomeTariffStatus: (id: number, status: HomeTariff['status']) => TariffActionResult
  deleteHomeTariff: (id: number) => TariffActionResult
}

export const useGameStore = create<GameStore>()((set, get) => ({
  game: createInitialState(1),
  world: EMPTY_WORLD,
  speed: 0,
  lastSpeed: 1,
  setWorld: (world) =>
    set((s) => ({ world, game: { ...s.game, network: recomputeNetwork(s.game.network, world) } })),
  setSpeed: (speed) => {
    if (get().game.status !== 'running') return
    set((s) => ({ speed, lastSpeed: speed === 0 ? s.lastSpeed : speed }))
  },
  togglePause: () => {
    const { speed, lastSpeed, setSpeed } = get()
    setSpeed(speed === 0 ? lastSpeed : 0)
  },
  advance: (days) => {
    const { game: before, world } = get()
    const game = advanceDays(before, days, world)
    set({ game })
    reactToChanges(before, game)
  },
  startGame: (seed, companyName) => {
    const game = createInitialState(seed, companyName)
    set((s) => ({ game: { ...game, network: recomputeNetwork(game.network, s.world) }, speed: 0 }))
    resetUi(0)
  },
  loadGame: (game) => {
    set((s) => ({
      // Ohne Weltdaten (Karte lädt noch) rechnet setWorld das Netz nach, sobald die Städte da sind
      game: s.world.cities.length ? { ...game, network: recomputeNetwork(game.network, s.world) } : game,
      speed: 0,
    }))
    resetUi(game.nextMessageId - 1)
  },
  place: (kind, at, generation) => {
    const game = get().game
    const r =
      kind === 'mast'
        ? buildMast(game, at, generation)
        : kind === 'node'
          ? buildNode(game, at)
          : buildDataCenter(game, at)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  connect: (a, b) => {
    const r = buildCable(get().game, a, b)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  demolish: (ref) => set((s) => ({ game: demolish(s.game, ref, s.world) })),
  demolishCable: (id) => set((s) => ({ game: demolishCable(s.game, id, s.world) })),
  createTariff: (spec) => applyTariff(createTariff(get().game, spec)),
  updateTariff: (id, spec) => applyTariff(updateTariff(get().game, id, spec)),
  setTariffStatus: (id, status) => applyTariff(setTariffStatus(get().game, id, status)),
  deleteTariff: (id) => applyTariff(deleteTariff(get().game, id)),
  buildHome: (cityId, technology, degree) => {
    const r = buildHome(get().game, get().world, cityId, technology, degree)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  upgradeDataCenter: (id) => {
    const r = upgradeDataCenter(get().game, id)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  upgradeMast: (id, generation) => {
    const r = upgradeMast(get().game, id, generation)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  queueResearch: (id) => applyResearch(queueResearch(get().game, id)),
  unqueueResearch: (id) => set((s) => ({ game: unqueueResearch(s.game, id) })),
  prioritizeResearch: (id) => applyResearch(prioritizeResearch(get().game, id)),
  setResearchBudget: (budget) => applyResearch(setResearchBudget(get().game, budget)),
  createHomeTariff: (spec) => applyTariff(createHomeTariff(get().game, spec)),
  updateHomeTariff: (id, spec) => applyTariff(updateHomeTariff(get().game, id, spec)),
  setHomeTariffStatus: (id, status) => applyTariff(setHomeTariffStatus(get().game, id, status)),
  deleteHomeTariff: (id) => applyTariff(deleteHomeTariff(get().game, id)),
}))

function applyTariff(
  r: { ok: true; state: GameState; id: number } | { ok: false; errors: (TariffError | HomeTariffError)[] },
): TariffActionResult {
  if (!r.ok) return r
  useGameStore.setState({ game: r.state })
  return { ok: true, id: r.id }
}

function applyResearch(r: ResearchResult): ResearchActionResult {
  if (!r.ok) return r
  useGameStore.setState({ game: r.state })
  return { ok: true }
}

/** Nach Spielstart oder Laden: Fenster, Auswahl und Werkzeug zurücksetzen. */
function resetUi(lastReadMessageId: number) {
  useUiStore.setState({ document: null, openApp: null, selection: null, tool: null, lastReadMessageId })
}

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
