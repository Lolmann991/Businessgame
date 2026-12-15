import type { MastGeneration } from '../data/network'
import { DEMAND, MARKET_VALUE } from '../data/tariffs'
import type { City } from '../geo'
import type { NetworkDerived } from '../network/types'
import type { GameWorld } from '../world'
import type { MobileState, MobileTariff, MobileTariffSpec } from './types'

const GEN_ORDER: MastGeneration[] = ['2G', '3G', '4G', '5G']

/** Was der Kunde tatsächlich bekommt: das Schwächere aus Tarif-Grenze und Netz vor Ort. */
export function effectiveGeneration(tariffMax: MastGeneration, network: MastGeneration): MastGeneration {
  return GEN_ORDER[Math.min(GEN_ORDER.indexOf(tariffMax), GEN_ORDER.indexOf(network))]!
}

const log2p = (x: number) => Math.log2(1 + x)

/** Marktwert in €/Monat: so viel kostet ein vergleichbares Angebot der Konkurrenz bei diesem Netz. */
export function marketValue(spec: MobileTariffSpec, network: MastGeneration): number {
  const v = MARKET_VALUE
  const minutes = spec.minutes === 'flat' ? v.minutesFlat : v.minutesPerLog2 * log2p(spec.minutes / 100)
  const sms = spec.sms === 'flat' ? v.smsFlat : v.smsPerLog2 * log2p(spec.sms / 100)
  const gb = spec.dataGb === 'unlimited' ? v.unlimitedAsGb : spec.dataGb
  const data = v.dataPerLog2 * log2p(gb) * v.dataSpeedFactor[effectiveGeneration(spec.maxGeneration, network)]
  return Math.round((v.base + minutes + sms + data) * 100) / 100
}

/** Attraktivität eines Tarifs (1 = so gut wie das Konkurrenzangebot zum Marktwert). */
export function attraction(spec: MobileTariffSpec, network: MastGeneration): number {
  const value = marketValue(spec, network)
  const priceRatio = spec.price / value
  let a = Math.exp(-DEMAND.priceElasticity * (priceRatio - 1))
  if (spec.kind === 'prepaid') a *= DEMAND.prepaidAttraction
  a *= DEMAND.termAttraction[spec.termMonths] ?? 1
  return a
}

export interface Offer {
  /** Anteil jedes aktiven Tarifs an den eigenen Kunden (Summe = 1) */
  shares: Map<number, number>
  /** Anteil der erreichbaren Einwohner, die Kunde werden wollen */
  adoption: number
}

/** Wie gut kommt das gesamte Tarif-Angebot bei einer Netzgeneration an? (Logit-Wahl gegen die Konkurrenz) */
export function offerFor(tariffs: readonly MobileTariff[], network: MastGeneration): Offer {
  const active = tariffs.filter((t) => t.status === 'active')
  const shares = new Map<number, number>()
  if (active.length === 0) return { shares, adoption: 0 }
  const a = active.map((t) => attraction(t, network))
  const sum = a.reduce((s, x) => s + x, 0)
  const max = Math.max(...a)
  active.forEach((t, i) => shares.set(t.id, a[i]! / sum))
  // Mehr Tarife = etwas mehr Auswahl, aber zehn gleiche Tarife verzehnfachen die Nachfrage nicht
  const own = max + DEMAND.extraTariffWeight * (sum - max)
  return { shares, adoption: (DEMAND.maxAdoption * own) / (own + DEMAND.competitorAttraction) }
}

const cityIndex = new WeakMap<readonly City[], Map<number, City>>()
function citiesById(world: GameWorld): Map<number, City> {
  let map = cityIndex.get(world.cities)
  if (!map) {
    map = new Map(world.cities.map((c) => [c.id, c]))
    cityIndex.set(world.cities, map)
  }
  return map
}

