/** The user journey, in order. */
export const STEPS = [
  { id: 'catalogue', path: '/catalogue', n: 1, label: 'Catalogue', title: 'Costume Catalogue', icon: '📜',
    blurb: 'Browse looks by aesthetic, search pieces and pick your costume.' },
  { id: 'tryon', path: '/tryon', n: 2, label: 'Try-On', title: 'AI Virtual Try-On', icon: '🪄',
    blurb: 'See the look on you: live AR on webcam or an AI photo edit.' },
  { id: 'products', path: '/products', n: 3, label: 'Shop & Compare', title: 'Products & Price Comparison', icon: '🛒',
    blurb: 'Matching products for every piece, merchant prices and cheaper swaps.' },
  { id: 'budget', path: '/budget', n: 4, label: 'Budget', title: 'Budget Optimiser', icon: '🎃',
    blurb: 'Fit the outfit to your budget, skip what you own, track purchases.' },
]

export const stepById = (id) => STEPS.find((s) => s.id === id)
export const stepByPath = (path) => STEPS.find((s) => s.path === path)
