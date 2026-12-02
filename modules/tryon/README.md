# Virtual Costume Try-On

AI-powered photo costume transformation for the Kiroween project.
Upload a photo, choose a horror costume, and get a realistically transformed image — entirely on the free tier.

---

## How It Works

1. The user uploads a photo and selects a costume (Annabelle, Demon Nun, Haunted Nurse, etc.).
2. The React frontend sends both to the FastAPI backend via `POST /api/transform`.
3. The backend calls **Cloudflare Workers AI** with **FLUX.2 [klein] 9B** (`@cf/black-forest-labs/flux-2-klein-9b`) using multi-reference image editing. The request is `multipart/form-data`:
   - `input_image_0`: the user's photo
   - `input_image_1`: the costume reference image (for Annabelle, `frontend/public/costumes/annabelle.jpg`)
   - `prompt`: an edit instruction built from the costume prompt ("restyle the person in image 0 with the look in image 1, keep identity…")
   - `width` / `height`: matches the photo's aspect ratio, longest side 1024 px

   Both inputs are resized so each is smaller than 512 × 512, as the model requires. Steps are fixed at 4 by the model.
4. Cloudflare returns `{"result": {"image": "<base64>"}}`. The backend decodes it, re-encodes it as PNG and returns `{"image": "<base64 PNG>"}`, which the frontend displays with download and try-again options.

The previous model, `@cf/runwayml/stable-diffusion-v1-5-inpainting`, was deprecated on 20 November 2026 and is no longer used.

The live camera tracking (MediaPipe, canvas overlay) runs entirely in the browser and is unaffected.

---

## Free-Tier Details

| Service | Plan | Allowance |
|---|---|---|
| Cloudflare Workers AI | Workers **Free** | 10,000 Neurons / day, resets 00:00 UTC |

FLUX.2 [klein] 9B pricing ([Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)): 1,363.64 Neurons for the first output megapixel, 181.82 per further output megapixel, and 181.82 per input-image megapixel.

The backend estimates each request's cost before sending it and rounds up:

| Part | Estimate |
|---|---|
| Output (≤ 1 MP, e.g. 1024 × 768) | 1,363.64 |
| Photo input (counted as a full MP) | 181.82 |
| Costume reference input (counted as a full MP) | 181.82 |
| **Per transformation** | **≈ 1,727 Neurons → 5 transformations per day** |

How the 10,000-Neuron limit is enforced (`backend/services/neuron_budget.py`):

- Each request reserves its estimate in a daily ledger (`backend/.neuron_usage.json`, keyed by UTC date) **before** anything is sent. A request that would go over 10,000 is refused locally with HTTP 429, and nothing reaches Cloudflare.
- `NEURON_DAILY_LIMIT` can lower the cap. Values above 10,000 are ignored.
- If Cloudflare itself replies with error `3036` ("used up your daily free allocation of 10,000 neurons"), the ledger is marked exhausted until 00:00 UTC.
- Reservations are returned when Cloudflare clearly did not run the model (auth errors, capacity errors, rejected requests, network failures). After timeouts and 5xx errors they are kept, since the model may have run.
- `GET /api/health` reports today's usage under `neuron_budget`.

**No paid path exists.** There is no fallback model and no retry. The backend calls Workers AI directly rather than through AI Gateway, so unified billing and prepaid credits are never used. Errors such as "model requires Workers Paid plan" (`5035`) are returned to the user as-is. When the free quota is used up, the user sees: *"The free daily Cloudflare Workers AI allowance (10,000 Neurons) is used up. It resets at 00:00 UTC…"*

The ledger and lock are per process, so run the backend with **one worker** (the default for `uvicorn main:app`). The local estimate is conservative, but Cloudflare's dashboard is the source of truth. Other apps on the same Cloudflare account draw from the same 10,000 Neurons.

---

## Setup

### 1. Cloudflare credentials

You need a free Cloudflare account with Workers AI enabled.

