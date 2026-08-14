"""SQLite 连接管理：单文件数据库，首次启动自动建表 + seed。"""
import sqlite3
import threading
from pathlib import Path

_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "schedule.db"
_SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"

_conn: sqlite3.Connection | None = None
_lock = threading.RLock()


def get_conn() -> sqlite3.Connection:
    """获取全局连接（localhost 单用户场景，加锁保证线程安全）。"""
    global _conn
    if _conn is None:
        with _lock:
            if _conn is None:
                _DB_PATH.parent.mkdir(parents=True, exist_ok=True)
                conn = sqlite3.connect(_DB_PATH, check_same_thread=False)
                conn.row_factory = sqlite3.Row
                conn.execute("PRAGMA foreign_keys = ON")
                _init_db(conn)
                _conn = conn
    return _conn


def _init_db(conn: sqlite3.Connection) -> None:
    conn.executescript(_SCHEMA_PATH.read_text(encoding="utf-8"))
    from backend import seed
    seed.seed_if_empty(conn)
    conn.commit()


def query(sql: str, params: tuple = ()) -> list[sqlite3.Row]:
    with _lock:
        return get_conn().execute(sql, params).fetchall()


def query_one(sql: str, params: tuple = ()) -> sqlite3.Row | None:
    with _lock:
        return get_conn().execute(sql, params).fetchone()


def execute(sql: str, params: tuple = ()) -> sqlite3.Cursor:
    with _lock:
        cur = get_conn().execute(sql, params)
        get_conn().commit()
        return cur
