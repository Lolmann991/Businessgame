import { CABLE, DATA_CENTER, MASTS, MOBILE_BASE_TARIFF, NODE } from '../data/network'
import type { City } from '../geo'
import type { GameWorld } from '../world'
import type { NetworkState } from './types'

const cityIndex = new WeakMap<readonly City[], Map<number, City>>()
function citiesById(world: GameWorld): Map<number, City> {
  let map = cityIndex.get(world.cities)
  if (!map) {
    map = new Map(world.cities.map((c) => [c.id, c]))
    cityIndex.set(world.cities, map)
  }
  return map
}

/** Zielkunden je Stadt: erreichbare Einwohner × Nachfrage, begrenzt durch Mast- und Rechenzentrums-Kapazität. */
export function customerTargets(net: NetworkState, world: GameWorld): Record<number, number> {
  const cities = citiesById(world)
  const targets: Record<number, number> = {}
  let total = 0
  for (const [idText, coverage] of Object.entries(net.derived.cityCoverage)) {
    const id = Number(idText)
    const city = cities.get(id)
    if (!city) continue
    const demand = city.population * coverage * MOBILE_BASE_TARIFF.adoption
    const t = Math.min(demand, net.derived.cityCapacity[id] ?? 0)
    targets[id] = t
    total += t
  }
  const cap = net.derived.dataCenterCapacity
  if (total > cap) {
    const scale = cap / total
    for (const id of Object.keys(targets)) targets[Number(id)]! *= scale
  }
  return targets
}

/** Ein Tag Kundenentwicklung: Neukunden wachsen Richtung Ziel, Überzahl kündigt. */
export function updateCustomers(net: NetworkState, world: GameWorld): NetworkState {
  const targets = customerTargets(net, world)
  const customers: Record<number, number> = {}
  const ids = new Set([...Object.keys(net.customers), ...Object.keys(targets)].map(Number))
  for (const id of ids) {
    const current = net.customers[id] ?? 0
    const target = Math.floor(targets[id] ?? 0)
    let next = current
    if (target > current)
      next =
        current +
        Math.min(
          target - current,
          Math.max(1, Math.round((target - current) * MOBILE_BASE_TARIFF.dailyGrowth)),
        )
    else if (target < current)
      next =
        current -
        Math.min(
          current - target,
          Math.max(1, Math.round((current - target) * MOBILE_BASE_TARIFF.dailyChurn)),
        )
    if (next > 0) customers[id] = next
  }
  const total = Object.values(customers).reduce((s, n) => s + n, 0)
  return { ...net, customers, customerDays: net.customerDays + total }
}

export function totalCustomers(net: NetworkState): number {
  return Object.values(net.customers).reduce((s, n) => s + n, 0)
}

/** Monatliche Wartungskosten aller fertigen Anlagen (positiver Betrag). */
export function maintenanceCost(net: NetworkState): number {
  const built = <T extends { buildDaysLeft: number }>(l: T[]) => l.filter((x) => x.buildDaysLeft <= 0)
  return Math.round(
    built(net.masts).reduce((s, m) => s + MASTS[m.generation].maintenance, 0) +
      built(net.nodes).length * NODE.maintenance +
      built(net.dataCenters).length * DATA_CENTER.maintenance +
      built(net.cables).reduce((s, c) => s + c.lengthKm * CABLE.maintenancePerKm, 0),
  )
}

/** Tarif-Einnahmen eines Monats aus den gesammelten Kundentagen. */
export function mobileRevenue(net: NetworkState, daysInMonth: number): number {
  return Math.round((net.customerDays / daysInMonth) * MOBILE_BASE_TARIFF.price)
}

/** Schätzung für die Anzeige: Einnahmen pro Monat beim aktuellen Kundenstand. */
export function estimatedMonthlyRevenue(net: NetworkState): number {
  return Math.round(totalCustomers(net) * MOBILE_BASE_TARIFF.price)
}

export interface ConstructionResult {
  network: NetworkState
  completed: { kind: 'mast' | 'node' | 'dataCenter' | 'cable'; id: number }[]
}

/** Ein Bautag: verbleibende Bautage herunterzählen. */
export function progressConstruction(net: NetworkState): ConstructionResult {
  const completed: ConstructionResult['completed'] = []
  const step = <T extends { id: number; buildDaysLeft: number }>(
    list: T[],
    kind: ConstructionResult['completed'][number]['kind'],
  ) =>
    list.some((x) => x.buildDaysLeft > 0)
      ? list.map((x) => {
          if (x.buildDaysLeft <= 0) return x
          if (x.buildDaysLeft === 1) completed.push({ kind, id: x.id })
          return { ...x, buildDaysLeft: x.buildDaysLeft - 1 }
        })
      : list
  const network: NetworkState = {
    ...net,
    masts: step(net.masts, 'mast'),
    nodes: step(net.nodes, 'node'),
    dataCenters: step(net.dataCenters, 'dataCenter'),
    cables: step(net.cables, 'cable'),
  }
  return { network, completed }
}
