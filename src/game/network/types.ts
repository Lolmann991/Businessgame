import type { HomeTech } from '../data/home'
import type { MastGeneration } from '../data/network'

/** home = Ortsnetz einer Stadt (Heiminternet) */
export type EntityKind = 'mast' | 'node' | 'dataCenter' | 'home'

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

export interface DataCenter extends Building {
  /** Ausbaustufe 1–5 */
  level: number
  /** Verbleibende Tage bis zur nächsten Stufe; 0 = kein Ausbau. Während des Ausbaus läuft die alte Stufe weiter. */
  upgradeDaysLeft: number
}

/** Ortsnetz einer Stadt: Heiminternet-Anschlüsse für einen Teil der Haushalte (Position = Stadtmitte). */
export interface HomeArea extends Building {
  cityId: number
  /** Haushalte der Stadt (beim Bau festgehalten) */
  households: number
  technology: HomeTech
  /** Ausbaugrad: Anteil der angeschlossenen Haushalte */
  degree: number
  /** Laufendes Upgrade; bis es fertig ist, gilt der alte Stand */
  upgrade: { technology: HomeTech; degree: number; daysLeft: number } | null
}

export interface Cable {
  id: number
  /** Mast/Ortsnetz → Knoten, Ortsnetz → Rechenzentrum oder Knoten → Rechenzentrum (immer „nach oben“) */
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
  /** Beste Netzgeneration, die eine Stadt erreicht */
  cityGeneration: Record<number, MastGeneration>
  /** Einwohner im Funkbereich */
  reachablePopulation: number
  /** Summe Kapazität der Rechenzentren mit angeschlossenen Masten oder Ortsnetzen */
  dataCenterCapacity: number
  /** IDs der Ortsnetze mit Verbindung bis zu einem fertigen Rechenzentrum */
  onlineHomes: number[]
}

export interface NetworkState {
  nextId: number
  masts: Mast[]
  nodes: NetNode[]
  dataCenters: DataCenter[]
  homes: HomeArea[]
  cables: Cable[]
  derived: NetworkDerived
}

export function emptyDerived(): NetworkDerived {
  return {
    onlineMasts: [],
    cityCoverage: {},
    cityCapacity: {},
    cityGeneration: {},
    reachablePopulation: 0,
    dataCenterCapacity: 0,
    onlineHomes: [],
  }
}

export function createNetworkState(): NetworkState {
  return {
    nextId: 1,
    masts: [],
    nodes: [],
    dataCenters: [],
    homes: [],
    cables: [],
    derived: emptyDerived(),
  }
}

/** Liste der Gebäude eines Typs */
export function entitiesOf(net: NetworkState, kind: EntityKind): (Mast | NetNode | DataCenter | HomeArea)[] {
  switch (kind) {
    case 'mast':
      return net.masts
    case 'node':
      return net.nodes
    case 'dataCenter':
      return net.dataCenters
    case 'home':
      return net.homes
  }
}
