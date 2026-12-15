import { lazy, Suspense, useEffect } from 'react'
import { useGeoStore } from './store/geoStore'
import { useGameHotkeys, useGameLoop } from './store/useGameLoop'
import { Credits } from './ui/common/Credits'
import { WelcomeMemo } from './ui/paper/WelcomeMemo'
import { InfoPanel } from './ui/tablet/InfoPanel'
import { TopBar } from './ui/tablet/TopBar'

// Three.js ist groß: der Globus wird als eigener Chunk nachgeladen
const GlobeScene = lazy(() => import('./globe/GlobeScene'))

export default function App() {
  useGameLoop()
  useGameHotkeys()
  const loadGeo = useGeoStore((s) => s.load)
  useEffect(() => loadGeo(), [loadGeo])

  return (
    <div className="relative h-full w-full select-none">
      {/* Ebene 1: Planet */}
      <Suspense fallback={null}>
        <GlobeScene />
      </Suspense>

      {/* Ebene 2: UI-Overlay (Tablet + Papier) */}
      <div className="pointer-events-none absolute inset-0 flex flex-col p-4">
        <TopBar />
        <div className="mt-6 flex justify-end">
          <WelcomeMemo />
        </div>
        <div className="mt-auto flex items-end justify-between">
          <InfoPanel />
          <Credits />
        </div>
      </div>
    </div>
  )
}
