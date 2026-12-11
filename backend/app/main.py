"""FastAPI entry point for PostCare AI."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, SessionLocal, engine
from .routers import (
    adherence,
    care,
    connect,
    demo,
    gamification,
    health,
    medications,
    notifications,
    patients,
)
from .seed import ensure_demo_patients_columns, ensure_recovery_tree_columns, seed_if_empty


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Create/migrate database tables and seed baseline fictional data on startup."""
    Base.metadata.create_all(bind=engine)
    ensure_demo_patients_columns(engine)
    ensure_recovery_tree_columns(engine)
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="PostCare AI API",
    description="Shared post-discharge continuum backend for Patient, Guardian, Nurse, Doctor, and Pharmacist roles.",
    version="0.1.0",
    lifespan=lifespan,
)

# Allow the Vite dev server to reach the API directly if needed alongside the Vite /api proxy.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://reach-demo-frontend.onrender.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(demo.router)
app.include_router(patients.router)
app.include_router(medications.router)
app.include_router(notifications.router)
app.include_router(adherence.router)
app.include_router(gamification.router)
app.include_router(care.router)
app.include_router(connect.router)
