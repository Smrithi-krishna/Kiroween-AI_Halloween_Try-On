# Kiroween – Halloween Costume Studio

**Live Demo:** https://kiroween-project-mvlbfxid1-smrithi-krishna-s-projects.vercel.app/

One website that takes you from choosing a costume to buying it within budget:

**Costume Catalogue → AI Virtual Try-On → Product Discovery & Price Comparison → Budget Optimisation**

| Step | Module | Owner | Backend |
|---|---|---|---|
| 1. Catalogue | `modules/shopping/` (assets, backend, frontend) | Person 2A | Flask · port 5002 |
| 2. AI Try-On | `modules/tryon/` | Person 1 | FastAPI · port 8000 |
| 3. Products & price comparison | `modules/shopping/products/` | Person 2B | FastAPI · port 8002 |
| 4. Budget | `modules/budget/` | Person 3 | Flask · port 5003 |
| **Website** | `web/` | integration | Vite dev server · **port 5180** |

Each module keeps its own backend, tests and standalone frontend. The website in `web/` imports the modules' existing React pages and components directly, so no feature exists twice, and proxies `/api/*` to the four backends.

---

## Run it

Requirements: Python 3.11+ and Node 18+.

```powershell
# one-time setup
python -m pip install -r modules/tryon/backend/requirements.txt
python -m pip install -r modules/shopping/products/backend/requirements.txt
python -m pip install "flask>=3.0,<4.0" "flask-cors>=4.0,<5.0"   # catalogue + budget
cd modules/tryon/frontend; npm install; cd ../../..                # MediaPipe for live AR
cd web; npm install; cd ..

# start everything (opens one window per server)
./start-dev.ps1
```

Then open **http://localhost:5180**.

<details>
<summary>Manual start (any OS)</summary>

```bash
cd modules/shopping && python -m backend.app                                # :5002 catalogue
cd modules/budget && python -m backend.app                                  # :5003 budget
cd modules/shopping/products/backend && python -m uvicorn main:app --port 8002
cd modules/tryon/backend && python -m uvicorn main:app --port 8000          # needs .env for AI photo edits
cd web && npm run dev                                                       # :5180 website
```
</details>

The AI photo transformation needs Cloudflare credentials in `modules/tryon/backend/.env` (Workers AI Free plan only; see `modules/tryon/README.md`). Everything else, including live webcam AR, works without any keys.

---

## How the modules connect

```
Catalogue (2A) ──costume──▶ Try-On (1)            tryon_id preselects the look;
      │                        │                  choosing another look updates the costume
      └──────costume───────────┴──▶ Products (2B)  POST /api/products/search with the costume's components
                                        │
                                 budget_handoff ──▶ Budget (3)  POST /api/budget/plan
```

- **Catalogue → everything.** A costume is a catalogue entry: `{id, name, aesthetic, description, image, tryon_id, highlights, components:[{id, name, type, search_keywords}]}`. Selecting one stores it in the journey state (`web/src/lib/journey.jsx`), which is kept in `localStorage` so it survives navigation and reloads. The nav bar shows the selection.
- **Try-On.** `TryOnPage` gets `initialCostumeId = costume.tryon_id`. 8 of the 15 costumes have an AI look. Picking another look inside Try-On switches the journey's costume to the matching catalogue entry.
- **Products.** `ProductsPage` gets the selected costume. The catalogue entry is accepted unchanged, and a test checks this. Results, including `budget_handoff`, are kept in `sessionStorage`.
- **Budget.** The website calls Person 3's `fetchPlan` with:
  - `components`: 2B's `budget_handoff`, minus pieces the user owns
  - `budget` (₹)
  - `costume_id`
  - `costumes`: the full catalogue
  - `products`: handoffs for every costume, so the alternative-costume ranking uses real prices

  The response is shown with Person 3's `BudgetIndicator`, `OutfitSummary` and `AlternativeLooks`. Their outfit planner then opens pre-filled with the optimised outfit. "Choose this look" on an alternative jumps back to step 3 with that costume.
- **Deep links.** `#/tryon?costume=<id>` and `#/products?costume=<id>` select a costume on arrival. The standalone catalogue app uses these links.

### Data honesty

No verified free API returns Indian costume listings, so product prices and links come from Person 2B's clearly labelled sample provider:
- Responses carry `is_live: false`.
- Cards show "Sample" and "Sample price".
- Links say "Search on …" and open merchant search pages.
- The budget step marks its links as searches too.

If the budget backend is offline, the website shows an error. It does not show Person 3's demo plan, which is in USD and for a different costume.

---

## Design

The theme follows `design-reference/` and has a toggle in the nav bar, saved per browser. A `?theme=light|dark` link parameter overrides it.

- **Dark, "purple dusk"** (dark-mode references): an indigo-to-plum night sky with grain, a glowing moon, cobweb corners, drifting bats and a graveyard and haunted-house skyline. Cards are translucent purple glass with white text, and display headings use a hand-lettered font (Mystery Quest).
- **Light, "golden hour"** (light-mode references): an amber-gold radial glow with black silhouettes, branches with hanging jack-o'-lanterns and a crescent moon. Cards are solid black with white text, display headings are condensed gothic (Pirata One), and taglines and pills use a typewriter font (Special Elite).

Shared building blocks: Cinzel for headings, Raleway for body text, pill navigation and buttons, rounded cards, and loading, empty, error and success banners. The layout is responsive (mobile menu, stacked budget layout) and respects `prefers-reduced-motion`.

Theme tokens live in `web/src/styles/theme.css`. They are mapped onto each module's existing tokens (`--color-*` for try-on and products, `--kw-*` fallbacks for the catalogue, `--bd-*` for the budget planner), so the modules' own CSS themes without being rewritten.

---

## Tests

```powershell
python -m pytest modules/tryon/tests -q                     # 24
python -m pytest modules/shopping/products/backend -q       # 37
cd modules/shopping; python -m pytest tests -q; cd ../..    # 22 (catalogue)
cd modules/budget;   python -m pytest tests -q; cd ../..    # 90
```

Run the suites separately: the try-on and products backends both use top-level `main`, `routes` and `services` modules.

Builds: `npm run build` in `web/`, `modules/tryon/frontend`, `modules/shopping/products/frontend`, `modules/budget/frontend` and `modules/shopping/frontend`.
