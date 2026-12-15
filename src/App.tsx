import { GlobePlaceholder } from './globe/GlobePlaceholder'
import { useGameHotkeys, useGameLoop } from './store/useGameLoop'
import { WelcomeMemo } from './ui/paper/WelcomeMemo'
import { TopBar } from './ui/tablet/TopBar'

export default function App() {
  useGameLoop()
  useGameHotkeys()

  return (
    <div className="relative h-full w-full select-none">
      {/* Ebene 1: Planet */}
      <GlobePlaceholder />

      {/* Ebene 2: UI-Overlay (Tablet + Papier) */}
      <div className="pointer-events-none absolute inset-0 flex flex-col p-4">
        <TopBar />
        <div className="mt-6 flex justify-end">
          <WelcomeMemo />
        </div>
      </div>
    </div>
  )
}
