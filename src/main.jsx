import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import OfflineGate from './components/OfflineGate'
import Providers from './app/providers'
import { initTheme } from './lib/theme-utils'
import './index.css'

initTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Providers>
      <OfflineGate>
        <App />
      </OfflineGate>
    </Providers>
  </StrictMode>,
)
