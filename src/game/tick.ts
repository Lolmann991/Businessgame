import { dayToDate, isFirstOfMonth } from './calendar'
import { BALANCING } from './data/balancing'
import { book, ledgerTotals, type LedgerCategory } from './finance'
import { addMessage } from './messages'
import type { GameState, MonthlyReport } from './state'

/** Rückt das Spiel um einen Tag vor. Reine Funktion: gibt einen neuen Zustand zurück. */
export function advanceDay(state: GameState): GameState {
  if (state.status !== 'running') return state
  const day = state.day + 1
  let next: GameState = { ...state, day }
  if (isFirstOfMonth(day)) next = closeMonth(next)
  return next
}

/** Rückt das Spiel um mehrere Tage vor (stoppt bei Insolvenz). */
export function advanceDays(state: GameState, days: number): GameState {
  let next = state
  for (let i = 0; i < days && next.status === 'running'; i++) next = advanceDay(next)
  return next
}

export interface MonthlyItem {
  category: LedgerCategory
  /** positiv = Einnahme, negativ = Ausgabe */
  amount: number
}

/**
 * Alle regelmäßigen Monatsposten. Hier docken spätere Systeme an
 * (Tarife, Wartung von Masten und Rechenzentren, Kreditzinsen, Partner …).
 */
export function monthlyItems(_state: GameState): MonthlyItem[] {
  return [{ category: 'administration', amount: -BALANCING.monthlyAdministrationCost }]
}

/**
 * Monatsabschluss am 1. eines Monats: regelmäßige Posten buchen, Bericht für den Vormonat erstellen,
 * Buchungen zurücksetzen, Insolvenz prüfen.
 */
export function closeMonth(state: GameState): GameState {
  let next = state
  for (const item of monthlyItems(state)) next = book(next, item.category, item.amount)

  const prev = dayToDate(state.day - 1)
  const totals = ledgerTotals(next.ledger)
  const monthsInRed = next.money < 0 ? next.monthsInRed + 1 : 0
  const report: MonthlyReport = {
    year: prev.year,
    month: prev.month,
    ledger: next.ledger,
    ...totals,
    balance: next.money,
    monthsInRed,
  }
  next = { ...next, ledger: {}, reports: [...next.reports, report], monthsInRed }
  next = addMessage(next, totals.net >= 0 ? 'success' : 'info', 'monthClosed', {
    year: prev.year,
    month: prev.month,
    net: totals.net,
  })

  if (monthsInRed >= BALANCING.bankruptcyMonthsInRed) {
    next = addMessage({ ...next, status: 'bankrupt' }, 'danger', 'bankrupt')
  } else if (monthsInRed > 0) {
    next = addMessage(next, 'warning', 'inRed', {
      months: monthsInRed,
      max: BALANCING.bankruptcyMonthsInRed,
    })
  }
  return next
}
