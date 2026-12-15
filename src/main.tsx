import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n'
import './index.css'
import App from './App'
import { useGameStore } from './store/gameStore'
import { useUiStore } from './store/uiStore'

// Nur im Entwicklungsmodus: Stores für Tests und Debugging erreichbar machen (window.__stores)
if (import.meta.env.DEV) {
  Object.assign(window, { __stores: { game: useGameStore, ui: useUiStore } })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
