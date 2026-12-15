/**
 * Netz-Katalog: Kosten, Bauzeiten, Reichweiten, Kapazitäten. Alles Startwerte fürs Balancing.
 * Siehe konzept/02-spielfunktionen.md, Abschnitte 3 und 4.3.
 */

export type MastGeneration = '2G' | '3G' | '4G' | '5G'

export interface MastSpec {
  generation: MastGeneration
  /** Funkradius in km */
  radiusKm: number
  /** Max. Kunden pro Mast */
  capacity: number
  cost: number
  buildDays: number
  /** Monatliche Wartung */
  maintenance: number
  /** Ohne Forschung verfügbar (Forschung folgt in Meilenstein 9) */
  available: boolean
}

export const MASTS: Record<MastGeneration, MastSpec> = {
  '2G': {
    generation: '2G',
    radiusKm: 10,
    capacity: 1_500,
    cost: 35_000,
    buildDays: 10,
    maintenance: 500,
    available: true,
  },
  '3G': {
    generation: '3G',
    radiusKm: 7,
    capacity: 3_000,
    cost: 60_000,
    buildDays: 12,
    maintenance: 800,
    available: false,
  },
  '4G': {
    generation: '4G',
    radiusKm: 5,
    capacity: 6_000,
    cost: 110_000,
    buildDays: 14,
    maintenance: 1_200,
    available: false,
  },
  '5G': {
    generation: '5G',
    radiusKm: 2,
    capacity: 12_000,
    cost: 180_000,
    buildDays: 16,
    maintenance: 1_800,
    available: false,
  },
}

export const NODE = {
  cost: 50_000,
  buildDays: 7,
  maintenance: 300,
  /** Max. angeschlossene Masten pro Umleitknoten */
  maxMasts: 6,
} as const

export const DATA_CENTER = {
  cost: 350_000,
  buildDays: 30,
  maintenance: 6_000,
  /** Max. Kunden (Ports/Patchpanels) auf Stufe 1. Ausbaustufen folgen in Meilenstein 7. */
  capacity: 25_000,
} as const

export const CABLE = {
  costPerKm: 1_500,
  /** Mindestlänge für Kosten und Bauzeit */
  minKm: 1,
  baseDays: 3,
  kmPerDay: 4,
  maintenancePerKm: 15,
} as const

/** Fester Start-Tarif, bis in Meilenstein 5 der Tarif-Editor kommt. */
export const MOBILE_BASE_TARIFF = {
  price: 9.99,
  /** Anteil der erreichbaren Einwohner, die den Tarif buchen würden */
  adoption: 0.3,
  /** Anteil der Lücke zum Ziel, der pro Tag als Neukunden dazukommt */
  dailyGrowth: 0.04,
  /** Anteil der Überzahl, der pro Tag kündigt (z. B. wenn ein Mast wegfällt) */
  dailyChurn: 0.1,
} as const

/** Einwohner werden auf eine Kreisfläche um den Stadtmittelpunkt verteilt. */
export const CITY_AREA = {
  /** Radius in km = factor · √Einwohner, begrenzt auf [minKm, maxKm] */
  radiusFactor: 0.011,
  minKm: 1,
  maxKm: 15,
} as const