/** Zielkunden je Stadt (alle Tarife zusammen), begrenzt durch Mast- und Rechenzentrums-Kapazität. */
export function cityTargets(mobile: MobileState, net: NetworkDerived, world: GameWorld): Map<number, number> {
  const cities = citiesById(world)
  const offers = new Map<MastGeneration, Offer>()
  const offer = (g: MastGeneration) => {
    let o = offers.get(g)
    if (!o) offers.set(g, (o = offerFor(mobile.tariffs, g)))
    return o
  }
  const targets = new Map<number, number>()
  let total = 0
  for (const [idText, coverage] of Object.entries(net.cityCoverage)) {
    const id = Number(idText)
    const city = cities.get(id)
    if (!city) continue
    const demand = city.population * coverage * offer(net.cityGeneration[id] ?? '2G').adoption
    const t = Math.min(demand, net.cityCapacity[id] ?? 0)
    targets.set(id, t)
    total += t
  }
  if (total > net.dataCenterCapacity) {
    const scale = net.dataCenterCapacity / total
    for (const [id, t] of targets) targets.set(id, t * scale)
  }
  return targets
}

function step(current: number, target: number, churnFactor: number): number {
  if (target > current) {
    return (
      current + Math.min(target - current, Math.max(1, Math.round((target - current) * DEMAND.dailyGrowth)))
    )
  }
  if (target < current) {
    const rate = DEMAND.dailyChurn * churnFactor
    return current - Math.min(current - target, Math.max(1, Math.round((current - target) * rate)))
  }
  return current
}

/** Ein Tag Kundenentwicklung je Stadt und Tarif. */
export function updateMobileCustomers(
  mobile: MobileState,
  net: NetworkDerived,
  world: GameWorld,
): MobileState {
  const targets = cityTargets(mobile, net, world)
  const shareCache = new Map<MastGeneration, Map<number, number>>()
  const shares = (g: MastGeneration) => {
    let s = shareCache.get(g)
    if (!s) shareCache.set(g, (s = offerFor(mobile.tariffs, g).shares))
    return s
  }
  const term = new Map(mobile.tariffs.map((t) => [t.id, DEMAND.termChurnFactor[t.termMonths] ?? 1]))

  const customers: MobileState['customers'] = {}
  const customerDays: MobileState['customerDays'] = { ...mobile.customerDays }
  const cityIds = new Set([...Object.keys(mobile.customers).map(Number), ...targets.keys()])
  for (const cityId of cityIds) {
    const total = targets.get(cityId) ?? 0
    const s = shares(net.cityGeneration[cityId] ?? '2G')
    const noService = !(cityId in net.cityCoverage)
    const before = mobile.customers[cityId] ?? {}
    const after: Record<number, number> = {}
    const growing: { id: number; current: number; wanted: number }[] = []
    let used = 0
    for (const t of mobile.tariffs) {
      const current = before[t.id] ?? 0
      const target = Math.floor(total * (s.get(t.id) ?? 0))
      if (current === 0 && target === 0) continue
      const next = step(current, target, noService ? DEMAND.noServiceChurnFactor : (term.get(t.id) ?? 1))
      if (next > current) growing.push({ id: t.id, current, wanted: next - current })
      else if (next > 0) after[t.id] = next
      used += Math.min(current, next)
    }
    // Wachstum nur bis zur Kapazität: Wechsler füllen frei werdende Plätze.
    const room = Math.max(0, total - used)
    const wantedSum = growing.reduce((sum, g) => sum + g.wanted, 0)
    const scale = wantedSum > room ? room / wantedSum : 1
    for (const g of growing) {
      const next = g.current + Math.floor(g.wanted * scale)
      if (next > 0) after[g.id] = next
    }
    for (const [id, n] of Object.entries(after))
      customerDays[Number(id)] = (customerDays[Number(id)] ?? 0) + n
    if (Object.keys(after).length) customers[cityId] = after
  }
  return { ...mobile, customers, customerDays }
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
