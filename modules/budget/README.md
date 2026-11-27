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

## Status
Folder structure created. Implementation in progress.
