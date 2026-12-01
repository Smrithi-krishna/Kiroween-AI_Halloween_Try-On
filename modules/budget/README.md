# Budget Module

## Overview
Handles costume budget planning for the Kiroween project.
Receives a user's budget, chosen components, product options, and already-owned
items, then returns an outfit plan that fits within the budget — with alternatives.

## Features
- Calculate total cost for a set of selected product options.
- Plan an outfit within a given budget, respecting owned items.
- Suggest alternative selections when the first choice exceeds the budget.

## Module Structure
- `frontend/`  – React (Vite) UI for budget entry and outfit planning.
- `backend/`   – Flask API for budget calculation logic.
- `assets/`    – Static resources for the budget UI.
- `tests/`     – pytest test suite for the backend.

## API
- `POST /api/budget/plan` — returns total_cost, within_budget, outfit, alternatives.

## Port
Backend runs on **5003**.

## Running the backend

```bash
# Install dependencies
pip install -r requirements.txt

# Start the dev server (port 5003)
py backend/app.py

# Or set a custom port
BUDGET_PORT=5010 py backend/app.py
```

---

## Sample requests

### 1. Basic plan — outfit within budget

```bash
curl -s -X POST http://localhost:5003/api/budget/plan \
  -H "Content-Type: application/json" \
  -d '{
    "budget": 60,
    "components": [
      {
        "component_id": "vampire_cape",
        "options": [
          {"title": "Budget Cape",  "price": 12.99, "similarity_score": 0.70,
           "currency": "USD", "store": "Meesho"},
          {"title": "Premium Cape", "price": 24.50, "similarity_score": 0.95,
           "currency": "USD", "store": "Amazon"}
        ]
      },
      {
        "component_id": "vampire_top",
        "options": [
          {"title": "Ruffled Shirt", "price": 18.00, "similarity_score": 0.85,
           "currency": "USD", "store": "Amazon"},
          {"title": "Plain Shirt",   "price": 9.99,  "similarity_score": 0.55,
           "currency": "USD", "store": "Flipkart"}
        ]
      }
    ]
  }'
```

**Expected:** `within_budget: true`, the two highest-similarity options that fit inside $60.

---

### 2. Plan that falls back (over budget)

```bash
curl -s -X POST http://localhost:5003/api/budget/plan \
  -H "Content-Type: application/json" \
  -d '{
    "budget": 10,
    "components": [
      {
        "component_id": "pumpkin_knight_hat",
        "options": [
          {"title": "LED Pumpkin Helm", "price": 32.99, "similarity_score": 0.90,
           "currency": "USD", "store": "Amazon"}
        ]
      },
      {
        "component_id": "pumpkin_knight_top",
        "options": [
          {"title": "Knight Tabard", "price": 22.00, "similarity_score": 0.80,
           "currency": "USD", "store": "Amazon"}
        ]
      }
    ]
  }'
```

**Expected:** `within_budget: false`, cheapest option per component returned.

---

### 3. Plan with owned items and alternative costumes

```bash
curl -s -X POST http://localhost:5003/api/budget/plan \
  -H "Content-Type: application/json" \
  -d '{
    "budget": 50,
    "costume_id": "vampire",
    "owned_items": ["black dress", "vampire fangs"],
    "components": [
      {
        "component_id": "vampire_cape",
        "options": [
          {"title": "Satin Cape", "price": 18.99, "similarity_score": 0.92,
           "currency": "USD", "store": "Amazon"}
        ]
      },
      {
        "component_id": "vampire_top",
        "options": [
          {"title": "Gothic Shirt", "price": 24.50, "similarity_score": 0.88,
           "currency": "USD", "store": "Amazon"}
        ]
      },
      {
        "component_id": "vampire_accessory",
        "options": [
          {"title": "Medallion Set", "price": 9.99, "similarity_score": 0.75,
           "currency": "USD", "store": "Amazon"}
        ]
      }
    ],
    "costumes": [
      {
        "id": "vampire", "name": "Vampire Lord", "aesthetic": "gothic",
        "components": [
          {"id": "vampire_cape",      "name": "Cape",    "type": "cape",      "search_keywords": []},
          {"id": "vampire_top",       "name": "Shirt",   "type": "top",       "search_keywords": []},
          {"id": "vampire_accessory", "name": "Fangs",   "type": "accessory", "search_keywords": []}
        ]
      },
      {
        "id": "witch", "name": "Shadow Witch", "aesthetic": "gothic",
        "components": [
          {"id": "witch_hat",       "name": "Hat",   "type": "hat",       "search_keywords": []},
          {"id": "witch_cape",      "name": "Cloak", "type": "cape",      "search_keywords": []},
          {"id": "witch_accessory", "name": "Broom", "type": "accessory", "search_keywords": []}
        ]
      }
    ],
    "products": [
      {"component_id": "witch_hat",       "options": [{"price": 12.00, "title": "Witch Hat"}]},
      {"component_id": "witch_cape",      "options": [{"price": 15.00, "title": "Witch Cloak"}]},
      {"component_id": "witch_accessory", "options": [{"price":  8.00, "title": "Witch Broom"}]}
    ]
  }'
```

**Expected:** `owned_analysis` shows `black dress` covering `top` and `fangs` covering `accessory`, leaving only the cape missing. `alternative_costumes` ranks witch by combined score.

---

### 4. Validation error — missing budget

```bash
curl -s -X POST http://localhost:5003/api/budget/plan \
  -H "Content-Type: application/json" \
  -d '{"components": []}'
```

**Expected:** `400 {"error": "Missing required field: 'budget'."}`

---

## Status
Folder structure created. Implementation in progress.
