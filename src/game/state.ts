import { BALANCING } from './data/balancing'
import type { Ledger } from './finance'
import type { GameMessage } from './messages'
import { createMobileState, type MobileState } from './mobile/types'
import { createNetworkState, type NetworkState } from './network/types'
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
  status: 'running' | 'bankrupt'
  /** Monatsabschlüsse in Folge mit negativem Kontostand. */
  monthsInRed: number
  /** Buchungen des laufenden Monats. */
  ledger: Ledger
  /** Abgeschlossene Monate (ältester zuerst). */
  reports: MonthlyReport[]
  messages: GameMessage[]
  nextMessageId: number
  /** Mobilfunknetz: Masten, Knoten, Rechenzentren, Kabel, Kunden */
  network: NetworkState
  /** Mobilfunktarife und Kunden */
  mobile: MobileState
}

export interface MonthlyReport {
  year: number
  /** 1–12 */
  month: number
  ledger: Ledger
  income: number
  expenses: number
  net: number
  /** Kontostand am Monatsende */
  balance: number
  /** Monate in Folge im Minus, nach diesem Abschluss */
  monthsInRed: number
}

export function createInitialState(seed: number): GameState {
  return {
    saveVersion: 1,
    seed,
    rng: createRng(seed),
    day: 0,
    money: BALANCING.startMoney,
    status: 'running',
    monthsInRed: 0,
    ledger: {},
    reports: [],
    messages: [],
    nextMessageId: 1,
    network: createNetworkState(),
    mobile: createMobileState(),
  }
}
