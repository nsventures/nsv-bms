import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

import { captureRecoveryFromUrl } from './lib/authRecovery'

// Supabase strips its recovery tokens from the URL as soon as the client
// is created, so read the link before anything touches it.
captureRecoveryFromUrl()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
