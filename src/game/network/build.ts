import { CABLE, DATA_CENTER, MASTS, NODE, type MastGeneration } from '../data/network'
import { spend } from '../finance'
import { distanceKm } from '../geo'
import type { GameState } from '../state'
import type { GameWorld } from '../world'
import { recomputeNetwork } from './topology'
import type { Cable, EntityKind, EntityRef, NetworkState } from './types'

export type BuildError =
  | 'noMoney'
  | 'unavailable'
  | 'notFound'
  | 'invalidCable'
  | 'duplicateCable'
  | 'mastHasUplink'
  | 'nodeHasUplink'
  | 'nodeFull'

export type BuildResult = { ok: true; state: GameState; id: number } | { ok: false; reason: BuildError }

interface Point {
  lat: number
  lon: number
}

function withNetwork(state: GameState, network: NetworkState): GameState {
  return { ...state, network }
}

function pay(state: GameState, cost: number): GameState | null {
  return spend(state, 'construction', cost)
}

export function buildMast(state: GameState, at: Point, generation: MastGeneration = '2G'): BuildResult {
  const spec = MASTS[generation]
  if (!spec.available) return { ok: false, reason: 'unavailable' }
  const paid = pay(state, spec.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const id = paid.network.nextId
  const net = paid.network
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      masts: [...net.masts, { id, lat: at.lat, lon: at.lon, generation, buildDaysLeft: spec.buildDays }],
    }),
  }
}

export function buildNode(state: GameState, at: Point): BuildResult {
  const paid = pay(state, NODE.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      nodes: [...net.nodes, { id, lat: at.lat, lon: at.lon, buildDaysLeft: NODE.buildDays }],
    }),
  }
}

export function buildDataCenter(state: GameState, at: Point): BuildResult {
  const paid = pay(state, DATA_CENTER.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      dataCenters: [
        ...net.dataCenters,
        { id, lat: at.lat, lon: at.lon, buildDaysLeft: DATA_CENTER.buildDays },
      ],
    }),
  }
}

export function findEntity(net: NetworkState, ref: EntityRef): Point | undefined {
  const list = ref.kind === 'mast' ? net.masts : ref.kind === 'node' ? net.nodes : net.dataCenters
  return list.find((e) => e.id === ref.id)
}

export interface CableQuote {
  from: EntityRef
  to: EntityRef
  lengthKm: number
  cost: number
  buildDays: number
}

/** Prüft ein geplantes Kabel und berechnet Länge, Kosten und Bauzeit (ohne zu bauen). */
export function quoteCable(
  net: NetworkState,
  a: EntityRef,
  b: EntityRef,
): { ok: true; quote: CableQuote } | { ok: false; reason: BuildError } {
  // Richtung normalisieren: Mast → Knoten bzw. Knoten → Rechenzentrum
  const order: Record<EntityKind, number> = { mast: 0, node: 1, dataCenter: 2 }
  const [from, to] = order[a.kind] <= order[b.kind] ? [a, b] : [b, a]
  const validPair =
    (from.kind === 'mast' && to.kind === 'node') || (from.kind === 'node' && to.kind === 'dataCenter')
  if (!validPair) return { ok: false, reason: 'invalidCable' }

  const pa = findEntity(net, from)
  const pb = findEntity(net, to)
  if (!pa || !pb) return { ok: false, reason: 'notFound' }

  const same = (x: EntityRef, y: EntityRef) => x.kind === y.kind && x.id === y.id
  if (net.cables.some((c) => same(c.from, from) && same(c.to, to)))
    return { ok: false, reason: 'duplicateCable' }
  // Jeder Mast und jeder Knoten hat genau eine Verbindung „nach oben“
  if (net.cables.some((c) => same(c.from, from))) {
    return { ok: false, reason: from.kind === 'mast' ? 'mastHasUplink' : 'nodeHasUplink' }
  }
  if (to.kind === 'node' && net.cables.filter((c) => same(c.to, to)).length >= NODE.maxMasts) {
    return { ok: false, reason: 'nodeFull' }
  }

  const lengthKm = Math.max(CABLE.minKm, distanceKm(pa, pb))
  return {
    ok: true,
    quote: {
      from,
      to,
      lengthKm,
      cost: Math.round(lengthKm * CABLE.costPerKm),
      buildDays: CABLE.baseDays + Math.ceil(lengthKm / CABLE.kmPerDay),
    },
  }
}

export function buildCable(state: GameState, a: EntityRef, b: EntityRef): BuildResult {
  const q = quoteCable(state.network, a, b)
  if (!q.ok) return q
  const paid = pay(state, q.quote.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  const cable: Cable = {
    id,
    from: q.quote.from,
    to: q.quote.to,
    lengthKm: q.quote.lengthKm,
    buildDaysLeft: q.quote.buildDays,
  }
  return {
    ok: true,
    id,
    state: withNetwork(paid, { ...net, nextId: id + 1, cables: [...net.cables, cable] }),
  }
}

/** Reißt ein Gebäude ab (ohne Erstattung). Angeschlossene Kabel werden mit entfernt. */
export function demolish(state: GameState, ref: EntityRef, world: GameWorld): GameState {
  const net = state.network
  const keep = <T extends { id: number }>(list: T[], kind: EntityKind) =>
    ref.kind === kind ? list.filter((e) => e.id !== ref.id) : list
  const touches = (r: EntityRef) => r.kind === ref.kind && r.id === ref.id
  const next: NetworkState = {
    ...net,
    masts: keep(net.masts, 'mast'),
    nodes: keep(net.nodes, 'node'),
    dataCenters: keep(net.dataCenters, 'dataCenter'),
    cables: net.cables.filter((c) => !touches(c.from) && !touches(c.to)),
  }
  return withNetwork(state, recomputeNetwork(next, world))
}

export function demolishCable(state: GameState, cableId: number, world: GameWorld): GameState {
  const net = state.network
  return withNetwork(
    state,
    recomputeNetwork({ ...net, cables: net.cables.filter((c) => c.id !== cableId) }, world),
  )
}
