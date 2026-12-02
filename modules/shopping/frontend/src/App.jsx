import React, { useState } from 'react';
import CataloguePage from './components/CataloguePage.jsx';

/**
 * App root (standalone catalogue, port 3002).
 *
 * Inside the integrated Kiroween app (web/), CataloguePage is rendered with
 * its own hand-off callbacks. Here, "Try it on" and "Shop this look" open the
 * integrated app at the right step for the chosen costume.
 */
const APP_URL = (import.meta.env?.VITE_KIROWEEN_APP_URL ?? 'http://localhost:5180').replace(/\/$/, '');
const LS_KEY = 'kiroween_catalogue_selected';

function openInApp(step, costume) {
  window.open(`${APP_URL}/#/${step}?costume=${encodeURIComponent(costume.id)}`, '_blank', 'noopener');
}

export default function App() {
  const [selectedId, setSelectedId] = useState(() => {
    try { return localStorage.getItem(LS_KEY); } catch { return null; }
  });

  const select = (costume) => {
    const next = costume.id === selectedId ? null : costume.id;
    setSelectedId(next);
    try { next ? localStorage.setItem(LS_KEY, next) : localStorage.removeItem(LS_KEY); } catch { /* private mode */ }
  };

  return (
    <div className="shop-app">
      <header className="shop-header">
        <h1 className="shop-header__title">🎃 Kiroween</h1>
        <p className="shop-header__subtitle">Find your perfect Halloween costume</p>
      </header>
      <main className="shop-main">
        <CataloguePage
          selectedId={selectedId}
          onSelect={select}
          onTryOn={(c) => openInApp('tryon', c)}
          onShop={(c) => openInApp('products', c)}
        />
      </main>
      <footer className="shop-footer">
        <p>© Kiroween – Costume catalogue</p>
      </footer>
    </div>
  );
}
