import { create } from 'zustand'

export type Selection =
  { kind: 'city'; id: number } | { kind: 'state'; id: string } | { kind: 'country'; id: string } | null

interface UiStore {
  selection: Selection
  select: (selection: Selection) => void
}

export const useUiStore = create<UiStore>()((set) => ({
  selection: null,
  select: (selection) => set({ selection }),
}))
