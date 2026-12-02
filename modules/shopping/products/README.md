# Product Discovery & Price Comparison (Person 2B)

Finds products for each component of a costume, compares prices across merchants in INR, and suggests cheaper alternatives.

- **Input:** a costume from Person 2A's catalogue (`costume_id`, `name`, `aesthetic`, `components`).
- **Output:** component-wise listings, price comparison and alternatives, plus a `budget_handoff` that Person 3's budget planner accepts unchanged.

React (Vite) frontend and FastAPI backend. Free only: no paid APIs, no API keys.

---

## ⚠ Data source: sample data, not live listings

I found no verified free API that returns Indian costume listings with INR prices. Amazon's Product Advertising API needs qualifying affiliate sales, Flipkart's affiliate API is closed to new users, and SerpAPI-style scrapers are paid beyond a small trial. So this module ships a **mock provider** with realistic, clearly labelled sample data:

- Every response has `data_source: "mock"`, `is_live: false` and a `disclaimer`.
- Every product has `is_mock: true`, and every offer has `is_live_listing: false`.
- Links are the merchant's public **search page** for the product name (`link_type: "merchant_search"`), never a made-up product URL. The UI labels them "Search on Amazon.in ↗".
- Products have no photos (`image_url: null`). The UI shows a line illustration of the component type, labelled "Illustration".
- The UI shows a "Sample data — not live listings" banner, a "Sample" badge on every card, and "Sample price" labels.
- Prices are deterministic (derived from a hash of product and merchant), so results are stable between requests and in tests.

Merchants in the sample data: Amazon.in, Flipkart, Myntra, Meesho and AJIO.

---

## Structure

```text
products/
├── frontend/
│   ├── index.html, package.json, vite.config.js   (dev server :5174, /api → :8002)
│   └── src/
│       ├── components/
│       │   ├── ProductCard.jsx       Product image/illustration, INR price, merchant, link, match %
│       │   ├── ProductList.jsx       One component: product grid + comparison + alternatives
│       │   ├── PriceComparison.jsx   Merchant price table for the selected product
│       │   └── Alternatives.jsx      Cheaper alternatives with ₹ difference and % saved
│       ├── pages/ProductsPage.jsx    Costume picker, sort, loading/error/empty states, summary
│       ├── services/productService.js  API client, payload normalisation, INR formatting
│       └── styles/                   Kiroween design tokens (same values as modules/tryon)
├── backend/
│   ├── main.py                       FastAPI app, CORS, error format, /api/health
│   ├── routes/products.py            Endpoints + request validation + sample costumes
│   ├── services/product_search.py    Providers, relevance, sorting, comparison, alternatives
│   ├── tests/test_products.py        36 pytest tests
│   ├── requirements.txt
│   └── .env.example
└── README.md
```

---

## Setup

Requirements: Python 3.11+ and Node 18+.

### Backend (port 8002)

```bash
cd modules/shopping/products/backend
python -m pip install -r requirements.txt
cp .env.example .env            # optional — defaults work without it
python -m uvicorn main:app --reload --port 8002
```

Check: `curl http://127.0.0.1:8002/api/health` should return
`{"status":"ok","data_source":"mock","is_live":false,"currency":"INR"}`.
Interactive API docs are at http://127.0.0.1:8002/docs.

### Frontend (port 5174)

```bash
cd modules/shopping/products/frontend
npm install
npm run dev
```

Open **http://localhost:5174**. Vite proxies `/api/*` to the backend, so no CORS setup is needed in development.

### Tests

```bash
cd modules/shopping/products/backend
python -m pytest -v
```

The tests cover request validation, Person 2A field aliases, mock labelling, sorting, price comparison, alternatives, summary totals, the budget-handoff shape, unknown and unmatched components, provider misconfiguration, and plugging in a new provider.

### Ports

| Module | Backend | Frontend |
|---|---|---|
| tryon | 8000 | 5173 |
| shopping catalogue (2A) | 5002 | 3002 |
| budget (3) | 5003 | — |
| **products (2B)** | **8002** | **5174** |

---

## API

### `POST /api/products/search`

Query parameters:

| Param | Values | Default |
|---|---|---|
| `sort` | `relevance`, `price_asc`, `price_desc` | `relevance` |
| `max_results` | 1–20 products per component | 6 |
| `alternatives_limit` | 0–5 per component | 3 |

Request body: a costume from Person 2A. `id` is accepted in place of `costume_id`, so raw `catalogue.json` entries work, and extra fields are ignored.

```json
{
  "costume_id": "vampire",
  "name": "Vampire Lord",
  "aesthetic": "gothic",
  "components": [
    { "id": "vampire_cape", "name": "Vampire Cape", "type": "cape",
      "search_keywords": ["vampire cape", "dracula cape"] }
  ]
}
```

Validation rules:
- `costume_id` and component `id` must be 1–64 characters of letters, digits, `_` and `-`.
- `name` and `aesthetic` are required and must not be blank.
- `components` must contain 1–20 items, and component ids must be unique.
- `search_keywords` is optional, up to 10 items of at most 60 characters each.
- `type` is optional and defaults to `other`.

Response (abridged):

