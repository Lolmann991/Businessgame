import { useTranslation } from 'react-i18next'
import { BALANCING } from '../../game/data/balancing'
import { useGameStore } from '../../store/gameStore'
import { formatMoney } from '../common/format'

/** Papier-Notiz: Begrüßung und letzte Monatsabrechnung. */
export function WelcomeMemo() {
  const { t } = useTranslation()
  const last = useGameStore((s) => s.game.monthlyReports.at(-1))

  return (
    <div className="paper pointer-events-auto relative w-72 -rotate-2 px-6 pt-5 pb-6 font-hand text-ink">
      <div className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-3 bg-yellow-200/70" />
      <h2 className="mb-2 text-lg font-bold underline decoration-stamp decoration-2">{t('memo.title')}</h2>
      <p className="leading-7">{t('memo.body', { money: formatMoney(BALANCING.startMoney) })}</p>

      <div className="mt-3 border-t border-dashed border-ink/30 pt-2 text-sm leading-7">
        <div className="font-bold">{t('report.lastMonth')}</div>
        {last ? (
          <>
            <div>
              {t('report.income')}: {formatMoney(last.income)}
            </div>
            <div>
              {t('report.expenses')}: {formatMoney(last.expenses)}
            </div>
          </>
        ) : (
          <div className="italic opacity-70">{t('report.none')}</div>
        )}
      </div>

      <p className="mt-3 text-xs opacity-60">{t('memo.hint')}</p>
    </div>
  )
}
