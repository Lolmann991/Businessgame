import type { MastGeneration } from '../data/network'
import { START_TARIFF } from '../data/tariffs'
import type { ChurnReason, Satisfaction } from './satisfaction'

export type TariffKind = 'contract' | 'prepaid'

/** Ein Mobilfunktarif, wie der Spieler ihn im Tarif-Editor anlegt. */
export interface MobileTariffSpec {
  name: string
  kind: TariffKind
  /** €/Monat (Prepaid: durchschnittliche Aufladung pro Monat) */
  price: number
  dataGb: number | 'unlimited'
  minutes: number | 'flat'
  sms: number | 'flat'
  /** Höchste Netzgeneration, die der Tarif nutzen darf */
  maxGeneration: MastGeneration
  /** Laufzeit in Monaten (Prepaid immer 1) */
  termMonths: 1 | 12 | 24
}

export interface MobileTariff extends MobileTariffSpec {
  id: number
  /** Eingestellte Tarife gewinnen keine Neukunden mehr; Bestandskunden wechseln nach und nach */
  status: 'active' | 'retired'
}

export interface MobileState {
  tariffs: MobileTariff[]
  nextTariffId: number
  /** Kunden je Stadt-ID und Tarif-ID */
  customers: Record<number, Record<number, number>>
  /** Summe Kunden × Tage je Tarif im laufenden Monat (für anteilige Abrechnung) */
  customerDays: Record<number, number>
  /** Lage je versorgter Stadt (täglich aktualisiert) */
  cities: Record<number, CityMobileStatus>
  /** Kundenbewegung im laufenden Monat */
  month: MonthStats
}

export interface CityMobileStatus {
  satisfaction: Satisfaction
  /** Kunden / Kapazität (Mast vor Ort oder Rechenzentrum, das Höhere zählt) */
  utilization: number
}

export interface MonthStats {
  /** Neukunden (ohne Wechsel zwischen eigenen Tarifen) */
  gained: number
  /** Kündigungen je Grund */
  lost: Partial<Record<ChurnReason, number>>
  /** Wechsel zwischen eigenen Tarifen */
  switched: number
}

export function emptyMonthStats(): MonthStats {
  return { gained: 0, lost: {}, switched: 0 }
}

export function createMobileState(): MobileState {
  return {
    tariffs: [{ id: 1, status: 'active', ...START_TARIFF }],
    nextTariffId: 2,
    customers: {},
    customerDays: {},
    cities: {},
    month: emptyMonthStats(),
  }
}
