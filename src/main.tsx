import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initWebPlatformPolyfills } from './utils/polyfills'
import { preloadCatalog } from './utils/catalogLoader'

initWebPlatformPolyfills()
void preloadCatalog()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
