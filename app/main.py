
from fastapi import FastAPI

app = FastAPI(
    title="Wiremit Transfer Service",
    description="A transfer management API",
    version="1.0.0",
)


@app.get("/")
def root():
    return {"message": "Wiremit Transfer Service"}


@app.get("/health")
def health():
    return {"status": "ok"}
