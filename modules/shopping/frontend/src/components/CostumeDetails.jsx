import React, { useEffect, useRef } from 'react';
import CostumeArt from './CostumeArt.jsx';
import { AESTHETIC_LABELS } from './constants.js';

/**
 * CostumeDetails
 * --------------
 * Modal dialog with the full costume description and component breakdown.
 *
 * Props: costume, isSelected, actions (from CostumeCard), onClose
 */
export default function CostumeDetails({ costume, isSelected, actions, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && dialogRef.current) {
        // Keep focus inside the dialog
        const focusable = dialogRef.current.querySelectorAll('button, a[href]');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="shop-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="shop-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`details-${costume.id}`}
        ref={dialogRef}
      >
        <button ref={closeRef} type="button" className="shop-modal__close" onClick={onClose} aria-label="Close details">
          ✕
        </button>

        <div className="shop-modal__layout">
          <CostumeArt costume={costume} size="detail" />

          <div className="shop-modal__body">
            <span className={`shop-badge shop-badge--${costume.aesthetic}`}>
              {AESTHETIC_LABELS[costume.aesthetic] ?? costume.aesthetic}
            </span>
            <h2 className="shop-modal__title" id={`details-${costume.id}`}>{costume.name}</h2>
            <p className="shop-modal__desc">{costume.description}</p>

            <ul className="shop-highlights" aria-label="Highlights">
              {costume.highlights?.map((h) => <li key={h} className="shop-highlight">{h}</li>)}
              <li className={`shop-highlight ${costume.tryon_id ? 'shop-highlight--ok' : 'shop-highlight--off'}`}>
                {costume.tryon_id ? '✦ AI try-on available' : 'No AI try-on yet'}
              </li>
            </ul>

            <h3 className="shop-modal__subtitle">Component breakdown</h3>
            <table className="shop-breakdown">
              <thead>
                <tr><th scope="col">Piece</th><th scope="col">Type</th><th scope="col">Search terms</th></tr>
              </thead>
              <tbody>
                {costume.components.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.name}</th>
                    <td><span className="shop-component-chip__type">{c.type}</span></td>
                    <td className="shop-breakdown__keywords">{c.search_keywords.slice(0, 3).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="shop-actions shop-actions--modal">
              {actions(isSelected, onClose)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
