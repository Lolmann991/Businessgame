import { BALANCING } from './data/balancing'
import { IMAGE } from './data/customers'
import type { Ledger } from './finance'
import { createMarketState, type MarketState } from './market'
import { createHomeState, type HomeState } from './home/types'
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
  /** Heiminternet-Tarife und Kunden (die Ortsnetze selbst liegen in network.homes) */
  home: HomeState
  /** Marktpreise der passiven Konkurrenz je Land */
  market: MarketState
  /** Image der Firma (0–1), folgt langsam der Zufriedenheit; Marketing hebt es später an */
  image: number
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
  /** Kundenbewegung im Monat: Mobilfunk */
  customers: SegmentReport
  /** Kundenbewegung im Monat: Heiminternet */
  homeCustomers: SegmentReport
}

export interface SegmentReport {
  total: number
  gained: number
  lost: number
  /** Durchschnittliche Zufriedenheit (0–1), null ohne Kunden */
  satisfaction: number | null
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
    home: createHomeState(),
    market: createMarketState(),
    image: IMAGE.start,
  }
}
