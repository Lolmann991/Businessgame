import { describe, expect, it } from 'vitest'
import { dayToDate } from '../calendar'
import { BALANCING } from '../data/balancing'
import { createInitialState } from '../state'
import { advanceDay, advanceDays } from '../tick'

describe('Kalender', () => {
  it('Tag 0 ist der 1. Januar des Startjahres', () => {
    expect(dayToDate(0)).toEqual({ year: BALANCING.startYear, month: 1, day: 1 })
  })

  it('Tag 31 ist der 1. Februar', () => {
    expect(dayToDate(31)).toEqual({ year: BALANCING.startYear, month: 2, day: 1 })
  })
})

describe('Spielschleife', () => {
  it('startet mit Startkapital an Tag 0', () => {
    const s = createInitialState(1)
    expect(s.day).toBe(0)
    expect(s.money).toBe(BALANCING.startMoney)
  })

  it('verändert den alten Zustand nicht', () => {
    const s = createInitialState(1)
    advanceDay(s)
    expect(s.day).toBe(0)
  })

  it('rechnet am Monatsanfang ab', () => {
    const s = advanceDays(createInitialState(1), 31)
    expect(s.monthlyReports).toHaveLength(1)
    expect(s.money).toBe(BALANCING.startMoney - BALANCING.monthlyOfficeCost)
  })

  it('rechnet in einem Jahr zwölfmal ab', () => {
    const s = advanceDays(createInitialState(1), 365)
    expect(s.monthlyReports).toHaveLength(12)
  })
})
