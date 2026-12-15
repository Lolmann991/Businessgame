import { useState, type CSSProperties, type ReactNode } from 'react'
import { Dices } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../game/calendar'
import { BALANCING } from '../../game/data/balancing'
import { COMPANY_NAME_MAX_LENGTH, COMPANY_NAME_SUGGESTIONS } from '../../game/data/company'
import { useGameStore } from '../../store/gameStore'
import { useSaveStore } from '../../store/saveStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useUiStore } from '../../store/uiStore'
import {
  formatDate,
  formatMoney,
  formatMonth,
  formatNumber,
  formatPercent,
  formatRealTime,
} from '../common/format'
import { LedgerTable } from '../tablet/apps/FinanceApp'

/** Zeigt das aktuelle Papier-Dokument rechts oben (Begrüßung, Monatsbericht, Insolvenz). */
export function PaperDesk() {
  const doc = useUiStore((s) => s.document)
  if (!doc) return null
  switch (doc.kind) {
    case 'welcome':
      return <WelcomeMemo returnable={doc.returnable ?? false} />
    case 'report':
      return <MonthlyReportSheet index={doc.index} />
    case 'gameOver':
      return <GameOverSheet />
  }
}

function Sheet({ children, rotate, wide }: { children: ReactNode; rotate: number; wide?: boolean }) {
  return (
    <div
      className={`paper paper-in pointer-events-auto relative px-6 pt-5 pb-5 text-ink ${wide ? 'w-80' : 'w-72'}`}
      style={{ '--paper-rot': `${rotate}deg` } as CSSProperties}
    >
      {children}
    </div>
  )
}

function WelcomeMemo({ returnable }: { returnable: boolean }) {
  const { t } = useTranslation()
  const close = useUiStore((s) => s.showDocument)
  const openApp = useUiStore((s) => s.setOpenApp)
  const showToast = useUiStore((s) => s.showToast)
  const latest = useSaveStore((s) => s.saves[0])
  const hasSaves = useSaveStore((s) => s.saves.length > 0)
  const [name, setName] = useState<string>(() => randomSuggestion())
  const start = () => useSaveStore.getState().newGame(name)
  const continueLatest = (id: string) =>
    void useSaveStore
      .getState()
      .load(id)
      .then((r) => !r.ok && showToast('error', t(`saves.error.${r.error}`)))

  const returning = latest !== undefined && !returnable
  const newGameForm = (
    <form
      className={returning ? 'mt-1' : 'mt-3'}
      onSubmit={(e) => {
        e.preventDefault()
        start()
      }}
    >
      <label className="text-xs opacity-75" htmlFor="company-name">
        {t('memo.companyName')}
      </label>
      <div className="mt-0.5 flex gap-1">
        <input
          id="company-name"
          value={name}
          maxLength={COMPANY_NAME_MAX_LENGTH}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 border-b border-ink/40 bg-transparent px-1 py-0.5 font-hand text-base outline-none focus:border-stamp"
        />
        <button
          type="button"
          title={t('memo.suggest')}
          aria-label={t('memo.suggest')}
          onClick={() => setName((n) => randomSuggestion(n))}
          className="rounded px-1.5 hover:bg-ink/10"
        >
          <Dices className="size-4" />
        </button>
      </div>
      {returnable && <p className="mt-1.5 text-xs text-stamp">{t('memo.unsavedWarning')}</p>}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          className="rounded border border-ink/30 px-3 py-1 text-sm whitespace-nowrap hover:bg-ink/5"
        >
          {t(returnable || returning ? 'memo.startNew' : 'memo.close')}
        </button>
        {returnable && (
          <button type="button" onClick={() => close(null)} className="text-xs underline opacity-75">
            {t('memo.back')}
          </button>
        )}
      </div>
    </form>
  )

  return (
    <Sheet rotate={-2}>
      <div className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-3 bg-yellow-200/70" />
      <h2 className="mb-2 font-hand text-lg font-bold underline decoration-stamp decoration-2">
        {t('memo.title')}
      </h2>
      {returning ? (
        <>
          <p className="font-hand leading-7">{t('memo.welcomeBack')}</p>
          <button
            type="button"
            onClick={() => continueLatest(latest.id)}
            className="mt-1 rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('memo.continue')}
          </button>
          <p className="mt-1 text-xs leading-5 opacity-75">
            {latest.companyName} · {formatDate(dayToDate(latest.day))}
            <br />
            {t('memo.savedAt', { time: formatRealTime(latest.savedAt) })}
          </p>
          <div className="mt-3 border-t border-dashed border-ink/30 pt-2">
            <p className="font-hand text-sm">{t('memo.orNew')}</p>
            {newGameForm}
          </div>
        </>
      ) : (
        <>
          <div className="font-hand">
            <p className="leading-7">{t('memo.body', { money: formatMoney(BALANCING.startMoney) })}</p>
            {!returnable && <p className="mt-2 leading-7">{t('memo.body2')}</p>}
          </div>
          {newGameForm}
        </>
      )}
      {hasSaves && (
        <button
          type="button"
          onClick={() => openApp('saves')}
          className="mt-2 block text-xs underline opacity-75"
        >
          {t('memo.allSaves')}
        </button>
      )}
      <p className="mt-2 font-hand text-xs opacity-60">{t('memo.hint')}</p>
    </Sheet>
  )
}

