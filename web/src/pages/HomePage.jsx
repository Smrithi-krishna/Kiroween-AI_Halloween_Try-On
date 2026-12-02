import React from 'react'
import { STEPS } from '../lib/steps'
import { href } from '../lib/router'
import { useJourney } from '../lib/journey'

export default function HomePage() {
  const { costume, catalogue } = useJourney()
  const tryonCount = catalogue?.filter((c) => c.tryon_id).length

  return (
    <div className="kw-page anim-fade-up">
      <section className="kw-hero kw-hero--home">
        <p className="kw-kicker">Halloween costume studio</p>
        <h1 className="kw-title kw-title--xl">Kiroween</h1>
        <p className="kw-pill">Spooky looks · Smart spending</p>
        <p className="kw-lead">
          Pick a costume, see it on yourself with AI, find every piece across Indian
          merchants and fit the whole outfit to your budget.
        </p>
        <div className="kw-hero__actions">
          {costume ? (
            <>
              <a className="kw-btn kw-btn--primary kw-btn--lg" href={href('/products')}>
                Continue with {costume.name} →
              </a>
              <a className="kw-btn kw-btn--ghost kw-btn--lg" href={href('/catalogue')}>Change costume</a>
            </>
          ) : (
            <>
              <a className="kw-btn kw-btn--primary kw-btn--lg" href={href('/catalogue')}>Explore costumes →</a>
              <a className="kw-btn kw-btn--ghost kw-btn--lg" href={href('/tryon')}>Try a look on</a>
            </>
          )}
        </div>
      </section>

      <section className="kw-journey" aria-label="How it works">
        <h2 className="kw-section-title">Your journey</h2>
        <ol className="kw-journey__grid">
          {STEPS.map((s) => (
            <li key={s.id}>
              <a className="kw-card kw-journey__card" href={href(s.path)}>
                <span className="kw-journey__n">{s.n}</span>
                <span className="kw-journey__icon" aria-hidden="true">{s.icon}</span>
                <span className="kw-journey__label">{s.title}</span>
                <span className="kw-journey__blurb">{s.blurb}</span>
              </a>
            </li>
          ))}
        </ol>
        {catalogue && (
          <p className="kw-journey__meta">
            {catalogue.length} costumes · {tryonCount} with AI try-on · prices in ₹ INR
          </p>
        )}
      </section>
    </div>
  )
}
