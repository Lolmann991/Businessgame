import { create } from 'zustand'

export type Selection =
  { kind: 'city'; id: number } | { kind: 'state'; id: string } | { kind: 'country'; id: string } | null

/** Tablet-Apps (siehe konzept/02-spielfunktionen.md, Abschnitt 11). */
export const APP_IDS = [
  'network',
  'tariffs',
  'finance',
  'customers',
  'marketing',
  'research',
  'partners',
  'abroad',
  'messages',
] as const
export type AppId = (typeof APP_IDS)[number]

/** Papier-Dokument, das gerade auf dem „Schreibtisch“ liegt. */
export type PaperDocument =
  { kind: 'welcome' } | { kind: 'report'; index: number } | { kind: 'gameOver' } | null

interface UiStore {
  selection: Selection
  select: (selection: Selection) => void
  openApp: AppId | null
  setOpenApp: (app: AppId | null) => void
  toggleApp: (app: AppId) => void
  document: PaperDocument
  showDocument: (doc: PaperDocument) => void
  /** Höchste gelesene Nachrichten-ID, für das Badge an der Nachrichten-App */
  lastReadMessageId: number
  markMessagesRead: (id: number) => void
}

export const useUiStore = create<UiStore>()((set) => ({
  selection: null,
  select: (selection) => set({ selection }),
  openApp: null,
  setOpenApp: (openApp) => set({ openApp }),
  toggleApp: (app) => set((s) => ({ openApp: s.openApp === app ? null : app })),
  document: { kind: 'welcome' },
  showDocument: (document) => set({ document }),
  lastReadMessageId: 0,
  markMessagesRead: (id) => set((s) => ({ lastReadMessageId: Math.max(s.lastReadMessageId, id) })),
}))
