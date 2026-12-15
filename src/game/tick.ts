import { dayToDate, isFirstOfMonth } from './calendar'
import { BALANCING } from './data/balancing'
import { IMAGE, SATISFACTION } from './data/customers'
import { book, ledgerTotals, type LedgerCategory } from './finance'
import { addMessage } from './messages'
import {
  citiesById,
  mobileRevenue,
  monthLost,
  overallSatisfaction,
  totalMobileCustomers,
  updateMobileCustomers,
} from './mobile/demand'
import { problemsOf } from './mobile/satisfaction'
import { emptyMonthStats } from './mobile/types'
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
    mobile: updateMobileCustomers(next.mobile, {
      net: next.network.derived,
      world,
      market: next.market,
      image: next.image,
    }),
    day: next.day + 1,
  }
  if (isFirstOfMonth(next.day)) next = closeMonth(next, world)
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
export function closeMonth(state: GameState, world: GameWorld): GameState {
  let next = state
  for (const item of monthlyItems(state)) next = book(next, item.category, item.amount)

  const prev = dayToDate(state.day - 1)
  const totals = ledgerTotals(next.ledger)
  const monthsInRed = next.money < 0 ? next.monthsInRed + 1 : 0
  const customers = totalMobileCustomers(next.mobile)
  const satisfaction = customers >= 1 ? overallSatisfaction(next.mobile) : null
  const report: MonthlyReport = {
    year: prev.year,
    month: prev.month,
    ledger: next.ledger,
    ...totals,
    balance: next.money,
    monthsInRed,
    customers: {
      total: Math.round(customers),
      gained: Math.round(next.mobile.month.gained),
      lost: Math.round(monthLost(next.mobile)),
      satisfaction: satisfaction?.total ?? null,
    },
  }
  // Mundpropaganda: das Image nähert sich der Zufriedenheit der Kunden an
  const image = satisfaction
    ? Math.min(1, Math.max(0, next.image + (satisfaction.total - next.image) * IMAGE.monthlyDrift))
    : next.image
  next = {
    ...next,
    ledger: {},
    reports: [...next.reports, report],
    monthsInRed,
    image,
    mobile: { ...next.mobile, customerDays: {}, month: emptyMonthStats() },
  }
  next = addMessage(next, totals.net >= 0 ? 'success' : 'info', 'monthClosed', {
    year: prev.year,
    month: prev.month,
    net: totals.net,
  })

  next = customerWarnings(next, world, satisfaction)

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

/** Hinweise zum Monatsende: überlastete Städte und unzufriedene Kunden. */
function customerWarnings(
  state: GameState,
  world: GameWorld,
  satisfaction: ReturnType<typeof overallSatisfaction>,
): GameState {
  let next = state
  const cities = citiesById(world)
  const overloaded = Object.entries(state.mobile.cities)
    .filter(([, c]) => c.utilization > 1)
    .sort((a, b) => b[1].utilization - a[1].utilization)
  if (overloaded.length > 0) {
    const [id, worst] = overloaded[0]!
    next = addMessage(next, 'warning', 'overloaded', {
      count: overloaded.length,
      city: cities.get(Number(id))?.name ?? '?',
      percent: Math.round(worst.utilization * 100),
    })
  }
  if (satisfaction && satisfaction.total < SATISFACTION.ok) {
    const reason = problemsOf(satisfaction)[0]
    next = addMessage(next, 'warning', 'unhappy', {
      percent: Math.round(satisfaction.total * 100),
      reason: reason ?? 'price',
    })
  }
  return next
}
