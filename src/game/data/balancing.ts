/**
 * Balancing-Werte. Alle Zahlen sind Startwerte und werden beim Testen angepasst.
 * Spielregeln lesen Zahlen nur von hier, nie fest im Code.
 */
export const BALANCING = {
  /** Startjahr des Spiels (1. Januar). */
  startYear: 2027,
  /** Startkapital in Euro. */
  startMoney: 1_000_000,
  /** Fixe Bürokosten pro Monat in Euro (vorläufig, bis echte Kosten existieren). */
  monthlyOfficeCost: 5_000,
  /** Echte Millisekunden pro Spieltag bei Tempo 1×. */
  msPerDayAtSpeed1: 1000,
} as const

/** Erlaubte Tempostufen. 0 = Pause. */
export const SPEEDS = [0, 1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]
