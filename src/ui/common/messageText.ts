import type { TFunction } from 'i18next'
import type { GameMessage } from '../../game/messages'
import { formatMoney, formatMoneySigned, formatMonth } from './format'

/** Übersetzt eine Spielnachricht. Formatierte Werte (Monat, Geld) werden hier ergänzt. */
export function messageText(t: TFunction, m: GameMessage): string {
  const p = m.params ?? {}
  const extra: Record<string, string> = {}
  if (typeof p.year === 'number' && typeof p.month === 'number')
    extra.monthName = formatMonth(p.year, p.month)
  if (typeof p.net === 'number') extra.netText = formatMoneySigned(p.net)
  if (typeof p.entity === 'string') extra.entityName = t(`entity.${p.entity}`)
  if (typeof p.tech === 'string') extra.techName = t(`homeTech.${p.tech}`)
  if (typeof p.reason === 'string') extra.reasonText = t(`problem.${p.reason}`)
  if (typeof p.research === 'string') extra.researchName = t(`research.tech.${p.research}.name`)
  if (typeof p.amount === 'number') extra.amountText = formatMoney(p.amount)
  if (typeof p.program === 'string') extra.programName = t(`subsidy.program.${p.program}`)
  if (typeof p.rejection === 'string') extra.rejectionText = t(`subsidy.rejection.${p.rejection}`)
  if (typeof p.phase === 'string') extra.phaseName = t(`phase.${p.phase}`)
  return t(`messages.${m.key}`, { ...p, ...extra })
}