/** Zufälliger Firmenname aus den Vorschlägen (nicht derselbe wie bisher). */
function randomSuggestion(current?: string): string {
  const options = COMPANY_NAME_SUGGESTIONS.filter((n) => n !== current)
  return options[Math.floor(Math.random() * options.length)] ?? COMPANY_NAME_SUGGESTIONS[0]
}

function MonthlyReportSheet({ index }: { index: number }) {
  const { t } = useTranslation()
  const report = useGameStore((s) => s.game.reports[index])
  const close = useUiStore((s) => s.showDocument)
  const pauseOnReport = useSettingsStore((s) => s.pauseOnReport)
  const setSettings = useSettingsStore((s) => s.set)
  if (!report) return null
  const red = report.balance < 0

  return (
    <Sheet rotate={1.2} wide>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('app.title')}</div>
          <h2 className="text-lg leading-tight font-bold">{t('report.title')}</h2>
          <div className="text-sm opacity-75">{formatMonth(report.year, report.month)}</div>
        </div>
        <span className={`stamp mt-1 -rotate-12 text-xs ${red ? 'text-stamp' : 'text-emerald-800'}`}>
          {red ? t('report.stampRed') : t('report.stampOk')}
        </span>
      </div>

      <div className="mt-3">
        <LedgerTable ledger={report.ledger} variant="paper" />
      </div>

      <div className="mt-3 flex justify-between border-t-2 border-ink/40 pt-1.5 text-sm font-semibold">
        <span>{t('report.balance')}</span>
        <span className={`tabular-nums ${red ? 'text-stamp' : ''}`}>{formatMoney(report.balance)}</span>
      </div>

      {(
        [
          ['report.customers', report.customers],
          ['report.homeCustomers', report.homeCustomers],
        ] as const
      )
        .filter(([, seg]) => seg.total + seg.lost >= 1)
        .map(([key, seg]) => (
          <div key={key} className="mt-2 text-sm">
            <div className="flex justify-between">
              <span>{t(key)}</span>
              <span className="tabular-nums">
                {formatNumber(seg.total)} (+{formatNumber(seg.gained)} / −{formatNumber(seg.lost)})
              </span>
            </div>
            {seg.satisfaction !== null && (
              <div className="flex justify-between">
                <span>{t('report.satisfaction')}</span>
                <span className="tabular-nums">{formatPercent(seg.satisfaction)}</span>
              </div>
            )}
          </div>
        ))}

      {report.monthsInRed > 0 && (
        <p className="mt-2 font-hand text-sm leading-6 text-stamp">
          {t('report.warning', { months: report.monthsInRed, max: BALANCING.bankruptcyMonthsInRed })}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs opacity-75">
          <input
            type="checkbox"
            checked={pauseOnReport}
            onChange={(e) => setSettings({ pauseOnReport: e.target.checked })}
          />
          {t('report.pauseOnReport')}
        </label>
        <button
          type="button"
          onClick={() => close(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('report.file')}
        </button>
      </div>
    </Sheet>
  )
}

function GameOverSheet() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const showDocument = useUiStore((s) => s.showDocument)
  return (
    <Sheet rotate={-1} wide>
      <h2 className="text-xl font-bold">{t('gameOver.title')}</h2>
      <p className="mt-2 text-sm leading-6">
        {t('gameOver.body', { months: BALANCING.bankruptcyMonthsInRed })}
      </p>
      <p className="mt-2 text-xs opacity-70">
        {t('gameOver.stats', { date: formatDate(dayToDate(game.day)), months: game.reports.length })}
      </p>
      <div className="mt-3 flex items-center justify-between">
        <span className="stamp -rotate-6 text-lg text-stamp">{t('gameOver.stamp')}</span>
        <button
          type="button"
          onClick={() => showDocument({ kind: 'welcome', returnable: false })}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('gameOver.newGame')}
        </button>
      </div>
    </Sheet>
  )
}
