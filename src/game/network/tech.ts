import { MASTS, type MastGeneration } from '../data/network'
import { RESEARCH_BY_ID } from '../data/research'
import { baseTech, type NetworkState, type NetworkTech } from './types'

/** Technikstand aus den abgeschlossenen Forschungen. */
export function techOf(done: readonly string[]): NetworkTech {
  const tech = baseTech()
  for (const id of done) {
    for (const e of RESEARCH_BY_ID[id]?.effects ?? []) {
      switch (e.kind) {
        case 'mastGeneration':
          if (!tech.mastGenerations.includes(e.generation)) tech.mastGenerations.push(e.generation)
          break
        case 'homeTech':
          if (!tech.homeTechs.includes(e.tech)) tech.homeTechs.push(e.tech)
          break
        case 'dataCenterLevel':
          tech.maxDataCenterLevel = Math.max(tech.maxDataCenterLevel, e.level)
          break
        case 'mastCapacity':
          tech.mastCapacity *= e.factor
          break
        case 'cableCost':
          tech.cableCost *= e.factor
          break
        case 'buildTime':
          tech.buildTime *= e.factor
          break
        case 'maintenance':
          tech.maintenance *= e.factor
          break
        case 'feature':
          break
      }
    }
  }
  return tech
}

/** Bauzeit mit Forschungsbonus (mindestens 1 Tag). */
export function scaledDays(days: number, tech: Pick<NetworkTech, 'buildTime'>): number {
  return Math.max(1, Math.round(days * tech.buildTime))
}

/** Kapazität eines Masts dieser Generation mit Forschungsbonus. */
export function mastCapacity(net: Pick<NetworkState, 'tech'>, generation: MastGeneration): number {
  return Math.round(MASTS[generation].capacity * net.tech.mastCapacity)
}
