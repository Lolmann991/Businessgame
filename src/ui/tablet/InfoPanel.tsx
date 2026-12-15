import { Building2, Crosshair, Globe2, Lock, MapPin, Navigation, Unlock } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { START_STATE_ID, START_VIEW } from '../../game/data/regions'
import { householdsOf, summarizeState } from '../../game/geo'
import { cityMobileCustomers } from '../../game/mobile/demand'
import { globeView } from '../../globe/globeView'
import { useGeoStore } from '../../store/geoStore'
import { useUiStore } from '../../store/uiStore'
import { useGameStore } from '../../store/gameStore'
import { formatNumber, formatPercent } from '../common/format'
import { EntityInfo } from './EntityInfo'
import { SubsidyBox } from './SubsidyBox'
import { HomeBuildForm } from './HomePanel'
import { InfoRow, InfoTitle } from './InfoRow'
import { homeAreaOfCity } from '../../game/network/homeBuild'
import { HOME_TECH } from '../../game/data/home'
import { ProblemTags, SatisfactionValue, UtilizationValue } from './apps/CustomerParts'

const CONTINENT_KEYS: Record<string, string> = {
  Europe: 'europe',
  Asia: 'asia',
  Africa: 'africa',
  'North America': 'northAmerica',
  'South America': 'southAmerica',
  Oceania: 'oceania',
  Antarctica: 'antarctica',
}

