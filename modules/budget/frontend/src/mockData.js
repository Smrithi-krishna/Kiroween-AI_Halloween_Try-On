/**
 * mockData.js
 * -----------
 * Fallback data used when the budget backend (port 5003) is unreachable.
 * Mirrors the exact shape returned by POST /api/budget/plan.
 */

// ── Mock request components (what we would have sent) ─────────────────────

export const MOCK_COMPONENTS = [
  {
    component_id: 'vampire_cape',
    options: [
      { title: 'Satin Vampire Cape',   price: 18.99, similarity_score: 0.92,
        currency: 'USD', store: 'Amazon',   image: 'https://placehold.co/80x80?text=Cape',   url: '#' },
      { title: 'Budget Dracula Cape',  price: 11.49, similarity_score: 0.65,
        currency: 'USD', store: 'Meesho',   image: 'https://placehold.co/80x80?text=Cape2',  url: '#' },
    ],
  },
  {
    component_id: 'vampire_top',
    options: [
      { title: 'Gothic Ruffled Shirt', price: 24.50, similarity_score: 0.88,
        currency: 'USD', store: 'Amazon',   image: 'https://placehold.co/80x80?text=Shirt',  url: '#' },
      { title: 'Plain Dark Shirt',     price: 9.99,  similarity_score: 0.55,
        currency: 'USD', store: 'Flipkart', image: 'https://placehold.co/80x80?text=Shirt2', url: '#' },
    ],
  },
  {
    component_id: 'vampire_accessory',
    options: [
      { title: 'Fangs & Medallion Set', price: 9.99, similarity_score: 0.75,
        currency: 'USD', store: 'Amazon',   image: 'https://placehold.co/80x80?text=Acc',    url: '#' },
    ],
  },
];

// ── Mock /api/budget/plan response ────────────────────────────────────────

export const MOCK_PLAN_RESPONSE = {
  within_budget: true,
  total_cost: 53.48,
  outfit: [
    { component_id: 'vampire_cape',      title: 'Satin Vampire Cape',    price: 18.99,
      similarity_score: 0.92, currency: 'USD', store: 'Amazon',
      image: 'https://placehold.co/80x80?text=Cape',  url: '#' },
    { component_id: 'vampire_top',       title: 'Gothic Ruffled Shirt',  price: 24.50,
      similarity_score: 0.88, currency: 'USD', store: 'Amazon',
      image: 'https://placehold.co/80x80?text=Shirt', url: '#' },
    { component_id: 'vampire_accessory', title: 'Fangs & Medallion Set', price: 9.99,
      similarity_score: 0.75, currency: 'USD', store: 'Amazon',
      image: 'https://placehold.co/80x80?text=Acc',   url: '#' },
  ],
  alternatives: [
    { component_id: 'vampire_cape', title: 'Budget Dracula Cape', price: 11.49,
      similarity_score: 0.65, currency: 'USD', store: 'Meesho',
      image: 'https://placehold.co/80x80?text=Cape2', url: '#' },
    { component_id: 'vampire_top',  title: 'Plain Dark Shirt',    price: 9.99,
      similarity_score: 0.55, currency: 'USD', store: 'Flipkart',
      image: 'https://placehold.co/80x80?text=Shirt2', url: '#' },
  ],
  alternative_costumes: [
    {
      id: 'witch', name: 'Shadow Witch', aesthetic: 'gothic',
      estimated_cost: 35.00, within_budget: true,
      similarity_score: 0.5, combined_score: 0.75,
      components: [
        { id: 'witch_hat',       name: 'Witch Hat',   type: 'hat' },
        { id: 'witch_cape',      name: 'Witch Cloak', type: 'cape' },
        { id: 'witch_accessory', name: 'Witch Broom', type: 'accessory' },
      ],
    },
    {
      id: 'dark_fairy', name: 'Dark Fairy', aesthetic: 'gothic',
      estimated_cost: 68.00, within_budget: false,
      similarity_score: 0.4, combined_score: 0.49,
      components: [
        { id: 'dark_fairy_hat',       name: 'Thorn Crown',    type: 'hat' },
        { id: 'dark_fairy_top',       name: 'Torn Bodice',    type: 'top' },
        { id: 'dark_fairy_cape',      name: 'Dark Wings',     type: 'cape' },
        { id: 'dark_fairy_accessory', name: 'Lantern',        type: 'accessory' },
      ],
    },
  ],
  owned_analysis: null,
};

// ── Preset "I already own" suggestions shown in the checklist ─────────────

export const OWNED_ITEM_SUGGESTIONS = [
  'black dress',
  'old cloak',
  'vampire fangs',
  'witch hat',
  'skull mask',
  'dark wings',
  'wizard staff',
];
