
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.database import engine
from app.routers.transfers import router as transfers_router
from app.routers.recipients import router as recipients_router
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Wiremit Transfer Service",
    description="A transfer management API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://gtcharis.github.io",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transfers_router)
app.include_router(recipients_router)

@app.get("/")
def root():
    return {
        "message": "Wiremit Transfer Service"
    }


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "ok",
            "database": "connected"
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail={
                "status": "error",
                "database": "unavailable"
            }
        )
