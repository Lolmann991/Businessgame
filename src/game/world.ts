import type { RegionPhase } from './data/regions'
import type { City } from './geo'

/**
 * Statische Weltdaten (Städte usw.). Werden beim Start geladen und NICHT im Spielstand gespeichert.
 * Die Spiellogik bekommt sie als Parameter, damit sie rein und testbar bleibt.
 */
export interface GameWorld {
  cities: readonly City[]
  /**
   * Bis zu welcher Phase die Städte geladen sind (Europa und Welt werden erst bei Freischaltung nachgeladen).
   * Fehlt die Angabe (Tests), gelten die Städte als vollständig.
   */
  loadedPhase?: RegionPhase
}

export const EMPTY_WORLD: GameWorld = { cities: [], loadedPhase: 'niedersachsen' }
