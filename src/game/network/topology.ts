import { DATA_CENTER, MASTS, type MastGeneration } from '../data/network'
import type { GameWorld } from '../world'
import { coverCity } from './coverage'
import type { EntityRef, NetworkDerived, NetworkState } from './types'

const done = (b: { buildDaysLeft: number }) => b.buildDaysLeft <= 0

export function refKey(ref: EntityRef): string {
  return `${ref.kind}:${ref.id}`
}

export interface Topology {
  /** Mast-ID → Knoten-ID (nur fertige Kabel und Gebäude) */
  mastUplink: Map<number, number>
  /** Knoten-ID → Rechenzentrum-ID */
  nodeUplink: Map<number, number>
  onlineMasts: Set<number>
  /** Rechenzentren, über die mindestens ein Mast online ist */
  activeDataCenters: Set<number>
}

/** Wer ist mit wem verbunden? Ein Mast ist online, wenn Mast → Knoten → Rechenzentrum komplett fertig ist. */
export function computeTopology(net: NetworkState): Topology {
  const masts = new Map(net.masts.filter(done).map((m) => [m.id, m]))
  const nodes = new Map(net.nodes.filter(done).map((n) => [n.id, n]))
  const dcs = new Map(net.dataCenters.filter(done).map((d) => [d.id, d]))
  const mastUplink = new Map<number, number>()
  const nodeUplink = new Map<number, number>()

  for (const c of net.cables) {
    if (!done(c)) continue
    if (c.from.kind === 'mast' && c.to.kind === 'node' && masts.has(c.from.id) && nodes.has(c.to.id)) {
      mastUplink.set(c.from.id, c.to.id)
    } else if (
      c.from.kind === 'node' &&
      c.to.kind === 'dataCenter' &&
      nodes.has(c.from.id) &&
      dcs.has(c.to.id)
    ) {
      nodeUplink.set(c.from.id, c.to.id)
    }
  }

  const onlineMasts = new Set<number>()
  const activeDataCenters = new Set<number>()
  for (const [mastId, nodeId] of mastUplink) {
    const dc = nodeUplink.get(nodeId)
    if (dc !== undefined) {
      onlineMasts.add(mastId)
      activeDataCenters.add(dc)
    }
  }
  return { mastUplink, nodeUplink, onlineMasts, activeDataCenters }
}

/** Berechnet Abdeckung und Kapazitäten neu. Aufrufen nach jeder Änderung am Netz. */
export function recomputeNetwork(net: NetworkState, world: GameWorld): NetworkState {
  const topo = computeTopology(net)
  const online = net.masts.filter((m) => topo.onlineMasts.has(m.id))

  const cityCoverage: Record<number, number> = {}
  const cityCapacity: Record<number, number> = {}
  const cityGeneration: Record<number, MastGeneration> = {}
  const generationOf = new Map(online.map((m) => [m.id, m.generation]))
  const GEN_ORDER: MastGeneration[] = ['2G', '3G', '4G', '5G']
  let reachablePopulation = 0

  // Zuerst: welcher Mast deckt wie viele Einwohner in welcher Stadt ab?
  const mastShares = new Map<number, { cityId: number; people: number }[]>()
  for (const city of world.cities) {
    const cov = coverCity(city, online)
    if (cov.fraction <= 0) continue
    cityCoverage[city.id] = cov.fraction
    reachablePopulation += city.population * cov.fraction
    let best = 0
    for (const mastId of cov.perMast.keys())
      best = Math.max(best, GEN_ORDER.indexOf(generationOf.get(mastId) ?? '2G'))
    cityGeneration[city.id] = GEN_ORDER[best]!
    for (const [mastId, part] of cov.perMast) {
      const list = mastShares.get(mastId) ?? []
      list.push({ cityId: city.id, people: city.population * part })
      mastShares.set(mastId, list)
    }
  }
  // Dann: Kapazität jedes Masts anteilig nach abgedeckten Einwohnern auf die Städte verteilen
  for (const m of online) {
    const shares = mastShares.get(m.id)
    if (!shares) continue
    const total = shares.reduce((s, x) => s + x.people, 0)
    for (const { cityId, people } of shares) {
      cityCapacity[cityId] = (cityCapacity[cityId] ?? 0) + (MASTS[m.generation].capacity * people) / total
    }
  }

  const derived: NetworkDerived = {
    onlineMasts: [...topo.onlineMasts].sort((a, b) => a - b),
    cityCoverage,
    cityCapacity,
    cityGeneration,
    reachablePopulation: Math.round(reachablePopulation),
    dataCenterCapacity: topo.activeDataCenters.size * DATA_CENTER.capacity,
  }
  return { ...net, derived }
}

export type LinkStatus =
  'building' | 'online' | 'noCable' | 'cableBuilding' | 'nodeBuilding' | 'nodeNoUplink' | 'dataCenterBuilding'

/**
 * Warum ist ein Mast/Knoten (nicht) online? Folgt der Kette Mast → Knoten → Rechenzentrum
 * und meldet das erste fehlende Glied.
 */
export function linkStatus(net: NetworkState, ref: EntityRef): LinkStatus {
  const sameRef = (a: EntityRef, b: EntityRef) => a.kind === b.kind && a.id === b.id
  const building = (r: EntityRef) => {
    const list = r.kind === 'mast' ? net.masts : r.kind === 'node' ? net.nodes : net.dataCenters
    return (list.find((e) => e.id === r.id)?.buildDaysLeft ?? 0) > 0
  }
  if (building(ref)) return 'building'
  if (ref.kind === 'dataCenter') return 'online'

  const uplink = net.cables.find((c) => sameRef(c.from, ref))
  if (!uplink) return ref.kind === 'mast' ? 'noCable' : 'nodeNoUplink'
  if (uplink.buildDaysLeft > 0) return 'cableBuilding'
  if (ref.kind === 'node') return building(uplink.to) ? 'dataCenterBuilding' : 'online'

  if (building(uplink.to)) return 'nodeBuilding'
  const nodeStatus = linkStatus(net, uplink.to)
  return nodeStatus === 'online' ? 'online' : nodeStatus === 'building' ? 'nodeBuilding' : nodeStatus
}
