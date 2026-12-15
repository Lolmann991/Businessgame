/** Buchhaltung: Kategorien, Buchungen, Summen. Reine Funktionen. */
import type { GameState } from './state'

/** Alle Buchungskategorien. Positive Beträge = Einnahmen, negative = Ausgaben. */
export const LEDGER_CATEGORIES = [
  'mobileTariffs',
  'homeTariffs',
  'subsidies',
  'construction',
  'maintenance',
  'lineRental',
  'administration',
  'marketing',
  'research',
  'interest',
] as const
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number]

/** Summen je Kategorie für einen Zeitraum (vorzeichenbehaftet). */
export type Ledger = Partial<Record<LedgerCategory, number>>

export interface LedgerTotals {
  income: number
  /** Als positive Zahl */
  expenses: number
  net: number
}

export function ledgerTotals(ledger: Ledger): LedgerTotals {
  let income = 0
  let expenses = 0
  for (const value of Object.values(ledger)) {
    if (value > 0) income += value
    else expenses -= value
  }
  return { income, expenses, net: income - expenses }
}

/** Bucht einen Betrag (positiv = Einnahme, negativ = Ausgabe) auf Konto und laufenden Monat. */
export function book(state: GameState, category: LedgerCategory, amount: number): GameState {
  if (amount === 0) return state
  return {
    ...state,
    money: state.money + amount,
    ledger: { ...state.ledger, [category]: (state.ledger[category] ?? 0) + amount },
  }
}

export function canAfford(state: GameState, cost: number): boolean {
  return state.money >= cost
}

/**
 * Bezahlt eine Ausgabe, wenn genug Geld da ist. Gibt `null` zurück, wenn nicht.
 * (Kredite folgen in Meilenstein 10; bis dahin kann man nicht ins Minus kaufen.)
 */
export function spend(state: GameState, category: LedgerCategory, cost: number): GameState | null {
  if (cost < 0) throw new Error('Kosten müssen positiv sein')
  if (!canAfford(state, cost)) return null
  return book(state, category, -cost)
}