```json
{
  "costume_id": "vampire", "currency": "INR", "sort": "relevance",
  "data_source": "mock", "is_live": false, "disclaimer": "Sample data for demonstration only…",
  "summary": {
    "component_count": 3, "components_with_matches": 3,
    "recommended_total_inr": 2957,
    "cheapest_alternative_total_inr": 1747,
    "potential_savings_inr": 1210
  },
  "components": [{
    "component_id": "vampire_cape", "component_name": "Vampire Cape", "component_type": "cape",
    "result_count": 6, "recommended_product_id": "cape-satin-vampire-cape", "message": null,
    "products": [{
      "product_id": "cape-satin-vampire-cape", "title": "Satin Vampire Cape with High Collar",
      "relevance": 1.0, "best_price_inr": 1369, "best_merchant": "Amazon.in", "best_url": "https://www.amazon.in/s?k=…",
      "image_url": null, "is_mock": true,
      "price_comparison": {
        "lowest_price_inr": 1369, "highest_price_inr": 1449, "price_spread_inr": 80,
        "merchant_count": 2,
        "offers": [{ "merchant": "Amazon.in", "price_inr": 1369, "difference_from_lowest_inr": 0,
                     "is_lowest": true, "url": "https://…", "link_type": "merchant_search",
                     "is_live_listing": false }]
      }
    }],
    "alternatives": [{ "…product fields…": "", "compared_to_product_id": "cape-satin-vampire-cape",
                       "price_difference_inr": 940, "savings_percent": 68.7 }],
    "merchant_comparison": [{ "merchant": "Amazon.in", "lowest_price_inr": 429, "product_title": "Black Polyester Party Cape" }]
  }],
  "budget_handoff": [{ "component_id": "vampire_cape",
                       "options": [{ "title": "…", "price": 1369, "similarity_score": 1.0,
                                     "currency": "INR", "store": "…", "image": "", "url": "…",
                                     "is_mock": true }] }]
}
```

How the response is built:
- **Relevance** is weighted word overlap between the component (name and keywords at weight 1.0, the costume aesthetic at 0.5) and the product's title and tags, plus a 0.1 bonus when the type matches. Products scoring below 0.3 aren't listed.
- **Recommended product:** the most relevant one, with ties going to the cheapest. Sorting changes the display order, not the recommendation.
- **Price comparison:** each product's offers across merchants, cheapest first, with the difference from the lowest. `merchant_comparison` gives each merchant's lowest price for the component.
- **Alternatives:** cheaper products with relevance of at least 0.45, cheapest first, with `price_difference_inr` and `savings_percent` relative to the recommended product. The list is empty when the recommended product is already the best-value close match.
- **Unknown component types** (e.g. `hairpiece`) search every category. A component with no matches returns `products: []` and a `message`.

Errors use the same `{ "error": … }` shape as the other Kiroween modules:
- `422 {"error": "Invalid request — …", "details": [{"field", "message"}]}` for invalid input
- `503 {"error": "Unknown PRODUCT_PROVIDER '…'"}` when the provider is misconfigured

### `GET /api/products/samples`

Returns four costumes copied from Person 2A's catalogue (vampire, witch, ghost, pumpkin_knight), so the module runs standalone.

### `GET /api/health`

Returns `{status, data_source, is_live, currency}`.

---

## Integration

### With Person 2A (catalogue)

Render the page with a costume. The sample picker hides when a costume is passed:

```jsx
import ProductsPage from '…/products/frontend/src/pages/ProductsPage'

<ProductsPage costume={selectedCostume} onResults={(res) => setProducts(res)} embedded />
```

`selectedCostume` can be a raw `catalogue.json` entry. The page re-searches only when the costume's content changes, so passing a new object on each render is safe. To use the API without the UI, call `searchProducts(costume, { sort })` from `services/productService.js`. Set `VITE_PRODUCTS_API_BASE` if the backend isn't proxied at `/api`.

### With Person 3 (budget)

`response.budget_handoff` matches the `components` field of `POST /api/budget/plan`. It only offers close substitutes: each component's recommended product, plus products with relevance ≥ 0.45. The optimiser may pick any option, including the cheapest when nothing fits the budget, so loose matches like a nurse uniform for a doll dress are not offered.

```js
fetch('/api/budget/plan', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ budget: 2000, components: response.budget_handoff }),
})
```

This was checked against Person 3's `optimise_outfit` on the `shopping-budget` branch without changing their code:
- At a ₹3,000 budget it selects the recommended products (₹2,957).
- At lower budgets it switches to the cheaper alternatives.

Prices are in INR. Person 3's README examples use USD, so make sure the budget the user enters is also in rupees.

---

## Adding a live provider later

1. Subclass `ProductProvider` in `backend/services/product_search.py` and implement `find_candidates(query) -> list[CandidateProduct]`. Set `is_live = True`, `is_mock=False` on products, and `link_type="product_page"`, `is_live_listing=True` on offers.
2. Register it in `_PROVIDERS` and select it with `PRODUCT_PROVIDER=<name>`.
3. Read any credentials from environment variables, never from code. Keep `.env` out of git; `.gitignore` already excludes it.

Relevance scoring, sorting, comparison, alternatives, the budget handoff and the UI work unchanged; `test_a_new_provider_plugs_into_the_same_pipeline` covers this. An unknown provider name returns 503, and the module never silently falls back to a different source.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PRODUCT_PROVIDER` | `mock` | Product source (only `mock` exists today) |
| `CORS_ORIGINS` | `http://localhost:5174,http://127.0.0.1:5174` | Allowed frontend origins |
| `VITE_PRODUCTS_API_BASE` (frontend) | `/api` | Backend base URL if not proxied |

No secrets are required.
