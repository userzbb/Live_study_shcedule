"""管理端 API：打卡动作 + 模板/时间槽/分类 CRUD。"""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend import db

router = APIRouter(prefix="/api", tags=["admin"])


def _now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _today() -> str:
    return datetime.now().strftime("%Y-%m-%d")


# ---------- 打卡动作 ----------

def _ensure_record(item_id: int):
    """懒生成：确保今日该时间槽的 daily_record 存在，返回记录行。"""
    item = db.query_one("SELECT * FROM schedule_items WHERE id = ?", (item_id,))
    if item is None:
        raise HTTPException(404, f"时间槽 {item_id} 不存在")
    db.execute(
        """INSERT OR IGNORE INTO daily_records
           (record_date, schedule_item_id, category_id, task_name_snapshot,
            planned_start, planned_end, status)
           VALUES (?, ?, ?, ?, ?, ?, 'pending')""",
        (_today(), item_id, item["category_id"], item["task_name"],
         item["start_time"], item["end_time"]),
    )
    rec = db.query_one(
        "SELECT * FROM daily_records WHERE record_date = ? AND schedule_item_id = ?",
        (_today(), item_id),
    )
    if rec is None:
        raise HTTPException(500, "记录创建失败")
    return rec


@router.post("/records/{item_id}/start")
def record_start(item_id: int):
    _ensure_record(item_id)
    db.execute(
        """UPDATE daily_records
           SET status = 'in_progress', actual_start = ?,
               actual_end = NULL, updated_at = datetime('now','localtime')
           WHERE record_date = ? AND schedule_item_id = ?""",
        (_now_iso(), _today(), item_id),
    )
    return {"ok": True, "status": "in_progress"}


@router.post("/records/{item_id}/complete")
def record_complete(item_id: int):
    rec = _ensure_record(item_id)
    start = rec["actual_start"] or _now_iso()
    db.execute(
        """UPDATE daily_records
           SET status = 'completed', actual_start = ?, actual_end = ?,
               updated_at = datetime('now','localtime')
           WHERE record_date = ? AND schedule_item_id = ?""",
        (start, _now_iso(), _today(), item_id),
    )
    return {"ok": True, "status": "completed"}


@router.post("/records/{item_id}/skip")
def record_skip(item_id: int):
    _ensure_record(item_id)
    db.execute(
        """UPDATE daily_records
           SET status = 'skipped', updated_at = datetime('now','localtime')
           WHERE record_date = ? AND schedule_item_id = ?""",
        (_today(), item_id),
    )
    return {"ok": True, "status": "skipped"}


@router.post("/records/{item_id}/reset")
def record_reset(item_id: int):
    """重置为 pending（误操作时用）。"""
    db.execute(
        """UPDATE daily_records
           SET status = 'pending', actual_start = NULL, actual_end = NULL,
               updated_at = datetime('now','localtime')
           WHERE record_date = ? AND schedule_item_id = ?""",
        (_today(), item_id),
    )
    return {"ok": True, "status": "pending"}


# ---------- 时间槽 CRUD ----------

class ItemIn(BaseModel):
    template_id: int
    category_id: Optional[int] = None
    start_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    task_name: str = Field(min_length=1, max_length=100)
    note: str = ""


class ItemUpdate(BaseModel):
    category_id: Optional[int] = None
    start_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    task_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    note: Optional[str] = None


