---
inclusion: always
---

# Product Overview

Kiroween is a Halloween costume studio website. A user goes through one journey:

1. **Costume Catalogue**: browse costumes by aesthetic (gothic, horror, fantasy, cute), search, filter, view component breakdowns and select a costume.
2. **AI Virtual Try-On**: live webcam AR (MediaPipe face and body tracking in the browser), or an AI photo edit via Cloudflare Workers AI.
3. **Product Discovery & Price Comparison**: matching products for each costume component, prices in INR across merchants, and cheaper alternatives.
4. **Budget Optimisation**: choose the best-matching outfit within a budget, skip pieces the user owns, suggest alternative costumes and track purchases.

The selected costume carries through every step.

## Team modules

| Module | Owner | Path |
|---|---|---|
| Costume catalogue | Person 2A | `modules/shopping/` (assets, backend, frontend) |
| AI virtual try-on | Person 1 | `modules/tryon/` |
| Product discovery & price comparison | Person 2B | `modules/shopping/products/` |
| Budget optimiser | Person 3 | `modules/budget/` |
| Integrated website | shared | `web/` |

## Product rules

- **Free resources only.** No paid APIs, paid plans or paid fallbacks.
- **Cloudflare Workers AI stays on the Workers Free plan.** The try-on backend enforces a 10,000 Neurons/day cap locally and returns a clear error when it's used up. Don't add retries, alternative models or AI Gateway billing.
- **Never present sample data as live.** Product data comes from a labelled mock provider: `is_mock` and `is_live: false`, merchant *search* links, "Sample" badges. Keep these labels whenever products are shown.
- Prices are in Indian rupees (INR).
- Preserve each teammate's contribution. Extend modules with optional props and keep their standalone behaviour working, rather than rewriting them.
