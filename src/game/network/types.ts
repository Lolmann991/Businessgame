import type { MastGeneration } from '../data/network'

export type EntityKind = 'mast' | 'node' | 'dataCenter'

export interface EntityRef {
  kind: EntityKind
  id: number
}

interface Building {
  id: number
  lat: number
  lon: number
  /** Verbleibende Bautage; 0 = fertig */
  buildDaysLeft: number
}

export interface Mast extends Building {
  generation: MastGeneration
}
export type NetNode = Building
export type DataCenter = Building

export interface Cable {
  id: number
  /** Mast → Knoten oder Knoten → Rechenzentrum (immer in dieser Richtung gespeichert) */
  from: EntityRef
  to: EntityRef
  lengthKm: number
  buildDaysLeft: number
}

/** Abgeleitete Werte, werden nach jeder Netzänderung neu berechnet (recomputeNetwork). */
export interface NetworkDerived {
  /** IDs der Masten mit Verbindung bis zu einem fertigen Rechenzentrum */
  onlineMasts: number[]
  /** Versorgter Anteil (0–1) je Stadt-ID, nur Städte mit Abdeckung */
  cityCoverage: Record<number, number>
  /** Kundenkapazität der Masten je Stadt-ID */
  cityCapacity: Record<number, number>
  /** Einwohner im Funkbereich */
  reachablePopulation: number
  /** Summe Kapazität der Rechenzentren mit Online-Masten */
  dataCenterCapacity: number
}

export interface NetworkState {
  nextId: number
  masts: Mast[]
  nodes: NetNode[]
  dataCenters: DataCenter[]
  cables: Cable[]
  /** Mobilfunkkunden je Stadt-ID */
  customers: Record<number, number>
  /** Summe Kunden × Tage im laufenden Monat (für anteilige Abrechnung) */
  customerDays: number
  derived: NetworkDerived
}

export function emptyDerived(): NetworkDerived {
  return {
    onlineMasts: [],
    cityCoverage: {},
    cityCapacity: {},
    reachablePopulation: 0,
    dataCenterCapacity: 0,
  }
}

export function createNetworkState(): NetworkState {
  return {
    nextId: 1,
    masts: [],
    nodes: [],
    dataCenters: [],
    cables: [],
    customers: {},
    customerDays: 0,
    derived: emptyDerived(),
  }
}