function Status({ unlocked, text }: { unlocked: boolean; text: string }) {
  return (
    <div
      className={`mt-3 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
        unlocked ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/5 text-slate-400'
      }`}
    >
      {unlocked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
      {text}
    </div>
  )
}

/** Tablet-Karte unten links: Infos zur angeklickten Stadt, zum Bundesland oder Land. */
export function InfoPanel() {
  const { t } = useTranslation()
  const data = useGeoStore((s) => s.data)
  const error = useGeoStore((s) => s.error)
  const selection = useUiStore((s) => s.selection)
  const network = useGameStore((s) => s.game.network)
  const mobile = useGameStore((s) => s.game.mobile)

  let content: ReactNode = <p className="text-sm text-slate-400">{t('info.hint')}</p>

  if (error) {
    content = <p className="text-sm text-red-400">{error}</p>
  } else if (!data) {
    content = <p className="text-sm text-slate-400">{t('info.loading')}</p>
  } else if (
    selection?.kind === 'mast' ||
    selection?.kind === 'node' ||
    selection?.kind === 'dataCenter' ||
    selection?.kind === 'home'
  ) {
    content = <EntityInfo kind={selection.kind} id={selection.id} />
  } else if (selection?.kind === 'city') {
    const city = data.cities.find((c) => c.id === selection.id)
    const state = data.states.find((s) => s.properties.id === city?.state)
    if (city) {
      content = (
        <>
          <InfoTitle icon={<Building2 className="size-4" />} kind={t('info.city')} name={city.name} />
          <InfoRow label={t('info.state')} value={state?.properties.name ?? '–'} />
          <InfoRow label={t('info.population')} value={formatNumber(city.population)} />
          <InfoRow label={t('info.households')} value={formatNumber(householdsOf(city))} />
          <InfoRow
            label={t('info.mobileCoverage')}
            value={formatPercent(network.derived.cityCoverage[city.id] ?? 0)}
          />
          <InfoRow
            label={t('info.mobileCustomers')}
            value={formatNumber(cityMobileCustomers(mobile, city.id))}
          />
          {mobile.cities[city.id] && (
            <>
              <InfoRow
                label={t('info.satisfaction')}
                value={<SatisfactionValue value={mobile.cities[city.id]!.satisfaction.total} />}
              />
              <InfoRow
                label={t('info.utilization')}
                value={<UtilizationValue value={mobile.cities[city.id]!.utilization} />}
              />
              <InfoRow
                label={t('info.problems')}
                value={<ProblemTags satisfaction={mobile.cities[city.id]!.satisfaction} />}
              />
            </>
          )}
          <HomeSummary cityId={city.id} unlocked={city.state === START_STATE_ID} />
          <SubsidyBox cityId={city.id} />
          <Status
            unlocked={city.state === START_STATE_ID}
            text={city.state === START_STATE_ID ? t('info.unlocked') : t('info.lockedGermany')}
          />
          <button
            type="button"
            className="mt-2 flex items-center gap-1.5 text-xs text-signal hover:underline"
            onClick={() => (globeView.flyTo = { lat: city.lat, lon: city.lon, distance: 1.06 })}
          >
            <Navigation className="size-3.5" /> {t('info.flyTo')}
          </button>
        </>
      )
    }
  } else if (selection?.kind === 'state') {
    const state = data.states.find((s) => s.properties.id === selection.id)
    if (state) {
      const summary = summarizeState(data.cities, state.properties.id)
      const unlocked = state.properties.id === START_STATE_ID
      content = (
        <>
          <InfoTitle
            icon={<MapPin className="size-4" />}
            kind={t('info.state')}
            name={state.properties.name}
          />
          <InfoRow label={t('info.cities')} value={formatNumber(summary.cityCount)} />
          <InfoRow label={t('info.cityPopulation')} value={formatNumber(summary.cityPopulation)} />
          <InfoRow label={t('info.largestCity')} value={summary.largestCity?.name ?? '–'} />
          <Status unlocked={unlocked} text={unlocked ? t('info.unlocked') : t('info.lockedGermany')} />
        </>
      )
    }
  } else if (selection?.kind === 'country') {
    const country = data.countries.find((c) => c.properties.id === selection.id)
    if (country) {
      const continentKey = CONTINENT_KEYS[country.properties.continent]
      const phase =
        country.properties.id === 'DEU'
          ? t('info.lockedGermany')
          : country.properties.continent === 'Europe'
            ? t('info.lockedEurope')
            : t('info.lockedWorld')
      content = (
        <>
          <InfoTitle
            icon={<Globe2 className="size-4" />}
            kind={t('info.country')}
            name={country.properties.name}
          />
          <InfoRow label={t('info.continent')} value={continentKey ? t(`continent.${continentKey}`) : '–'} />
          <InfoRow label={t('info.population')} value={formatNumber(country.properties.population)} />
          <Status unlocked={false} text={phase} />
        </>
      )
    }
  }

  return (
    <div className="tablet pointer-events-auto flex max-h-[calc(100dvh-10rem)] w-72 flex-col">
      <div className="tablet-screen min-h-0 overflow-y-auto px-4 py-3">
        <div className="mb-2 flex items-center justify-between text-[10px] tracking-widest text-slate-500 uppercase">
          <span>{t('info.title')}</span>
          <button
            type="button"
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 tracking-normal normal-case hover:bg-white/10 hover:text-slate-200"
            onClick={() => (globeView.flyTo = { ...START_VIEW, distance: 1.18 })}
          >
            <Crosshair className="size-3.5" /> {t('info.toStart')}
          </button>
        </div>
        {content}
      </div>
    </div>
  )
}

/** Heiminternet-Stand einer Stadt im Info-Panel: Ortsnetz anzeigen oder ausbauen. */
function HomeSummary({ cityId, unlocked }: { cityId: number; unlocked: boolean }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const select = useUiStore((s) => s.select)
  const area = homeAreaOfCity(net, cityId)
  if (!area) return unlocked ? <HomeBuildForm cityId={cityId} /> : null
  return (
    <>
      <InfoRow
        label={t('home.title')}
        value={`${t(`homeTech.${area.technology}`)} · ${formatPercent(area.degree)} · ${HOME_TECH[area.technology].speedMbit} Mbit/s`}
      />
      <button
        type="button"
        className="mt-1 text-xs text-signal hover:underline"
        onClick={() => select({ kind: 'home', id: area.id })}
      >
        {t('home.showArea')}
      </button>
    </>
  )
}
