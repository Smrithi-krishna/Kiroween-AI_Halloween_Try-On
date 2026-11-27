import React from 'react';

export default function ShoppingChecklist({ items, sym }) {
  const toBuy  = items.filter(i => i.selected && !i.owned);
  const owned  = items.filter(i => i.owned);
  const total  = toBuy.reduce((s, i) => s + i.price, 0);

  return (
    <section className="bd-card bd-checklist">
      <h2 className="bd-card__title">
        <span className="bd-card__title-icon">🛒</span> Shopping Checklist
      </h2>

      {toBuy.length === 0 ? (
        <div className="bd-empty">
          <p className="bd-empty__text">No items selected for purchase yet.</p>
        </div>
      ) : (
        <>
          <ul className="bd-checklist-list">
            {toBuy.map(item => (
              <li key={item.id} className="bd-checklist-item">
                <span className="bd-checklist-item__icon">{item.icon}</span>
                <span className="bd-checklist-item__name">{item.name}</span>
                <span className="bd-checklist-item__cat">{item.category}</span>
                <span className="bd-checklist-item__price">{sym}{item.price.toLocaleString()}</span>
              </li>
            ))}
          </ul>
          <div className="bd-checklist-total">
            <span>Total to spend</span>
            <strong>{sym}{total.toLocaleString()}</strong>
          </div>
        </>
      )}

      {/* Owned items summary */}
      {owned.length > 0 && (
        <div className="bd-checklist-owned">
          <p className="bd-checklist-owned__title">Already owned ({owned.length} items)</p>
          <ul className="bd-checklist-owned__list">
            {owned.map(item => (
              <li key={item.id} className="bd-checklist-owned__item">
                {item.icon} {item.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
