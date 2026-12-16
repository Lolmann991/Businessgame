import { IMAGE, SATISFACTION } from '../data/customers'
import type { MastGeneration } from '../data/network'
import { DEMAND } from '../data/tariffs'
import type { City } from '../geo'
import { dataCenterShare, utilizationOf, type DataCenterShare } from '../customers/capacity'
import { flowCity, type FlowRow } from '../customers/flow'
import { averageSatisfaction, congestionFactor, type Satisfaction } from '../customers/satisfaction'
import { cityCustomers, monthLostTotal, totalCustomers } from '../customers/types'
import { countryOf, demandPriceIndex, localPriceFactor, type MarketState } from '../market'
import type { NetworkDerived } from '../network/types'
import type { GameWorld } from '../world'
import { offerFor, type Offer } from './pricing'
import { satisfactionOf } from './satisfaction'
import type { MobileState, MobileTariff } from './types'

export interface DemandContext {
  net: NetworkDerived
  world: GameWorld
  market: MarketState
  /** Image der Firma (0–1) */
  image: number
  /** Gemeinsame Rechenzentrums-Lage aller Sparten; ohne Angabe nur aus dem Mobilfunk berechnet */
  dataCenter?: DataCenterShare
  /** Nachfrage-Faktor je Stadt (Marketing, Ereignisse); ohne Angabe 1 */
  boost?: (city: City) => number
}

const cityIndex = new WeakMap<readonly City[], Map<number, City>>()
export function citiesById(world: GameWorld): Map<number, City> {
  let map = cityIndex.get(world.cities)
  if (!map) {
    map = new Map(world.cities.map((c) => [c.id, c]))
    cityIndex.set(world.cities, map)
  }
  return map
}

/** Neukunden-Faktor durch das Image (Image 0,5 → 1). */
export function imageDemandFactor(image: number): number {
  return IMAGE.demandMin + IMAGE.demandSpan * image
}

function offerCacheFor(mobile: MobileState) {
  const offers = new Map<string, Offer>()
  return (g: MastGeneration, index: number) => {
    const key = `${g}|${index}`
    let o = offers.get(key)
    if (!o) offers.set(key, (o = offerFor(mobile.tariffs, g, index)))
    return o
  }
}

/**
 * Zielkunden je Stadt (alle Tarife zusammen): Nachfrage × Image, begrenzt auf die Kapazität der Masten
 * (plus etwas Überbuchung – dann wird das Netz langsamer). Die Grenze der Rechenzentren kommt über
 * `DataCenterShare.scale` dazu, weil sie mit dem Heiminternet geteilt wird.
 */
export function mobileCityTargets(mobile: MobileState, ctx: DemandContext): Map<number, number> {
  const { net, world, market } = ctx
  const cities = citiesById(world)
  const offer = offerCacheFor(mobile)
  const imageFactor = imageDemandFactor(ctx.image)
  const targets = new Map<number, number>()
  for (const [idText, coverage] of Object.entries(net.cityCoverage)) {
    const id = Number(idText)
    const city = cities.get(id)
    if (!city || coverage <= 0) continue
    const o = offer(net.cityGeneration[id] ?? '2G', demandPriceIndex(market, countryOf(city)))
    const demand = city.population * coverage * o.adoption * imageFactor * (ctx.boost?.(city) ?? 1)
    targets.set(id, Math.min(demand, (net.cityCapacity[id] ?? 0) * SATISFACTION.overbooking))
  }
  return targets
}

export function sumTargets(targets: Map<number, number>): number {
  let s = 0
  for (const t of targets.values()) s += t
  return s
}

