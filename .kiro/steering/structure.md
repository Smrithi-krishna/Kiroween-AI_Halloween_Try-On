---
inclusion: always
---

# Project Structure

```text
kiroween-project/
├── web/                          Integrated website (journey shell)
│   └── src/
│       ├── lib/                  router (hash), journey state, theme, steps
│       ├── components/           NavBar, Scenery, StepLayout
│       ├── pages/                HomePage, CatalogueStep, TryOnStep, ProductsStep, BudgetStep
│       └── styles/               theme.css (tokens), app.css, budget-plan.css
├── modules/
│   ├── shopping/                 Person 2A: costume catalogue
│   │   ├── assets/catalogue.json costume data (single source of truth)
│   │   ├── backend/              Flask: app.py, routes/, services/
│   │   ├── frontend/             CataloguePage, CostumeCard, CostumeDetails, CostumeArt
│   │   ├── tests/
│   │   └── products/             Person 2B: FastAPI backend, React frontend, tests
│   ├── tryon/                    Person 1: FastAPI backend, React frontend, tests
│   │   └── frontend/public/      costume photos (/costumes) and MediaPipe WASM (/wasm)
│   └── budget/                   Person 3: Flask backend, React frontend, tests
├── design-reference/             dark-mode/ and light-mode/ UI reference images
├── start-dev.ps1                 starts all servers
└── README.md                     setup, architecture, data contracts
```

## Data contracts between modules

- **Costume** (catalogue entry): `{id, name, aesthetic, description, image, tryon_id, highlights, components: [{id, name, type, search_keywords}]}`. Products accepts it unchanged (`id` is an alias for `costume_id`).
- **Try-On** links through `tryon_id`, which must match a try-on costume id.
- **Products → Budget**: `budget_handoff` from `POST /api/products/search` is passed as `components` to `POST /api/budget/plan`. Only close substitutes are offered.
- Errors are JSON: `{ "error": "..." }`.

## Conventions

- Keep each module's backend, tests and standalone frontend working independently. Integrate through optional props such as `embedded`, `initialCostumeId`, `onCostumeChange`, `onResults` and `initialItems`.
- Python tests live in each module's `tests/` folder (products: `backend/tests/`). Run them from that module's root.
- Theme work goes through design tokens rather than per-component colour overrides.
- Detailed docs: #[[file:README.md]]
