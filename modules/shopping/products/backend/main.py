"""
Kiroween Product Discovery & Price Comparison — FastAPI backend (Person 2B).

Run (from this folder):
    python -m uvicorn main:app --reload --port 8002
"""

import os

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

load_dotenv()

from routes.products import router as products_router  # noqa: E402
from services.product_search import ProviderConfigError, get_provider  # noqa: E402

app = FastAPI(
    title="Kiroween Product Discovery API",
    description="Component-wise product search and INR price comparison for costumes.",
    version="1.0.0",
)

ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ORIGINS", "http://localhost:5174,http://127.0.0.1:5174"
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    """Return {"error", "details"} like the other Kiroween modules."""
    details = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err.get("loc", ()) if p != "body")
        details.append({"field": loc or "body", "message": err.get("msg", "Invalid value")})
    summary = "; ".join(f"{d['field']}: {d['message']}" for d in details[:3])
    return JSONResponse(
        status_code=422,
        content={"error": f"Invalid request — {summary}", "details": details},
    )


app.include_router(products_router, prefix="/api")


@app.get("/api/health")
def health():
    try:
        provider = get_provider()
    except ProviderConfigError as exc:
        return JSONResponse(status_code=503, content={"status": "error", "error": str(exc)})
    return {
        "status": "ok",
        "data_source": provider.name,
        "is_live": provider.is_live,
        "currency": "INR",
    }
