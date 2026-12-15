import { BALANCING } from './data/balancing'
import { createRng, type RngState } from './rng'

/**
 * Der komplette Spielzustand. Muss JSON-serialisierbar bleiben (für Speichern/Export).
 */
export interface GameState {
  /** Version des Datenformats, für Migrationen beim Laden. */
  saveVersion: 1
  seed: number
  rng: RngState
  /** Vergangene Spieltage seit Spielstart. */
  day: number
  /** Kontostand in Euro. */
  money: number
  /** Abrechnungen der vergangenen Monate (neueste zuletzt). */
  monthlyReports: MonthlyReport[]
}

export interface MonthlyReport {
  /** Spieltag, an dem abgerechnet wurde. */
  day: number
  income: number
  expenses: number
}

export function createInitialState(seed: number): GameState {
  return {
    saveVersion: 1,
    seed,
    rng: createRng(seed),
    day: 0,
    money: BALANCING.startMoney,
    monthlyReports: [],
  }
}
