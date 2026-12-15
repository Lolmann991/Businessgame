/** Spielphasen und Regionen (siehe konzept/02-spielfunktionen.md, Abschnitt 2.2). */

export type RegionPhase = 'niedersachsen' | 'deutschland' | 'europa' | 'welt'

/** Startregion: Bundesland Niedersachsen. */
export const START_STATE_ID = 'DE-NI'

/** Startposition der Kamera über Niedersachsen. */
export const START_VIEW = { lat: 52.7, lon: 9.4 } as const
