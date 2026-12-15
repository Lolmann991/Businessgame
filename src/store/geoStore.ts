import { create } from 'zustand'
import type { GeoData } from '../globe/geoData'
import { loadGeoData } from '../globe/geoData'
import { useGameStore } from './gameStore'

interface GeoStore {
  data: GeoData | null
  error: string | null
  load: () => void
}

export const useGeoStore = create<GeoStore>()((set, get) => ({
  data: null,
  error: null,
  load: () => {
    if (get().data) return
    loadGeoData()
      .then((data) => {
        set({ data, error: null })
        useGameStore.getState().setWorld({ cities: data.cities })
      })
      .catch((e: unknown) => set({ error: e instanceof Error ? e.message : String(e) }))
  },
}))
