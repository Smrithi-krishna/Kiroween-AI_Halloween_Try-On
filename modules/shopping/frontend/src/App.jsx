import React from 'react';
import CataloguePage from './components/CataloguePage.jsx';

/**
 * App root. Currently renders only the CataloguePage.
 * Additional routes (e.g. a cart or checkout view) can be wired in here.
 */
export default function App() {
  return (
    <div className="shop-app">
      <header className="shop-header">
        <h1 className="shop-header__title">🎃 Kiroween</h1>
        <p className="shop-header__subtitle">Find your perfect Halloween costume</p>
      </header>

      <main className="shop-main">
        <CataloguePage />
      </main>

      <footer className="shop-footer">
        <p>© 2024 Kiroween – All rights reserved</p>
      </footer>
    </div>
  );
}
