import React, { useState } from 'react'
import { STEPS } from '../lib/steps'
import { href } from '../lib/router'
import { useJourney } from '../lib/journey'

function stepDone(step, { costume, productsResult, visited }) {
  if (step.id === 'catalogue') return !!costume
  if (step.id === 'products') return !!productsResult
  return visited.includes(step.id) && !!costume
}

export default function NavBar({ currentPath, theme, onToggleTheme }) {
  const journey = useJourney()
  const { costume, selectCostume } = journey
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="kw-nav">
      <div className="kw-nav__inner">
        <a className="kw-brand" href={href('/')} aria-label="Kiroween home">
          <span className="kw-brand__icon" aria-hidden="true">🎃</span>
          <span className="kw-brand__name">Kiroween</span>
        </a>

        <nav className={`kw-steps ${menuOpen ? 'kw-steps--open' : ''}`} aria-label="Costume journey">
          <ol>
            {STEPS.map((s) => {
              const active = currentPath === s.path
              const done = stepDone(s, journey)
              return (
                <li key={s.id}>
                  <a
                    href={href(s.path)}
                    className={`kw-step ${active ? 'kw-step--active' : ''} ${done ? 'kw-step--done' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="kw-step__n" aria-hidden="true">{done && !active ? '✓' : s.n}</span>
                    <span className="kw-step__label">{s.label}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="kw-nav__tools">
          {costume && (
            <div className="kw-selected" title={`Selected costume: ${costume.name}`}>
              {costume.image
                ? <img src={costume.image} alt="" className="kw-selected__thumb" />
                : <span className="kw-selected__thumb kw-selected__thumb--icon" aria-hidden="true">🦇</span>}
              <span className="kw-selected__text">
                <span className="kw-selected__label">Your costume</span>
                <span className="kw-selected__name">{costume.name}</span>
              </span>
              <button
                type="button"
                className="kw-selected__clear"
                onClick={() => selectCostume(null)}
                aria-label={`Clear selected costume ${costume.name}`}
              >
                ✕
              </button>
            </div>
          )}

          <button
            type="button"
            className="kw-theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light (golden hour)' : 'dark (purple dusk)'} theme`}
          >
            <span className="kw-theme-toggle__track" aria-hidden="true">
              <span className="kw-theme-toggle__thumb">{theme === 'dark' ? '🌙' : '☀️'}</span>
            </span>
          </button>

          <button
            type="button"
            className="kw-menu-btn"
            aria-expanded={menuOpen}
            aria-label="Toggle journey menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  )
}
