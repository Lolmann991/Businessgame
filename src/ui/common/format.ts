import type { GameDate } from '../../game/calendar'
import { LOCALE } from '../../i18n'

const euro = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const euroSigned = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})
const euroCompact = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const shortDateFmt = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthShortFmt = new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' })
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

const utc = (d: GameDate) => new Date(Date.UTC(d.year, d.month - 1, d.day))

export function formatMoney(value: number): string {
  return euro.format(value)
}

/** Mit Vorzeichen, z. B. „+1.200 €“ / „−5.000 €“. */
export function formatMoneySigned(value: number): string {
  return euroSigned.format(value)
}

/** Kurz, z. B. „1,2 Mio. €“. */
export function formatMoneyCompact(value: number): string {
  return euroCompact.format(value)
}

export function formatDate(d: GameDate): string {
  return dateFmt.format(utc(d))
}

export function formatShortDate(d: GameDate): string {
  return shortDateFmt.format(utc(d))
}

/** „Januar 2027“ */
export function formatMonth(year: number, month: number): string {
  return monthFmt.format(utc({ year, month, day: 1 }))
}

/** „Jan.“ */
export function formatMonthShort(year: number, month: number): string {
  return monthShortFmt.format(utc({ year, month, day: 1 }))
}

export function formatNumber(value: number): string {
  return integer.format(value)
}