@router.post("/items")
def create_item(body: ItemIn):
    if body.start_time >= body.end_time:
        raise HTTPException(422, "start_time 必须早于 end_time")
    cur = db.execute(
        """INSERT INTO schedule_items
           (template_id, category_id, start_time, end_time, task_name, note)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (body.template_id, body.category_id, body.start_time,
         body.end_time, body.task_name, body.note),
    )
    return {"ok": True, "id": cur.lastrowid}


@router.put("/items/{item_id}")
def update_item(item_id: int, body: ItemUpdate):
    fields, params = [], []
    for col in ("category_id", "start_time", "end_time", "task_name", "note"):
        val = getattr(body, col)
        if val is not None:
            fields.append(f"{col} = ?")
            params.append(val)
    if not fields:
        raise HTTPException(422, "没有要更新的字段")
    params.append(item_id)
    cur = db.execute(
        f"UPDATE schedule_items SET {', '.join(fields)} WHERE id = ?", tuple(params)
    )
    if cur.rowcount == 0:
        raise HTTPException(404, f"时间槽 {item_id} 不存在")
    return {"ok": True}


@router.delete("/items/{item_id}")
def delete_item(item_id: int):
    cur = db.execute("DELETE FROM schedule_items WHERE id = ?", (item_id,))
    if cur.rowcount == 0:
        raise HTTPException(404, f"时间槽 {item_id} 不存在")
    return {"ok": True}


# ---------- 模板 ----------

class TemplateIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    copy_from_active: bool = True  # 新建时是否复制当前激活模板的时间槽


@router.get("/templates")
def list_templates():
    rows = db.query(
        """SELECT t.*, COUNT(i.id) AS item_count
           FROM schedule_templates t
           LEFT JOIN schedule_items i ON i.template_id = t.id
           GROUP BY t.id
           ORDER BY t.is_active DESC, t.created_at DESC"""
    )
    return [
        {
            "id": r["id"], "name": r["name"], "description": r["description"],
            "is_active": bool(r["is_active"]), "item_count": r["item_count"],
        }
        for r in rows
    ]


@router.post("/templates")
def create_template(body: TemplateIn):
    cur = db.execute(
        "INSERT INTO schedule_templates (name, description) VALUES (?, ?)",
        (body.name, body.description),
    )
    new_id = cur.lastrowid
    if body.copy_from_active:
        active = db.query_one("SELECT id FROM schedule_templates WHERE is_active = 1")
        if active:
            db.execute(
                """INSERT INTO schedule_items
                   (template_id, category_id, start_time, end_time, task_name, note, sort_order)
                   SELECT ?, category_id, start_time, end_time, task_name, note, sort_order
                   FROM schedule_items WHERE template_id = ?""",
                (new_id, active["id"]),
            )
    return {"ok": True, "id": new_id}


@router.post("/templates/{template_id}/activate")
def activate_template(template_id: int):
    if db.query_one("SELECT id FROM schedule_templates WHERE id = ?", (template_id,)) is None:
        raise HTTPException(404, f"模板 {template_id} 不存在")
    db.execute("UPDATE schedule_templates SET is_active = 0 WHERE is_active = 1")
    db.execute("UPDATE schedule_templates SET is_active = 1 WHERE id = ?", (template_id,))
    return {"ok": True}


@router.delete("/templates/{template_id}")
def delete_template(template_id: int):
    if db.query_one("SELECT is_active FROM schedule_templates WHERE id = ?", (template_id,)) is None:
        raise HTTPException(404, f"模板 {template_id} 不存在")
    if db.query_one("SELECT is_active FROM schedule_templates WHERE id = ?", (template_id,))["is_active"]:
        raise HTTPException(422, "不能删除当前激活的模板")
    db.execute("DELETE FROM schedule_templates WHERE id = ?", (template_id,))
    return {"ok": True}


# ---------- 分类 ----------

class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    color: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    icon: str = ""


@router.get("/categories")
def list_categories():
    rows = db.query("SELECT * FROM categories ORDER BY sort_order, id")
    return [
        {"id": r["id"], "name": r["name"], "color": r["color"], "icon": r["icon"]}
        for r in rows
    ]


@router.post("/categories")
def create_category(body: CategoryIn):
    try:
        cur = db.execute(
            "INSERT INTO categories (name, color, icon) VALUES (?, ?, ?)",
            (body.name, body.color, body.icon),
        )
    except Exception:
        raise HTTPException(422, f"分类「{body.name}」已存在")
    return {"ok": True, "id": cur.lastrowid}


@router.put("/categories/{category_id}")
def update_category(category_id: int, body: CategoryIn):
    try:
        cur = db.execute(
            "UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ?",
            (body.name, body.color, body.icon, category_id),
        )
    except Exception:
        raise HTTPException(422, f"分类名「{body.name}」已存在")
    if cur.rowcount == 0:
        raise HTTPException(404, f"分类 {category_id} 不存在")
    return {"ok": True}


@router.delete("/categories/{category_id}")
def delete_category(category_id: int):
    db.execute("DELETE FROM categories WHERE id = ?", (category_id,))
    return {"ok": True}
