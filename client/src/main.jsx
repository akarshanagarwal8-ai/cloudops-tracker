import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/app/App.jsx'
import '@/styles/tokens.css'
import '@/styles/preview.css'
import '@/styles/app-shell.css'
import '@/styles/dashboard.css'
import '@/styles/incidents.css'
import '@/styles/incident-details.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
