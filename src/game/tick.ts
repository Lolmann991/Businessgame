import { isFirstOfMonth } from './calendar'
import { BALANCING } from './data/balancing'
import type { GameState, MonthlyReport } from './state'

/** Rückt das Spiel um einen Tag vor. Reine Funktion: gibt einen neuen Zustand zurück. */
export function advanceDay(state: GameState): GameState {
  const day = state.day + 1
  let next: GameState = { ...state, day }
  if (isFirstOfMonth(day)) {
    next = settleMonth(next)
  }
  return next
}

/** Rückt das Spiel um mehrere Tage vor. */
export function advanceDays(state: GameState, days: number): GameState {
  let next = state
  for (let i = 0; i < days; i++) next = advanceDay(next)
  return next
}

/** Monatsabrechnung: Einnahmen und laufende Kosten. */
function settleMonth(state: GameState): GameState {
  const income = 0 // folgt mit Tarifen (Meilenstein 4)
  const expenses = BALANCING.monthlyOfficeCost
  const report: MonthlyReport = { day: state.day, income, expenses }
  return {
    ...state,
    money: state.money + income - expenses,
    monthlyReports: [...state.monthlyReports, report],
  }
}