/** Ein Tag Kundenentwicklung je Stadt und Tarif (siehe flowCity). */
export function updateMobileCustomers(mobile: MobileState, ctx: DemandContext): MobileState {
  const { net, world, market, image } = ctx
  const cities = citiesById(world)
  const offerCache = offerCacheFor(mobile)
  const term = new Map(mobile.tariffs.map((t) => [t.id, DEMAND.termChurnFactor[t.termMonths] ?? 1]))
  const targets = mobileCityTargets(mobile, ctx)
  const dc =
    ctx.dataCenter ??
    dataCenterShare(totalMobileCustomers(mobile), sumTargets(targets), net.dataCenterCapacity)

  const customers: MobileState['customers'] = {}
  const status: MobileState['cities'] = {}
  const customerDays = { ...mobile.customerDays }
  const monthlyRate: Record<number, number> = {}
  const priceOf = new Map(mobile.tariffs.map((t) => [t.id, t.price * revenueFactor(t)]))
  const month = { ...mobile.month, lost: { ...mobile.month.lost } }

  const cityIds = new Set([...Object.keys(mobile.customers), ...Object.keys(net.cityCoverage)].map(Number))
  for (const cityId of cityIds) {
    const city = cities.get(cityId)
    if (!city) continue
    const noService = (net.cityCoverage[cityId] ?? 0) <= 0
    const gen = net.cityGeneration[cityId] ?? '2G'
    const country = countryOf(city)
    const index = demandPriceIndex(market, country)
    const factor = localPriceFactor(market, country)
    const o = offerCache(gen, index)
    const before = mobile.customers[cityId] ?? {}
    const utilization = noService
      ? 0
      : utilizationOf(cityCustomers(mobile.customers, cityId), net.cityCapacity[cityId] ?? 0, dc.load)
    const congestion = congestionFactor(utilization)
    const want = noService ? 0 : (targets.get(cityId) ?? 0) * dc.scale

    const rows: FlowRow[] = []
    for (const t of mobile.tariffs) {
      const current = before[t.id] ?? 0
      const share = o.shares.get(t.id) ?? 0
      if (current <= 0 && share <= 0) continue
      rows.push({
        tariffId: t.id,
        current,
        target: want * share,
        sat: satisfactionOf(t, gen, index, congestion, image),
        termFactor: term.get(t.id) ?? 1,
      })
    }
    const { after } = flowCity(rows, want, noService, DEMAND, month)

    let cityTotal = 0
    for (const [idText, n] of Object.entries(after)) {
      const id = Number(idText)
      customerDays[id] = (customerDays[id] ?? 0) + n * factor
      monthlyRate[id] = (monthlyRate[id] ?? 0) + n * factor * (priceOf.get(id) ?? 0)
      cityTotal += n
    }
    if (Object.keys(after).length) customers[cityId] = after
    if (!noService) {
      // Zufriedenheit der Stadt: nach Kunden gewichtet, ohne Kunden nach erwarteten Anteilen
      const weighted = averageSatisfaction(
        rows.map((r) => [r.sat, cityTotal >= 1 ? (after[r.tariffId] ?? 0) : (o.shares.get(r.tariffId) ?? 0)]),
      )
      if (weighted) status[cityId] = { satisfaction: weighted, utilization }
    }
  }
  return { ...mobile, customers, customerDays, monthlyRate, cities: status, month }
}

export function revenueFactor(t: MobileTariff): number {
  return t.kind === 'prepaid' ? DEMAND.prepaidRevenueFactor : 1
}

/** Tarif-Einnahmen eines Monats aus den gesammelten Kundentagen. */
export function mobileRevenue(mobile: MobileState, daysInMonth: number): number {
  let sum = 0
  for (const t of mobile.tariffs) {
    sum += ((mobile.customerDays[t.id] ?? 0) / daysInMonth) * t.price * revenueFactor(t)
  }
  return Math.round(sum)
}

export function totalMobileCustomers(mobile: MobileState): number {
  return totalCustomers(mobile.customers)
}

export function cityMobileCustomers(mobile: MobileState, cityId: number): number {
  return cityCustomers(mobile.customers, cityId)
}

/** Durchschnittliche Zufriedenheit aller Kunden einer Sparte (nach Kunden je Stadt gewichtet). */
export function overallSatisfaction(segment: Pick<MobileState, 'cities' | 'customers'>): Satisfaction | null {
  return averageSatisfaction(
    Object.entries(segment.cities).map(([id, c]): [Satisfaction, number] => [
      c.satisfaction,
      cityCustomers(segment.customers, Number(id)),
    ]),
  )
}

/** Summe der Kündigungen im laufenden Monat */
export function monthLost(segment: Pick<MobileState, 'month'>): number {
  return monthLostTotal(segment.month)
}

/** Schätzung für die Anzeige: Einnahmen pro Monat beim aktuellen Kundenstand (je Tarif oder gesamt). */
export function estimatedMobileRevenue(mobile: MobileState, tariffId?: number): number {
  let sum = 0
  for (const [id, v] of Object.entries(mobile.monthlyRate ?? {}))
    if (tariffId === undefined || Number(id) === tariffId) sum += v
  return Math.round(sum)
}
