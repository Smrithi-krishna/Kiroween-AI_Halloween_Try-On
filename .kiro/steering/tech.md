---
inclusion: always
---

# Technology Stack

## Frontend

- React 18 with Vite 5 in every frontend (`web/` and each `modules/*/frontend`).
- Plain CSS: CSS Modules in try-on and products; prefixed global classes in the catalogue (`shop-`) and budget (`bd-`, `budget-`).
- The integrated site (`web/`) imports module source through the `@modules` alias. `resolve.dedupe` keeps a single React copy.
- `@mediapipe/tasks-vision` drives live try-on tracking, with its WASM served from `modules/tryon/frontend/public/wasm`.
- Theming uses CSS custom properties in `web/src/styles/theme.css`. Dark and light themes are switched with `data-theme` on `<html>`.

## Backends

| Module | Framework | Port | Start (from module folder) |
|---|---|---|---|
| Catalogue | Flask | 5002 | `python -m backend.app` (in `modules/shopping`) |
| Budget | Flask | 5003 | `python -m backend.app` (in `modules/budget`) |
| Products | FastAPI + Pydantic v2 | 8002 | `python -m uvicorn main:app --port 8002` |
| Try-On | FastAPI + httpx + Pillow | 8000 | `python -m uvicorn main:app --port 8000` |
| Website | Vite dev server | 5180 | `npm run dev` (in `web/`) |

`./start-dev.ps1` starts all five. The website proxies `/api/shopping`, `/api/transform`, `/api/products` and `/api/budget` to those backends.

## External services

- Cloudflare Workers AI, model `@cf/black-forest-labs/flux-2-klein-9b`, called over the REST API with multipart input. Credentials come from `modules/tryon/backend/.env` (`CF_ACCOUNT_ID`, `CF_API_TOKEN`) and must never be committed.

## Testing and builds

Run each suite separately: the try-on and products backends share top-level module names.

```powershell
python -m pytest modules/tryon/tests -q
python -m pytest modules/shopping/products/backend -q
cd modules/shopping; python -m pytest tests -q
cd modules/budget;   python -m pytest tests -q
```

Build with `npm run build` in `web/` and in each module's `frontend/`. Don't commit `node_modules/`, `dist/`, `__pycache__/`, `.env` or `.neuron_usage.json`; the root `.gitignore` covers them.
