import { SATISFACTION } from '../data/customers'

/** Gemeinsame Lage der Rechenzentren für Mobilfunk und Heiminternet (pro Tag berechnet). */
export interface DataCenterShare {
  /** Kunden aller Sparten / Kapazität aller Rechenzentren */
  load: number
  /** Faktor für die Ziele der Städte, damit alle Sparten zusammen die Kapazität (+ Überbuchung) einhalten */
  scale: number
}

export function dataCenterShare(customers: number, targets: number, capacity: number): DataCenterShare {
  const load = customers <= 0 ? 0 : capacity > 0 ? customers / capacity : Infinity
  const limit = capacity * SATISFACTION.overbooking
  const scale = targets > limit ? (targets > 0 ? limit / targets : 0) : 1
  return { load, scale }
}

/** Auslastung: Kunden der Stadt / Kapazität vor Ort, oder das Rechenzentrum, falls es stärker ausgelastet ist. */
export function utilizationOf(customers: number, capacity: number, dataCenterLoad: number): number {
  const local = customers <= 0 ? 0 : capacity > 0 ? customers / capacity : Infinity
  return Math.max(local, dataCenterLoad)
}
