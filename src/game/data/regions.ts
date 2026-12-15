/** Spielphasen und Regionen (siehe konzept/02-spielfunktionen.md, Abschnitt 2.2). */

export type RegionPhase = 'niedersachsen' | 'deutschland' | 'europa' | 'welt'

/** Startregion: Bundesland Niedersachsen. */
export const START_STATE_ID = 'DE-NI'

/** Startposition der Kamera über Niedersachsen. */
export const START_VIEW = { lat: 52.7, lon: 9.4 } as const

/** Liegt die Stadt in einer freigeschalteten Region? (Bis Meilenstein 11 nur die Startregion.) */
export function isCityUnlocked(city: { state: string }): boolean {
  return city.state === START_STATE_ID
}
