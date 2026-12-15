import { dayToDate, isFirstOfMonth } from './calendar'
import { BALANCING } from './data/balancing'
import { book, ledgerTotals, type LedgerCategory } from './finance'
import { addMessage } from './messages'
import { mobileRevenue, updateMobileCustomers } from './mobile/demand'
import { maintenanceCost, progressConstruction } from './network/economy'
import { recomputeNetwork } from './network/topology'
import type { GameState, MonthlyReport } from './state'
import type { GameWorld } from './world'

/**
 * Rückt das Spiel um einen Tag vor. Reine Funktion: gibt einen neuen Zustand zurück.
 * Reihenfolge: Bau → Kunden (für den abgelaufenen Tag) → Datum → ggf. Monatsabschluss.
 */
export function advanceDay(state: GameState, world: GameWorld): GameState {
  if (state.status !== 'running') return state
  let next = state

  const { network, completed } = progressConstruction(next.network)
  next = { ...next, network }
  if (completed.length > 0) {
    next = { ...next, network: recomputeNetwork(next.network, world) }
    for (const c of completed) {
      if (c.kind !== 'cable') next = addMessage(next, 'success', 'buildDone', { entity: c.kind })
    }
  }

  next = {
    ...next,
    mobile: updateMobileCustomers(next.mobile, next.network.derived, world),
    day: next.day + 1,
  }
  if (isFirstOfMonth(next.day)) next = closeMonth(next)
  return next
}

/** Rückt das Spiel um mehrere Tage vor (stoppt bei Insolvenz). */
export function advanceDays(state: GameState, days: number, world: GameWorld): GameState {
  let next = state
  for (let i = 0; i < days && next.status === 'running'; i++) next = advanceDay(next, world)
  return next
}

export interface MonthlyItem {
  category: LedgerCategory
  /** positiv = Einnahme, negativ = Ausgabe */
  amount: number
}

/**
 * Alle regelmäßigen Monatsposten. Hier docken spätere Systeme an (Internettarife, Kreditzinsen, Partner …).
 * Wird am 1. des Folgemonats für den abgelaufenen Monat aufgerufen.
 */
export function monthlyItems(state: GameState): MonthlyItem[] {
  const daysInMonth = dayToDate(state.day - 1).day
  return [
    { category: 'mobileTariffs', amount: mobileRevenue(state.mobile, daysInMonth) },
    { category: 'maintenance', amount: -maintenanceCost(state.network) },
    { category: 'administration', amount: -BALANCING.monthlyAdministrationCost },
  ]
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
  next = {
    ...next,
    ledger: {},
    reports: [...next.reports, report],
    monthsInRed,
    mobile: { ...next.mobile, customerDays: {} },
  }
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
