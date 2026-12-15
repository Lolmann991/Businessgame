import { CITY_AREA, MASTS } from '../data/network'
import type { City } from '../geo'
import type { Mast } from './types'

const KM_PER_DEG_LAT = 111.32
/** Stichprobenpunkte pro Stadtfläche (Sonnenblumen-Muster, gleichmäßig verteilt) */
const SAMPLES = 61

export function cityRadiusKm(population: number): number {
  return Math.min(CITY_AREA.maxKm, Math.max(CITY_AREA.minKm, CITY_AREA.radiusFactor * Math.sqrt(population)))
}

/** Lokale Ebene um einen Bezugspunkt: Versatz in km (x = Ost, y = Nord). */
export function offsetKm(
  origin: { lat: number; lon: number },
  p: { lat: number; lon: number },
): [number, number] {
  const kmPerDegLon = KM_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180)
  return [(p.lon - origin.lon) * kmPerDegLon, (p.lat - origin.lat) * KM_PER_DEG_LAT]
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** Einheitskreis-Stichproben, flächengleich verteilt */
const UNIT_SAMPLES: [number, number][] = Array.from({ length: SAMPLES }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / SAMPLES)
  const a = i * GOLDEN_ANGLE
  return [r * Math.cos(a), r * Math.sin(a)]
})

export interface CityCoverage {
  /** Anteil der Stadtfläche (= Einwohner) im Funkbereich mindestens eines Masts */
  fraction: number
  /** Je Mast-ID: Anteil der Stadt, den dieser Mast abdeckt */
  perMast: Map<number, number>
}

/** Berechnet, welcher Anteil einer Stadt von den gegebenen Masten versorgt wird. */
export function coverCity(city: City, masts: readonly Mast[]): CityCoverage {
  const radius = cityRadiusKm(city.population)
  const nearby: { id: number; x: number; y: number; r2: number }[] = []
  for (const m of masts) {
    const r = MASTS[m.generation].radiusKm
    const [x, y] = offsetKm(city, m)
    if (Math.hypot(x, y) <= radius + r) nearby.push({ id: m.id, x, y, r2: r * r })
  }
  const perMast = new Map<number, number>()
  if (nearby.length === 0) return { fraction: 0, perMast }

  let covered = 0
  const hits = new Map<number, number>()
  for (const [ux, uy] of UNIT_SAMPLES) {
    const sx = ux * radius
    const sy = uy * radius
    let any = false
    for (const m of nearby) {
      if ((sx - m.x) ** 2 + (sy - m.y) ** 2 <= m.r2) {
        any = true
        hits.set(m.id, (hits.get(m.id) ?? 0) + 1)
      }
    }
    if (any) covered++
  }
  for (const [id, n] of hits) perMast.set(id, n / SAMPLES)
  return { fraction: covered / SAMPLES, perMast }
}
