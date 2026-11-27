import React, { useState } from 'react';

const CATEGORIES = ['Clothing', 'Accessories', 'Makeup & Extras'];

export default function ShoppingList({
  items, sym,
  onToggleSelected, onToggleOwned, onUpdatePrice,
  onRemove, onAdd, onMarkPurchased,
}) {
  const [editingId,  setEditingId]  = useState(null);
  const [editPrice,  setEditPrice]  = useState('');
  const [showAdd,    setShowAdd]    = useState(false);
  const [newItem,    setNewItem]    = useState({ name: '', category: 'Clothing', price: '', icon: '' });

  function commitEdit(id) {
    const p = parseFloat(editPrice);
    if (!isNaN(p)) onUpdatePrice(id, p);
    setEditingId(null);
  }

  function handleAdd(e) {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.price) return;
    onAdd({ ...newItem, price: parseFloat(newItem.price) });
    setNewItem({ name: '', category: 'Clothing', price: '', icon: '' });
    setShowAdd(false);
  }

  return (
    <section className="bd-card bd-shopping-list">
      <div className="bd-card__header">
        <h2 className="bd-card__title">
          <span className="bd-card__title-icon">🛍️</span> Outfit Items
        </h2>
        <button
          className="bd-btn bd-btn--primary bd-btn--sm"
          onClick={() => setShowAdd(v => !v)}
        >
          {showAdd ? '✕ Cancel' : '+ Add Item'}
        </button>
      </div>

      {/* Add-item form */}
      {showAdd && (
        <form className="bd-add-form" onSubmit={handleAdd}>
          <input className="bd-input" placeholder="Item name" required
            value={newItem.name} onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))} />
          <input className="bd-input" placeholder="Icon (emoji)" maxLength={2}
            value={newItem.icon} onChange={e => setNewItem(p => ({ ...p, icon: e.target.value }))} />
          <select className="bd-select" value={newItem.category}
            onChange={e => setNewItem(p => ({ ...p, category: e.target.value }))}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
          <input className="bd-input" type="number" placeholder="Price" min="0" required
            value={newItem.price} onChange={e => setNewItem(p => ({ ...p, price: e.target.value }))} />
          <button type="submit" className="bd-btn bd-btn--primary bd-btn--sm">Add</button>
        </form>
      )}

      {/* Item groups */}
      {CATEGORIES.map(cat => {
        const group = items.filter(i => i.category === cat);
        if (!group.length) return null;
        return (
          <div key={cat} className="bd-item-group">
            <h3 className="bd-item-group__heading">{cat}</h3>
            <ul className="bd-item-list">
              {group.map(item => (
                <ItemRow
                  key={item.id} item={item} sym={sym}
                  editingId={editingId} editPrice={editPrice}
                  setEditingId={setEditingId} setEditPrice={setEditPrice}
                  commitEdit={commitEdit}
                  onToggleSelected={onToggleSelected}
                  onToggleOwned={onToggleOwned}
                  onRemove={onRemove}
                  onMarkPurchased={onMarkPurchased}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function ItemRow({
  item, sym,
  editingId, editPrice, setEditingId, setEditPrice, commitEdit,
  onToggleSelected, onToggleOwned, onRemove, onMarkPurchased,
}) {
  const isEditing = editingId === item.id;

  let rowMod = '';
  if (item.owned)    rowMod = 'owned';
  else if (item.selected) rowMod = 'selected';

  return (
    <li className={`bd-item bd-item--${rowMod || 'idle'}`}>
      {/* Select checkbox */}
      <input
        type="checkbox"
        className="bd-item__check"
        checked={item.selected && !item.owned}
        disabled={item.owned}
        onChange={() => onToggleSelected(item.id)}
        aria-label={`Select ${item.name}`}
      />

      {/* Icon */}
      <span className="bd-item__icon">{item.icon}</span>

      {/* Name + badges */}
      <div className="bd-item__info">
        <span className="bd-item__name">{item.name}</span>
        {item.owned && <span className="bd-badge bd-badge--owned">Owned</span>}
        {item.selected && !item.owned && <span className="bd-badge bd-badge--buy">To Buy</span>}
      </div>

      {/* Price — editable */}
      <div className="bd-item__price-wrap">
        {isEditing ? (
          <input
            className="bd-input bd-item__price-input"
            type="number" min="0" autoFocus
            value={editPrice}
            onChange={e => setEditPrice(e.target.value)}
            onBlur={() => commitEdit(item.id)}
            onKeyDown={e => e.key === 'Enter' && commitEdit(item.id)}
          />
        ) : (
          <button
            className="bd-item__price"
            onClick={() => { setEditingId(item.id); setEditPrice(String(item.price)); }}
            title="Click to edit price"
          >
            {item.owned ? <s>{sym}{item.price.toLocaleString()}</s> : `${sym}${item.price.toLocaleString()}`}
          </button>
        )}
      </div>

      {/* Actions */}
      <div className="bd-item__actions">
        <button
          className={`bd-icon-btn ${item.owned ? 'bd-icon-btn--active' : ''}`}
          onClick={() => onToggleOwned(item.id)}
          title={item.owned ? 'Mark as needed' : 'Mark as owned'}
        >
          {item.owned ? '✓' : '○'}
        </button>
        {item.selected && !item.owned && (
          <button
            className="bd-icon-btn bd-icon-btn--purchased"
            onClick={() => onMarkPurchased(item.id)}
            title="Mark as purchased"
          >🛒</button>
        )}
        <button
          className="bd-icon-btn bd-icon-btn--remove"
          onClick={() => onRemove(item.id)}
          title="Remove item"
        >✕</button>
      </div>
    </li>
  );
}
