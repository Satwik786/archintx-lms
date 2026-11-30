from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .errors import install_handlers
from .routers import admin, auth, courses, learning

app = FastAPI(
    title="ArchintX LearnX API",
    version="1.0.0",
    description="REST API for the ArchintX learning management portal. Use **Authorize** with a student or admin account.",
)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_list, allow_credentials=False,
    allow_methods=["*"], allow_headers=["*"],
)
install_handlers(app)

for r in (auth.router, courses.router, learning.router, admin.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["System"])
def health():
    return {"status": "ok"}
