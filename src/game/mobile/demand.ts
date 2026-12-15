import { IMAGE, SATISFACTION } from '../data/customers'
import type { MastGeneration } from '../data/network'
import { DEMAND } from '../data/tariffs'
import type { City } from '../geo'
import { countryOf, priceIndexFor, type MarketState } from '../market'
import type { NetworkDerived } from '../network/types'
import type { GameWorld } from '../world'
import { offerFor, type Offer } from './pricing'
import {
  averageSatisfaction,
  churnRate,
  churnReasonWeights,
  congestionFactor,
  satisfactionOf,
  type ChurnReason,
  type Satisfaction,
} from './satisfaction'
import type { MobileState, MobileTariff } from './types'

/** Unter so vielen Kunden wird ein schrumpfender Tarif in einer Stadt ausgebucht */
const MIN_CUSTOMERS = 0.5

export interface DemandContext {
  net: NetworkDerived
  world: GameWorld
  market: MarketState
  /** Image der Firma (0–1) */
  image: number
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

/** Auslastung: Kunden der Stadt / Kapazität vor Ort, oder das Rechenzentrum, falls es stärker ausgelastet ist. */
export function utilizationOf(customers: number, capacity: number, dataCenterLoad: number): number {
  const local = customers <= 0 ? 0 : capacity > 0 ? customers / capacity : Infinity
  return Math.max(local, dataCenterLoad)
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
 * Zielkunden je Stadt (alle Tarife zusammen): Nachfrage × Image, begrenzt auf die Kapazität von Masten und
 * Rechenzentren (plus etwas Überbuchung – dann wird das Netz langsamer, siehe Zufriedenheit).
 */
export function cityTargets(mobile: MobileState, ctx: DemandContext): Map<number, number> {
  const { net, world, market } = ctx
  const cities = citiesById(world)
  const offer = offerCacheFor(mobile)
  const imageFactor = imageDemandFactor(ctx.image)
  const targets = new Map<number, number>()
  let total = 0
  for (const [idText, coverage] of Object.entries(net.cityCoverage)) {
    const id = Number(idText)
    const city = cities.get(id)
    if (!city || coverage <= 0) continue
    const o = offer(net.cityGeneration[id] ?? '2G', priceIndexFor(market, countryOf(city)))
    const demand = city.population * coverage * o.adoption * imageFactor
    const t = Math.min(demand, (net.cityCapacity[id] ?? 0) * SATISFACTION.overbooking)
    targets.set(id, t)
    total += t
  }
  const dcLimit = net.dataCenterCapacity * SATISFACTION.overbooking
  if (total > dcLimit) {
    const scale = total > 0 ? dcLimit / total : 0
    for (const [id, t] of targets) targets.set(id, t * scale)
  }
  return targets
}

/**
 * Ein Tag Kundenentwicklung je Stadt und Tarif.
 * Neukunden: Lücke zwischen Ziel und Bestand schließt sich langsam.
 * Kündigungen: Grundrate nach Zufriedenheit plus Abwanderung, wenn ein Tarif mehr Kunden hat, als ihn wollen.
 */
export function updateMobileCustomers(mobile: MobileState, ctx: DemandContext): MobileState {
  const { net, world, market, image } = ctx
  const cities = citiesById(world)
  const offerCache = offerCacheFor(mobile)
  const term = new Map(mobile.tariffs.map((t) => [t.id, DEMAND.termChurnFactor[t.termMonths] ?? 1]))
  const totalBefore = totalMobileCustomers(mobile)
  const dcLoad =
    totalBefore <= 0 ? 0 : net.dataCenterCapacity > 0 ? totalBefore / net.dataCenterCapacity : Infinity
  const targets = cityTargets(mobile, ctx)

  const customers: MobileState['customers'] = {}
  const status: MobileState['cities'] = {}
  const customerDays = { ...mobile.customerDays }
  const month = { ...mobile.month, lost: { ...mobile.month.lost } }
  const addLost = (reason: ChurnReason, n: number) => {
    if (n > 0) month.lost[reason] = (month.lost[reason] ?? 0) + n
  }

  const cityIds = new Set([...Object.keys(mobile.customers), ...Object.keys(net.cityCoverage)].map(Number))
  for (const cityId of cityIds) {
    const city = cities.get(cityId)
    if (!city) continue
    const coverage = net.cityCoverage[cityId] ?? 0
    const noService = coverage <= 0
    const gen = net.cityGeneration[cityId] ?? '2G'
    const index = priceIndexFor(market, countryOf(city))
    const o = offerCache(gen, index)
    const before = mobile.customers[cityId] ?? {}
    const cityBefore = Object.values(before).reduce((s, n) => s + n, 0)
    const utilization = noService ? 0 : utilizationOf(cityBefore, net.cityCapacity[cityId] ?? 0, dcLoad)
    const congestion = congestionFactor(utilization)
    const want = noService ? 0 : (targets.get(cityId) ?? 0)

    const rows: {
      t: MobileTariff
      current: number
      loss: number
      target: number
      sat: Satisfaction
      satLoss: number
      moveLoss: number
    }[] = []
    for (const t of mobile.tariffs) {
      const current = before[t.id] ?? 0
      const share = o.shares.get(t.id) ?? 0
      if (current <= 0 && share <= 0) continue
      const target = want * share
      const sat = satisfactionOf(t, gen, index, congestion, image)
      const termFactor = term.get(t.id) ?? 1
      const satLoss = noService ? 0 : current * churnRate(sat.total) * termFactor
      const moveFactor = noService ? DEMAND.noServiceChurnFactor : termFactor
      const moveLoss = Math.max(0, current - target) * DEMAND.dailyChurn * moveFactor
      const loss = Math.min(current, satLoss + moveLoss)
      rows.push({ t, current, loss, target, sat, satLoss, moveLoss: loss - Math.min(loss, satLoss) })
    }

    // 1. Wechsel: Wer einen Tarif verlässt, weil er nicht mehr passt, geht zuerst in eigene Tarife mit Bedarf
    const moveSum = noService ? 0 : rows.reduce((s, r) => s + r.moveLoss, 0)
    const gaps = rows.map((r) => Math.max(0, r.target - (r.current - r.loss)))
    const gapSum = gaps.reduce((s, g) => s + g, 0)
    const switched = Math.min(moveSum, gapSum)
    const transferIn = gaps.map((g) => (gapSum > 0 ? (switched * g) / gapSum : 0))
    // 2. Neukunden: Lücke zum Ziel schließt sich langsam, insgesamt nur bis zum Ziel der Stadt
    const grows = rows.map((r, i) => Math.max(0, r.target - r.current - transferIn[i]!) * DEMAND.dailyGrowth)
    const kept = rows.reduce((s, r, i) => s + r.current - r.loss + transferIn[i]!, 0)
    const growSum = grows.reduce((s, g) => s + g, 0)
    const scale = growSum > 0 ? Math.min(1, Math.max(0, want - kept) / growSum) : 0

    const after: Record<number, number> = {}
    const moveKeep = moveSum > 0 ? 1 - switched / moveSum : 1
    month.switched += switched
    rows.forEach((r, i) => {
      const gain = grows[i]! * scale
      month.gained += gain
      const next = r.current - r.loss + transferIn[i]! + gain
      if (next >= MIN_CUSTOMERS || gain > 0) after[r.t.id] = next
      else if (next > 0) addLost(noService ? 'noService' : 'other', next)
      // Kündigungsgründe (Wechsel zu eigenen Tarifen ausgenommen)
      if (r.loss <= 0) return
      if (noService) return addLost('noService', r.loss)
      const lost = r.loss - r.moveLoss * (1 - moveKeep)
      const w = churnReasonWeights(r.sat)
      for (const reason of Object.keys(w) as ChurnReason[]) addLost(reason, lost * w[reason])
    })

    let cityTotal = 0
    for (const [id, n] of Object.entries(after)) {
      customerDays[Number(id)] = (customerDays[Number(id)] ?? 0) + n
      cityTotal += n
    }
    if (Object.keys(after).length) customers[cityId] = after
    if (!noService) {
      // Zufriedenheit der Stadt: nach Kunden gewichtet, ohne Kunden nach erwarteten Anteilen
      const weighted = averageSatisfaction(
        rows.map((r) => [r.sat, cityTotal >= 1 ? (after[r.t.id] ?? 0) : (o.shares.get(r.t.id) ?? 0)]),
      )
      if (weighted) status[cityId] = { satisfaction: weighted, utilization }
    }
  }
  return { ...mobile, customers, customerDays, cities: status, month }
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
  let n = 0
  for (const perTariff of Object.values(mobile.customers)) for (const c of Object.values(perTariff)) n += c
  return n
}

export function cityMobileCustomers(mobile: MobileState, cityId: number): number {
  return Object.values(mobile.customers[cityId] ?? {}).reduce((s, n) => s + n, 0)
}

/** Durchschnittliche Zufriedenheit aller Kunden (nach Kunden je Stadt gewichtet). */
export function overallSatisfaction(mobile: MobileState): Satisfaction | null {
  return averageSatisfaction(
    Object.entries(mobile.cities).map(([id, c]): [Satisfaction, number] => [
      c.satisfaction,
      cityMobileCustomers(mobile, Number(id)),
    ]),
  )
}

/** Summe der Kündigungen im laufenden Monat */
export function monthLost(mobile: MobileState): number {
  return Object.values(mobile.month.lost).reduce((s, n) => s + (n ?? 0), 0)
}

/** Schätzung für die Anzeige: Einnahmen pro Monat beim aktuellen Kundenstand (je Tarif oder gesamt). */
export function estimatedMobileRevenue(mobile: MobileState, tariffId?: number): number {
  let sum = 0
  for (const t of mobile.tariffs) {
    if (tariffId !== undefined && t.id !== tariffId) continue
    let n = 0
    for (const perTariff of Object.values(mobile.customers)) n += perTariff[t.id] ?? 0
    sum += n * t.price * revenueFactor(t)
  }
  return Math.round(sum)
}
