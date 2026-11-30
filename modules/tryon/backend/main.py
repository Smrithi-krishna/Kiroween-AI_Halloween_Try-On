"""
Kiroween Virtual Try-On — FastAPI backend
Calls Cloudflare Workers AI for image transformation.
"""

import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from routes.transform import router as transform_router
from services import neuron_budget
from services.cloudflare_ai import MODEL

app = FastAPI(
    title="Kiroween Try-On API",
    description="AI costume transformation via Cloudflare Workers AI",
    version="1.0.0",
)

# Allow requests from the Vite dev server and any local origin.
# In production, restrict origins to your deployed frontend URL.
ALLOWED_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["POST", "GET", "OPTIONS"],
    allow_headers=["Content-Type"],
)

app.include_router(transform_router, prefix="/api")


@app.get("/api/health")
def health():
    cf_configured = bool(
        os.getenv("CF_ACCOUNT_ID") and os.getenv("CF_API_TOKEN")
    )
    return {
        "status": "ok",
        "cloudflare_configured": cf_configured,
        "model": MODEL,
        "plan": "workers-free",
        "neuron_budget": neuron_budget.status(),
    }
