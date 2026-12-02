# Costume Catalogue (Person 2A)

Step 1 of the Kiroween journey: browse costumes by aesthetic, search and filter them, open a costume's details and component breakdown, then select it. Product search and price comparison for the selected costume are handled by Person 2B's module in `products/`.

## Structure

```text
shopping/
├── assets/catalogue.json            15 costumes (data source)
├── backend/
│   ├── app.py                       Flask app, port 5002
│   ├── routes/catalogue.py          /api/shopping endpoints
│   ├── services/catalogue_service.py  load, search, filter, group, facets
│   ├── services/product_provider.py   (original product lookup; superseded by products/)
│   └── requirements.txt
├── frontend/                        React + Vite, port 3002
│   └── src/components/
│       ├── CataloguePage.jsx        search, aesthetic chips, piece filter, AI-try-on toggle, grouping
│       ├── CostumeCard.jsx          image/illustration, description, components, actions
│       ├── CostumeDetails.jsx       details dialog with component breakdown
│       └── CostumeArt.jsx           photo, or a labelled SVG illustration
├── tests/test_catalogue.py          22 tests
└── products/                        Person 2B — product discovery & price comparison
```

## Catalogue data

Each costume has:

| Field | Meaning |
|---|---|
| `id`, `name`, `aesthetic` | as originally defined; aesthetics are gothic, horror, fantasy and cute |
| `description`, `highlights` | text shown on cards and in the details dialog |
| `image` | path under `modules/tryon/frontend/public` (e.g. `/costumes/annabelle.jpg`), or `null` for an illustration |
| `tryon_id` | the AI Try-On costume id, or `null` |
| `components` | `[{id, name, type, search_keywords}]`, unchanged format |

The original 8 costumes are preserved, with descriptions, images and try-on links added. The 7 AI Try-On looks (Annabelle, Demon Nun, Haunted Nurse, Cursed Ghost Girl, Creepy Clown, Possessed Doll and Haunted Bride) were added so every try-on costume can be chosen from the catalogue. Costumes without a photo show an SVG drawing labelled "Illustration".

## API (port 5002)

| Endpoint | Returns |
|---|---|
| `GET /api/shopping/catalogue` | `{aesthetic: [costume, …]}` in display order (original contract) |
| `GET /api/shopping/costumes` | `{costumes, count, facets: {aesthetics, component_types, tryon_available, total}}` |
| `GET /api/shopping/costumes/<id>` | one costume, or 404 |

Both list endpoints accept these filters:

| Filter | Matches |
|---|---|
| `q` | words found in name, description or components (up to 100 characters) |
| `aesthetic` | that aesthetic |
| `type` | costumes containing that component type |
| `tryon=1` | costumes with an AI look |

Invalid filters return `400 {"error": …}`.

## Run

```bash
cd modules/shopping
python -m pip install -r backend/requirements.txt
python -m backend.app            # http://127.0.0.1:5002
python -m pytest tests -v        # 22 tests

cd frontend && npm install && npm run dev   # http://localhost:3002
```

The standalone frontend shares the try-on module's `public/` folder for costume photos. In the integrated website (`web/`, port 5180), `CataloguePage` receives `onSelect`, `onTryOn` and `onShop` callbacks. Standalone, "Try it on" and "Shop this look" open the website at that step for the chosen costume. Set `VITE_KIROWEEN_APP_URL` if the website isn't on `http://localhost:5180`.

`ProductList.jsx`, `ComparisonTable.jsx`, `fetchProducts`/`fetchCheaper` and `backend/services/product_provider.py` are the original product-search code. They're kept for reference but no longer used, because Person 2B's module provides product search with INR prices and labelled sample data.
