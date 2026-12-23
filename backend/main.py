"""FastAPI entry point and static HTML frontend."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend.routes import router

app = FastAPI(title="SignSpeak AI", description="Indian Sign Language image recognition API")
app.include_router(router)

# Serve the HTML, CSS and JavaScript from the same origin as the API.
frontend_dir = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/ui", StaticFiles(directory=frontend_dir, html=True), name="frontend")
