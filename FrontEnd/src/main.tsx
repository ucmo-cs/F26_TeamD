import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import BankLogo from './BankLogo.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BankLogo className="bank-logo-corner" />
    <App />
  </StrictMode>,
)
