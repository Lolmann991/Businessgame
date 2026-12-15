import type { HomeTech } from '../data/home'
import { BUILD_KINDS, type BuildKind, type MastGeneration } from '../data/network'
import type { SatelliteModel } from '../data/satellites'
import { BASE_TECH } from '../data/research'

/** home = Ortsnetz einer Stadt (Heiminternet) */
export type EntityKind = 'mast' | 'node' | 'dataCenter' | 'home' | 'satellite'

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
  /** Laufende Aufrüstung auf eine höhere Generation; bis dahin sendet der Mast mit der alten */
  upgrade: { generation: MastGeneration; daysLeft: number } | null
}
export type NetNode = Building

/** Satellit im Orbit; lat/lon = Mittelpunkt der Ausleuchtzone. buildDaysLeft = Tage bis zum Raketenstart. */
export interface Satellite extends Building {
  model: SatelliteModel
}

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
  /** IDs der Satelliten im Orbit mit Bodenstation (fertiges Rechenzentrum) */
  onlineSatellites: number[]
  /** Anteil der Erdoberfläche in der Ausleuchtzone mindestens eines Satelliten (0–1) */
  satelliteSurface: number
}

/**
 * Was die Forschung freigeschaltet hat und wie sie wirkt. Wird aus `research.done` abgeleitet
 * (`techOf()` in tech.ts), liegt aber hier, damit alle Netzfunktionen ohne Zusatzparameter darauf zugreifen.
 */
export interface NetworkTech {
  mastGenerations: MastGeneration[]
  homeTechs: HomeTech[]
  maxDataCenterLevel: number
  /** Satelliten-Modelle, die gebaut werden können */
  satelliteModels: SatelliteModel[]
  /** Erforscht, aber ohne Frequenzlizenz noch nicht baubar (5G braucht die Frequenzauktion) */
  missingLicenses: MastGeneration[]
  /** Faktoren (1 = ohne Forschung) */
  mastCapacity: number
  cableCost: number
  buildTime: number
  maintenance: number
  /** Faktoren je Bauart aus Partnerverträgen (1 = ohne Partner) */
  costs: Record<BuildKind, number>
  times: Record<BuildKind, number>
}

export interface NetworkState {
  nextId: number
  masts: Mast[]
  nodes: NetNode[]
  dataCenters: DataCenter[]
  homes: HomeArea[]
  cables: Cable[]
  satellites: Satellite[]
  tech: NetworkTech
  derived: NetworkDerived
}

export function baseTech(): NetworkTech {
  return {
    mastGenerations: [...BASE_TECH.mastGenerations],
    homeTechs: [...BASE_TECH.homeTechs],
    maxDataCenterLevel: BASE_TECH.maxDataCenterLevel,
    satelliteModels: [],
    missingLicenses: [],
    mastCapacity: 1,
    cableCost: 1,
    buildTime: 1,
    maintenance: 1,
    costs: factors(),
    times: factors(),
  }
}

function factors(): Record<BuildKind, number> {
  return Object.fromEntries(BUILD_KINDS.map((k) => [k, 1])) as Record<BuildKind, number>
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
    onlineSatellites: [],
    satelliteSurface: 0,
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
    satellites: [],
    tech: baseTech(),
    derived: emptyDerived(),
  }
}

/** Liste der Gebäude eines Typs */
export function entitiesOf(
  net: NetworkState,
  kind: EntityKind,
): (Mast | NetNode | DataCenter | HomeArea | Satellite)[] {
  switch (kind) {
    case 'mast':
      return net.masts
    case 'node':
      return net.nodes
    case 'dataCenter':
      return net.dataCenters
    case 'home':
      return net.homes
    case 'satellite':
      return net.satellites
  }
}
