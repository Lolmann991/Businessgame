import type { GameDate } from '../../game/calendar'
import { LOCALE } from '../../i18n'

const euro = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatMoney(value: number): string {
  return euro.format(value)
}

export function formatDate(d: GameDate): string {
  return dateFmt.format(new Date(Date.UTC(d.year, d.month - 1, d.day)))
}

const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

export function formatNumber(value: number): string {
  return integer.format(value)
}