1. Sign up at [cloudflare.com](https://cloudflare.com) (free).
2. Find your **Account ID**: Dashboard → Workers AI → **Use REST API**.
3. Create an **API Token** on the same page (**Create a Workers AI API Token**), or use My Profile → API Tokens → "Workers AI" template. Scope it to this account only.
4. **Keep the account on Workers Free.** Under Workers & Pages → Plans, the plan should read *Free*. Do not subscribe to Workers Paid, and do not attach AI Gateway unified billing or credits to this account. On the Free plan, Cloudflare blocks usage past 10,000 Neurons/day instead of billing it. The app's own cap is a second safeguard.
5. Optional check: in the [Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), confirm `@cf/black-forest-labs/flux-2-klein-9b` is listed and watch daily Neuron usage there. If the first request fails with error `5016`, the model's terms need accepting for your account.

### 2. Backend

```bash
cd modules/tryon/backend

# Copy the env template and fill in your credentials
cp .env.example .env
# Edit .env — set CF_ACCOUNT_ID and CF_API_TOKEN

# Install dependencies (Python 3.11+)
python -m pip install -r requirements.txt

# Start the server (default: http://127.0.0.1:8000)
python -m uvicorn main:app --reload
```

Verify it is working:
```bash
curl http://localhost:8000/api/health
# {"status":"ok","cloudflare_configured":true,
#  "model":"@cf/black-forest-labs/flux-2-klein-9b","plan":"workers-free",
#  "neuron_budget":{"neurons_used":0.0,"neurons_limit":10000,...}}
```

One live end-to-end check (uses about 1,727 of the 10,000 daily Neurons):
```bash
curl -s -X POST http://localhost:8000/api/transform \
  -F "photo=@/path/to/your-photo.jpg;type=image/jpeg" \
  -F "costume_id=annabelle" -o result.json
# result.json contains {"image":"<base64 PNG>"} or {"error":"..."}
```

### 3. Frontend

```bash
cd modules/tryon/frontend

npm install
npm run dev
# Opens http://localhost:5173
```

The Vite dev server proxies all `/api/*` requests to `http://127.0.0.1:8000`, so no CORS configuration is needed during development.

### 4. Production

Set `CORS_ORIGINS` in the backend `.env` to your deployed frontend URL, e.g.:
```
CORS_ORIGINS=https://your-app.example.com
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `CF_ACCOUNT_ID` | **Yes** | Your Cloudflare account ID |
| `CF_API_TOKEN` | **Yes** | Cloudflare API token from the "Workers AI" template |
| `NEURON_DAILY_LIMIT` | No | Lowers the daily Neuron cap (default and maximum `10000`) |
| `NEURON_USAGE_FILE` | No | Usage ledger path (default `backend/.neuron_usage.json`) |
| `COSTUME_IMAGES_DIR` | No | Costume reference images (default `frontend/public/costumes`) |
| `CORS_ORIGINS` | No | Comma-separated allowed origins (default: `http://localhost:5173,http://127.0.0.1:5173`) |

---

## Module Structure

```
modules/tryon/
├── backend/
│   ├── main.py                      FastAPI application entry point
│   ├── requirements.txt
│   ├── .env.example                 ← copy to .env and fill in credentials
│   ├── routes/
│   │   └── transform.py             POST /api/transform endpoint
│   ├── services/
│   │   ├── cloudflare_ai.py         FLUX.2 [klein] 9B multipart client
│   │   ├── neuron_budget.py         Free-tier 10,000 Neuron/day guard
│   │   └── costume_prompts.py       Per-costume prompts + reference images
│   └── utils/
│       └── image_helpers.py         Image validation and preprocessing
├── frontend/
│   ├── public/costumes/             Horror costume reference images
│   └── src/
│       ├── components/
│       │   ├── TryOnResult.jsx      ← Transform button, loading, result display
│       │   ├── CostumeSelector.jsx  ← Costume catalogue (8 costumes)
│       │   ├── PhotoUpload.jsx      ← Drag-and-drop upload
│       │   ├── LiveTryOn.jsx        ← Live webcam + MediaPipe tracking (unchanged)
│       │   └── ...
│       └── pages/
│           └── TryOnPage.jsx        ← Orchestrates all panels
└── tests/
    ├── test_transform_route.py      Route tests (AI client mocked)
    └── test_cloudflare_flux.py      FLUX.2 request/response + Neuron budget tests
```

---

## Running Tests

```bash
# From the project root
python -m pip install -r modules/tryon/backend/requirements-dev.txt
python -m pytest modules/tryon/tests/ -v
```

No test calls Cloudflare. `test_cloudflare_flux.py` uses `httpx.MockTransport` to check the multipart fields, the input-size limit, base64 response decoding, the 10,000 Neuron cap, error codes `3036`, `3040` and `5035`, and the absence of any fallback or paid route.

---

## Supported Costumes

| ID | Name | Transformation |
|---|---|---|
| `annabelle` | Annabelle Inspired | Porcelain skin, braids, kohl eyes, red details, vintage dress |
| `nun` | The Demon Nun | Ashen skin, hollow dark eyes, black nun habit |
| `horror_nurse` | Haunted Nurse | Pale distressed look, vintage nurse uniform, bandages |
| `samara` | Cursed Ghost Girl | Long black hair, pale complexion, aged white dress |
| `pennywise` | Creepy Clown | White face paint, dramatic eyes, red smile, ruffles |
| `m3gan` | Possessed Doll | Flawless doll skin, defined eyes, cream dress |
| `vampire` | Gothic Vampire | Pale skin, dark red lips, smoky eyes, gothic attire |
| `haunted_bride` | Haunted Bride | Pale skin, dark eyes, torn wedding gown, tattered veil |

---

## Notes

- If `flux-2-klein-9b` is ever deprecated or unavailable (`5028`, `5007`, `3042`), the backend returns a clear error and no other model is tried.
- Uploaded photos and reference images are resized to fit within 511 × 511 before upload. Original files are never stored.
- FLUX.2 [klein] has no `strength` or negative-prompt parameter. Each costume's `negative_prompt` is folded into the edit instruction as "Avoid: …". `strength` stays in `costume_prompts.py` but is no longer sent.
- Each costume sends its gallery image as the reference (`REFERENCE_IMAGES` in `costume_prompts.py`). Annabelle uses `annabelle.jpg`.

## Embedding in the Kiroween website

`TryOnPage` takes optional props, and without them behaves as before:
- `embedded` hides its own header and footer.
- `initialCostumeId` preselects a look; the website passes the catalogue costume's `tryon_id`.
- `onCostumeChange(id)` reports when the user picks another look.

The website (`web/`, port 5180) serves this module's `public/` folder (costume photos and MediaPipe WASM) and proxies `/api/transform` to port 8000.
