import React from 'react';

/**
 * CostumeArt
 * ----------
 * Costume image, or a themed SVG illustration for costumes without a photo.
 * Illustrations are labelled so they are never mistaken for product photos.
 */

const SKY = {
  gothic:  ['#2b1b4d', '#6b2f6f'],
  horror:  ['#1a1a2e', '#4a1f2f'],
  fantasy: ['#16324a', '#4b3a8c'],
  cute:    ['#5b3b7a', '#c0628f'],
};

/* Emblems drawn in a 200×150 box. Stroke/fill colours come from CSS vars. */
const EMBLEMS = {
  witch: (
    <g>
      <path d="M100 22 L132 98 H68 Z" fill="#141018" />
      <rect x="80" y="86" width="40" height="9" rx="2" fill="#f59032" />
      <ellipse cx="100" cy="102" rx="58" ry="10" fill="#141018" />
    </g>
  ),
  ghost: (
    <g>
      <path d="M70 118 V70 a30 30 0 0 1 60 0 V118 l-10-8 -10 8 -10-8 -10 8 -10-8 Z" fill="#f4efe6" />
      <ellipse cx="89" cy="72" rx="5" ry="8" fill="#1a1a2e" />
      <ellipse cx="111" cy="72" rx="5" ry="8" fill="#1a1a2e" />
      <ellipse cx="100" cy="92" rx="6" ry="8" fill="#1a1a2e" />
    </g>
  ),
  skeleton: (
    <g>
      <path d="M100 30 c-28 0 -40 20 -40 40 c0 14 8 22 14 26 v14 h52 v-14 c6-4 14-12 14-26 c0-20 -12-40 -40-40Z" fill="#f4efe6" />
      <circle cx="86" cy="72" r="10" fill="#1a1a2e" />
      <circle cx="114" cy="72" r="10" fill="#1a1a2e" />
      <path d="M100 84 l-6 10 h12 Z" fill="#1a1a2e" />
      <path d="M84 110 v8 M94 110 v8 M106 110 v8 M116 110 v8" stroke="#1a1a2e" strokeWidth="3" />
    </g>
  ),
  pumpkin_knight: (
    <g>
      <ellipse cx="100" cy="82" rx="44" ry="36" fill="#e8600a" />
      <path d="M80 50 Q100 60 120 50 M100 46 v-12" stroke="#4a7a2a" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M78 74 l12 -8 4 12 Z M122 74 l-12 -8 -4 12 Z" fill="#141018" />
      <path d="M74 92 q26 22 52 0 l-8 4 -6-6 -6 6 -6-6 -6 6 -6-6 -6 6 Z" fill="#141018" />
    </g>
  ),
  dark_fairy: (
    <g>
      <path d="M100 82 C70 40 40 50 48 80 C54 98 82 96 100 82 Z" fill="#9d6bc4" opacity="0.85" />
      <path d="M100 82 C130 40 160 50 152 80 C146 98 118 96 100 82 Z" fill="#9d6bc4" opacity="0.85" />
      <path d="M100 84 C82 104 64 120 78 124 C90 126 98 110 100 84 Z" fill="#7b3fa8" />
      <path d="M100 84 C118 104 136 120 122 124 C110 126 102 110 100 84 Z" fill="#7b3fa8" />
      <ellipse cx="100" cy="88" rx="5" ry="22" fill="#141018" />
    </g>
  ),
  candy_witch: (
    <g>
      <circle cx="100" cy="66" r="32" fill="#f7c6dc" />
      <path d="M100 66 m-24 0 a24 24 0 1 0 24-24 a18 18 0 1 0 0 36 a10 10 0 1 0 0-20" fill="none" stroke="#c0628f" strokeWidth="6" />
      <rect x="96" y="98" width="8" height="34" rx="3" fill="#f4efe6" />
    </g>
  ),
  eldritch_mage: (
    <g>
      <rect x="96" y="56" width="8" height="74" rx="3" fill="#7a5a3a" />
      <circle cx="100" cy="48" r="18" fill="#c4a8e0" />
      <circle cx="100" cy="48" r="9" fill="#f5c842" />
      <path d="M50 40 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3Z M150 78 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2Z" fill="#f5c842" />
    </g>
  ),
  bat: (
    <path d="M100 70 c-10-14 -30-18 -50-10 c10 4 14 12 12 20 c8-6 18-4 22 4 c4-8 10-12 16-12 c6 0 12 4 16 12 c4-8 14-10 22-4 c-2-8 2-16 12-20 c-20-8 -40-4 -50 10Z" fill="#141018" />
  ),
};

export default function CostumeArt({ costume, className = '', size = 'card' }) {
  if (costume.image) {
    return (
      <div className={`shop-art shop-art--${size} ${className}`}>
        <img src={costume.image} alt={costume.name} loading="lazy" className="shop-art__photo" />
      </div>
    );
  }
  const [top, bottom] = SKY[costume.aesthetic] ?? SKY.gothic;
  const gid = `sky-${costume.id}-${size}`;
  return (
    <div className={`shop-art shop-art--${size} ${className}`} role="img" aria-label={`Illustration of ${costume.name}`}>
      <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" className="shop-art__svg" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top} />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
        </defs>
        <rect width="200" height="150" fill={`url(#${gid})`} />
        <circle cx="160" cy="34" r="16" fill="#f5e6a8" opacity="0.85" />
        <g opacity="0.95">{EMBLEMS[costume.id] ?? EMBLEMS.bat}</g>
        <path d="M0 150 V136 q20-8 40 0 t40 0 t40 0 t40 0 t40 0 V150Z" fill="#0d0a12" opacity="0.8" />
      </svg>
      <span className="shop-art__tag">Illustration</span>
    </div>
  );
}
