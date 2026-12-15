import { CABLE, DATA_CENTER, MASTS, NODE } from '../data/network'
import type { NetworkState } from './types'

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
