import { COUNTRY_DATA } from './data/countries.generated'
import { COUNTRY_PRICE_INDEX } from './data/market'
import type { City } from './geo'

/** Marktlage je Land (passive Konkurrenz). Teil des Spielstands, damit Ereignisse sie ändern können. */
export interface MarketState {
  /**
   * Preisindex je ISO-Ländercode (1 = Startniveau Deutschland). Nur Abweichungen (z. B. durch Ereignisse);
   * sonst gilt der Grundwert aus der Kaufkraft des Landes (COUNTRY_DATA).
   */
  priceIndex: Record<string, number>
}

export function createMarketState(): MarketState {
  return { priceIndex: { ...COUNTRY_PRICE_INDEX } }
}

/** ISO-Ländercode einer Stadt aus dem Bundesland-Code („DE-NI“ → „DE“, ausländische Städte: „FR“ → „FR“). */
export function countryOf(city: Pick<City, 'state'>): string {
  return city.state.slice(0, 2)
}

export function priceIndexFor(market: MarketState, country: string): number {
  return market.priceIndex[country] ?? COUNTRY_DATA[country]?.priceIndex ?? 1
}
