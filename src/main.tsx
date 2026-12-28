import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installAudioUnlock } from './features/player/audio'
import { initSession } from './state/session'
import './styles/index.css'

initSession()
installAudioUnlock()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
