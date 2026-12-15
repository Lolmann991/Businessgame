import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsStore {
  /** Monatsbericht nach jedem Abschluss automatisch als Papier anzeigen */
  showReports: boolean
  /** Spiel anhalten, wenn ein Monatsbericht erscheint */
  pauseOnReport: boolean
  set: (patch: Partial<Pick<SettingsStore, 'showReports' | 'pauseOnReport'>>) => void
}

/** Einstellungen, gespeichert im localStorage (siehe Technik-Konzept, Abschnitt 5). */
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      showReports: true,
      pauseOnReport: false,
      set: (patch) => set(patch),
    }),
    { name: 'bussinessgame-settings', version: 1 },
  ),
)
