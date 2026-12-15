import { useState, type ReactNode } from 'react'
import { RadioTower, Server, Trash2, Waypoints } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DATA_CENTER, MASTS, NODE } from '../../game/data/network'
import { totalMobileCustomers } from '../../game/mobile/demand'
import { coverCity } from '../../game/network/coverage'
import { linkStatus } from '../../game/network/topology'
import type { EntityKind } from '../../game/network/types'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatNumber } from '../common/format'

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  )
}

export function InfoTitle({ icon, kind, name }: { icon: ReactNode; kind: string; name: string }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 text-xs text-signal">
        {icon}
        {kind}
      </div>
      <div className="text-lg leading-tight font-semibold">{name}</div>
    </div>
  )
}

const ICONS: Record<EntityKind, ReactNode> = {
  mast: <RadioTower className="size-4" />,
  node: <Waypoints className="size-4" />,
  dataCenter: <Server className="size-4" />,
}

/** Infos zu einem Mast, Knoten oder Rechenzentrum inkl. Verbindungsstatus und Abriss. */
export function EntityInfo({ kind, id }: { kind: EntityKind; id: number }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const mobile = useGameStore((s) => s.game.mobile)
  const cities = useGameStore((s) => s.world.cities)
  const demolish = useGameStore((s) => s.demolish)
  const select = useUiStore((s) => s.select)
  const [confirm, setConfirm] = useState(false)

  const list = kind === 'mast' ? net.masts : kind === 'node' ? net.nodes : net.dataCenters
  const entity = list.find((e) => e.id === id)
  if (!entity) return <p className="text-sm text-slate-400">{t('info.hint')}</p>

  const status = linkStatus(net, { kind, id })
  const ok = status === 'online'
  const statusText =
    status === 'building'
      ? t('linkStatus.building', { days: entity.buildDaysLeft })
      : t(`linkStatus.${status}`)

  let rows: ReactNode
  const mast = kind === 'mast' ? net.masts.find((m) => m.id === id) : undefined
  if (mast) {
    const spec = MASTS[mast.generation]
    const people = cities.reduce((sum, c) => sum + c.population * coverCity(c, [mast]).fraction, 0)
    rows = (
      <>
        <InfoRow label={t('entityInfo.generation')} value={mast.generation} />
        <InfoRow label={t('entityInfo.radius')} value={`${spec.radiusKm} km`} />
        <InfoRow label={t('entityInfo.capacity')} value={formatNumber(spec.capacity)} />
        <InfoRow label={t('entityInfo.people')} value={formatNumber(Math.round(people))} />
        <InfoRow label={t('entityInfo.maintenance')} value={formatMoney(spec.maintenance)} />
      </>
    )
  } else if (kind === 'node') {
    const connected = net.cables.filter((c) => c.to.kind === 'node' && c.to.id === id).length
    rows = (
      <>
        <InfoRow label={t('entityInfo.connectedMasts')} value={`${connected} / ${NODE.maxMasts}`} />
        <InfoRow label={t('entityInfo.maintenance')} value={formatMoney(NODE.maintenance)} />
      </>
    )
  } else {
    rows = (
      <>
        <InfoRow
          label={t('entityInfo.customers')}
          value={`${formatNumber(totalMobileCustomers(mobile))} / ${formatNumber(net.derived.dataCenterCapacity || DATA_CENTER.capacity)}`}
        />
        <InfoRow label={t('entityInfo.level')} value="1" />
        <InfoRow label={t('entityInfo.maintenance')} value={formatMoney(DATA_CENTER.maintenance)} />
      </>
    )
  }

  return (
    <>
      <InfoTitle icon={ICONS[kind]} kind={t(`entity.${kind}`)} name={`${t(`entity.${kind}`)} #${id}`} />
      {rows}
      <div
        className={`mt-3 rounded-lg px-2.5 py-1.5 text-xs ${
          ok
            ? 'bg-emerald-400/15 text-emerald-300'
            : status === 'building'
              ? 'bg-amber-400/15 text-amber-200'
              : 'bg-red-400/15 text-red-300'
        }`}
      >
        {statusText}
      </div>
      <button
        type="button"
        onClick={() => {
          if (!confirm) {
            setConfirm(true)
            return
          }
          demolish({ kind, id })
          select(null)
        }}
        onMouseLeave={() => setConfirm(false)}
        className={`mt-2 flex items-center gap-1.5 text-xs ${confirm ? 'font-semibold text-red-400' : 'text-slate-400 hover:text-red-300'}`}
      >
        <Trash2 className="size-3.5" /> {confirm ? t('entityInfo.confirmDemolish') : t('entityInfo.demolish')}
      </button>
    </>
  )
}
