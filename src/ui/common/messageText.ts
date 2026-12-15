import type { TFunction } from 'i18next'
import type { GameMessage } from '../../game/messages'
import { formatMoneySigned, formatMonth } from './format'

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
  return t(`messages.${m.key}`, { ...p, ...extra })
}
