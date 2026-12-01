import React from 'react';

export default function Header({ onReset }) {
  return (
    <header className="bd-header">
      {/* Hero image — the full banner image sits here, never cropped */}
      <div className="bd-header__hero" role="img" aria-label="Kiroween Budget Planner" />

      {/* Text content overlaid on a fade at the bottom of the hero */}
      <div className="bd-header__overlay">
        <div className="bd-header__text">
          <h1 className="bd-header__title">Halloween Outfit Planner</h1>
          <p className="bd-header__subtitle">
            Create your perfect Halloween look without haunting your wallet.
          </p>
        </div>
        <button className="bd-btn bd-btn--ghost bd-btn--sm bd-header__reset" onClick={onReset}
          title="Reset planner to defaults">
          ↺ Reset
        </button>
      </div>
    </header>
  );
}
