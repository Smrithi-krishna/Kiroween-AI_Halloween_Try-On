import React from 'react'
import { STEPS, stepById } from '../lib/steps'
import { href } from '../lib/router'

/** Page hero + content + previous/next navigation for one journey step. */
export default function StepLayout({ stepId, subtitle, aside, nextLabel, nextDisabled, nextHint, children }) {
  const step = stepById(stepId)
  const idx = STEPS.indexOf(step)
  const prev = STEPS[idx - 1]
  const next = STEPS[idx + 1]

  return (
    <div className="kw-page anim-fade-up">
      <header className="kw-hero kw-hero--step">
        <p className="kw-kicker">Step {step.n} of {STEPS.length}</p>
        <h1 className="kw-title">{step.title}</h1>
        {subtitle && <p className="kw-tagline">{subtitle}</p>}
        {aside}
      </header>

      <div className="kw-page__body">{children}</div>

      <nav className="kw-pager" aria-label="Step navigation">
        {prev ? (
          <a className="kw-btn kw-btn--ghost" href={href(prev.path)}>← {prev.label}</a>
        ) : (
          <a className="kw-btn kw-btn--ghost" href={href('/')}>← Home</a>
        )}
        {next && (
          <div className="kw-pager__next">
            {nextHint && <span className="kw-pager__hint">{nextHint}</span>}
            {nextDisabled ? (
              <span className="kw-btn kw-btn--primary kw-btn--disabled" aria-disabled="true">
                {nextLabel ?? `Next: ${next.label}`} →
              </span>
            ) : (
              <a className="kw-btn kw-btn--primary" href={href(next.path)}>
                {nextLabel ?? `Next: ${next.label}`} →
              </a>
            )}
          </div>
        )}
      </nav>
    </div>
  )
}

/** Card shown when a step needs something the user hasn't chosen yet. */
export function EmptyState({ icon = '🕸', title, children, action }) {
  return (
    <div className="kw-card kw-empty" role="status">
      <span className="kw-empty__icon anim-float" aria-hidden="true">{icon}</span>
      <h2 className="kw-empty__title">{title}</h2>
      {children && <p className="kw-empty__text">{children}</p>}
      {action}
    </div>
  )
}

/** Inline status banner. tone: info | warn | error | success */
export function Banner({ tone = 'info', icon, title, children, action }) {
  return (
    <div className={`kw-banner kw-banner--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {icon && <span className="kw-banner__icon" aria-hidden="true">{icon}</span>}
      <div className="kw-banner__body">
        {title && <strong className="kw-banner__title">{title}</strong>}
        {children && <div className="kw-banner__text">{children}</div>}
      </div>
      {action}
    </div>
  )
}
