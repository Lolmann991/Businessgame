import type { City } from './geo'

/**
 * Statische Weltdaten (Städte usw.). Werden beim Start geladen und NICHT im Spielstand gespeichert.
 * Die Spiellogik bekommt sie als Parameter, damit sie rein und testbar bleibt.
 */
export interface GameWorld {
  cities: readonly City[]
}

export const EMPTY_WORLD: GameWorld = { cities: [] }
