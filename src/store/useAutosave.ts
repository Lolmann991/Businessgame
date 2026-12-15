import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useGameStore } from './gameStore'
import { addPlayTime, useSaveStore } from './saveStore'
import { useSettingsStore } from './settingsStore'
import { useUiStore } from './uiStore'

/** Spielzeit wird in diesem Takt gezählt (nur bei sichtbarem Tab und laufendem Spiel) */
const PLAY_TICK_MS = 1000

function canAutosave(): boolean {
  const { game } = useGameStore.getState()
  return (
    useSettingsStore.getState().autosave &&
    useSaveStore.getState().gameId !== null &&
    game.status === 'running' &&
    game.day > 0
  )
}

/**
 * Spielstände: Liste beim Start laden, Spielzeit zählen, automatisch speichern
 * (nach jedem Monatsabschluss und beim Verlassen/Verstecken des Tabs), Strg+S = sofort speichern.
 */
export function useAutosave(): void {
  const { t } = useTranslation()

  useEffect(() => {
    void useSaveStore.getState().init()
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && useSaveStore.getState().gameId) addPlayTime(PLAY_TICK_MS)
    }, PLAY_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const unsubscribe = useGameStore.subscribe((s, prev) => {
      if (s.game.reports.length > prev.game.reports.length && canAutosave())
        void useSaveStore.getState().autosave()
    })
    const onHide = () => {
      if (document.visibilityState === 'hidden' && canAutosave()) void useSaveStore.getState().autosave()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return
      e.preventDefault()
      void useSaveStore
        .getState()
        .autosave()
        .then((r) => {
          const ui = useUiStore.getState()
          if (r.ok) ui.showToast('success', t('saves.quickSaved'))
          else ui.showToast('error', t(`saves.error.${r.error}`))
        })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [t])
}
