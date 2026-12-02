import React, { useEffect } from 'react'
import NavBar from './components/NavBar'
import Scenery from './components/Scenery'
import HomePage from './pages/HomePage'
import CatalogueStep from './pages/CatalogueStep'
import TryOnStep from './pages/TryOnStep'
import ProductsStep from './pages/ProductsStep'
import BudgetStep from './pages/BudgetStep'
import { useRoute } from './lib/router'
import { useTheme } from './lib/theme'
import { useJourney } from './lib/journey'
import { stepByPath } from './lib/steps'

const PAGES = {
  '/': HomePage,
  '/catalogue': CatalogueStep,
  '/tryon': TryOnStep,
  '/products': ProductsStep,
  '/budget': BudgetStep,
}

export default function App() {
  const { path, query } = useRoute()
  const { theme, toggle } = useTheme()
  const { catalogue, selectById, costume } = useJourney()

  // Deep links from the standalone module apps: #/products?costume=vampire
  useEffect(() => {
    if (query.costume && catalogue && query.costume !== costume?.id) selectById(query.costume)
  }, [query.costume, catalogue, costume, selectById])

  useEffect(() => {
    const step = stepByPath(path)
    document.title = step ? `${step.title} · Kiroween` : 'Kiroween – Halloween Costume Studio'
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' })
  }, [path])

  const Page = PAGES[path] ?? NotFound

  return (
    <div className="kw-app">
      <a className="kw-skip" href="#main">Skip to content</a>
      <Scenery />
      <NavBar currentPath={path} theme={theme} onToggleTheme={toggle} />
      <main id="main" className="kw-main" key={path}>
        <Page />
      </main>
      <footer className="kw-footer">
        <p>Kiroween · Costume catalogue · AI try-on · Product discovery · Budget optimiser</p>
        <p className="kw-footer__fine">Product prices and links are labelled sample data unless marked live. Prices in ₹ INR.</p>
      </footer>
    </div>
  )
}

function NotFound() {
  return (
    <div className="kw-page">
      <div className="kw-card kw-empty">
        <span className="kw-empty__icon" aria-hidden="true">👻</span>
        <h1 className="kw-empty__title">This page vanished</h1>
        <a className="kw-btn kw-btn--primary" href="#/">Back home</a>
      </div>
    </div>
  )
}
