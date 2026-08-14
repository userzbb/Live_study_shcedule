"""FastAPI 入口：API 路由 + 前端静态文件 serve。

启动：uv run uvicorn backend.app:app --host 127.0.0.1 --port 8854
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend import db  # noqa: F401  触发建表 + seed
from backend.routes import admin, display, stats

app = FastAPI(title="直播学习作息表", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(127\.0\.0\.1|localhost)(:\d+)?$",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(display.router)
app.include_router(stats.router)
app.include_router(admin.router)

_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@app.get("/api/health")
def health():
    return {"ok": True}


if (_DIST / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=_DIST / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    def display_page():
        return FileResponse(_DIST / "index.html")

    @app.get("/admin", include_in_schema=False)
    def admin_page():
        return FileResponse(_DIST / "admin.html")
else:
    @app.get("/", include_in_schema=False)
    def no_frontend():
        return JSONResponse(
            status_code=503,
            content={"detail": "前端未构建。请先运行 frontend 目录下的 pnpm build"},
        )
