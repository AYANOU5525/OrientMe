import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConseillersPage } from './pages/ConseillersPage'
import './App.css'

// Point d'entrée séparé (/admin/) : ce code n'est pas inclus dans le site des élèves
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="app-root">
      <ConseillersPage />
    </div>
  </StrictMode>,
)
