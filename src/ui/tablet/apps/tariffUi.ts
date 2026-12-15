import type { TFunction } from 'i18next'
import type { MastGeneration } from '../../../game/data/network'
import { START_STATE_ID } from '../../../game/data/regions'
import { priceIndexFor } from '../../../game/market'
import type { MobileTariffSpec } from '../../../game/mobile/types'
import { useGameStore } from '../../../store/gameStore'

/** Beste Netzgeneration im eigenen Netz (für Bewertung der Tarife). */
export function useNetworkGeneration(): MastGeneration {
  return useGameStore((s) => {
    const order: MastGeneration[] = ['2G', '3G', '4G', '5G']
    let best = 0
    for (const g of Object.values(s.game.network.derived.cityGeneration))
      best = Math.max(best, order.indexOf(g))
    return order[best]!
  })
}

/** Preisindex des Heimatmarkts (Startland) für die Tarif-Bewertung. */
export function useHomePriceIndex(): number {
  return useGameStore((s) => priceIndexFor(s.game.market, START_STATE_ID.slice(0, 2)))
}

/** Farbe für „Preis im Vergleich zum Marktwert“. */
export function priceColor(ratio: number): string {
  if (ratio <= 0.9) return 'text-emerald-300'
  if (ratio <= 1.1) return 'text-slate-300'
  if (ratio <= 1.3) return 'text-amber-300'
  return 'text-red-300'
}

/** Kurzbeschreibung, z. B. „1 GB · 300 Min. · 100 SMS · bis 2G · 24 Mon.“ */
export function tariffSummary(t: TFunction, s: MobileTariffSpec): string {
  return [
    s.dataGb === 'unlimited' ? t('tariffs.unlimitedData') : `${String(s.dataGb).replace('.', ',')} GB`,
    s.minutes === 'flat' ? t('tariffs.minutesFlat') : t('tariffs.minutes', { n: s.minutes }),
    s.sms === 'flat' ? t('tariffs.smsFlat') : t('tariffs.sms', { n: s.sms }),
    t('tariffs.upTo', { gen: s.maxGeneration }),
    s.kind === 'prepaid' ? t('tariffs.noTerm') : t('tariffs.term', { n: s.termMonths }),
  ].join(' · ')
}
