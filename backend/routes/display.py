"""展示端只读 API（OBS 浏览器源用）。"""
from datetime import datetime

from fastapi import APIRouter, HTTPException

from backend import db

router = APIRouter(prefix="/api", tags=["display"])


def _now() -> datetime:
    return datetime.now()


def _today() -> str:
    return _now().strftime("%Y-%m-%d")


def _row_to_item(row) -> dict:
    return {
        "item_id": row["item_id"],
        "start_time": row["start_time"],
        "end_time": row["end_time"],
        "task_name": row["task_name"],
        "note": row["note"],
        "category": {
            "id": row["category_id"],
            "name": row["category_name"],
            "color": row["category_color"],
            "icon": row["category_icon"],
        }
        if row["category_id"] is not None
        else None,
        # 今日打卡状态（懒生成：无记录 = pending）
        "status": row["status"] or "pending",
        "actual_start": row["actual_start"],
        "actual_end": row["actual_end"],
    }


_ITEMS_SQL = """
SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
       c.id AS category_id, c.name AS category_name,
       c.color AS category_color, c.icon AS category_icon,
       r.status, r.actual_start, r.actual_end
FROM schedule_items i
LEFT JOIN categories c ON c.id = i.category_id
LEFT JOIN daily_records r
       ON r.schedule_item_id = i.id AND r.record_date = ?
WHERE i.template_id = ?
ORDER BY i.start_time
"""


def _active_template_with_items() -> dict:
    tpl = db.query_one("SELECT * FROM schedule_templates WHERE is_active = 1")
    if tpl is None:
        raise HTTPException(404, "没有激活的模板，请先在管理端创建")
    items = db.query(_ITEMS_SQL, (_today(), tpl["id"]))
    return {
        "template": {"id": tpl["id"], "name": tpl["name"], "description": tpl["description"]},
        "date": _today(),
        "items": [_row_to_item(r) for r in items],
    }


@router.get("/template/active")
def get_active_template():
    return _active_template_with_items()


@router.get("/records/today")
def get_today_records():
    """模板 items + 今日打卡状态合并后的列表（display 端一次拉全）。"""
    return _active_template_with_items()


@router.get("/now")
def get_now():
    n = _now()
    return {"iso": n.isoformat(), "date": _today(), "time": n.strftime("%H:%M:%S")}
