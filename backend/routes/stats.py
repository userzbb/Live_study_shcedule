"""统计 API：今日统计 + 历史统计。"""
from datetime import datetime, timedelta

from fastapi import APIRouter, Query

from backend import db
from backend.routes.display import _active_template_with_items

router = APIRouter(prefix="/api", tags=["stats"])

# 不计入学习时长的分类（休息类）
_EXCLUDED_CATEGORIES = {"休息"}


def _hhmm_to_minutes(t: str) -> int:
    h, m = t.split(":")
    return int(h) * 60 + int(m)


@router.get("/stats/today")
def today_stats():
    data = _active_template_with_items()
    items = data["items"]

    planned = 0
    for it in items:
        if it["category"] and it["category"]["name"] in _EXCLUDED_CATEGORIES:
            continue
        planned += _hhmm_to_minutes(it["end_time"]) - _hhmm_to_minutes(it["start_time"])

    completed = sum(1 for it in items if it["status"] == "completed")
    skipped = sum(1 for it in items if it["status"] == "skipped")
    in_progress = sum(1 for it in items if it["status"] == "in_progress")

    actual = 0
    for it in items:
        if it["status"] == "completed" and it["actual_start"] and it["actual_end"]:
            try:
                s = datetime.fromisoformat(it["actual_start"])
                e = datetime.fromisoformat(it["actual_end"])
                actual += max(0, int((e - s).total_seconds() // 60))
            except ValueError:
                pass

    study_total = sum(
        1 for it in items
        if it["category"] and it["category"]["name"] not in _EXCLUDED_CATEGORIES
    )
    return {
        "date": data["date"],
        "planned_minutes": planned,
        "actual_minutes": actual,
        "completed": completed,
        "skipped": skipped,
        "in_progress": in_progress,
        "study_total": study_total,
        "done_of_total": f"{completed}/{study_total}",
    }


@router.get("/history")
def history(days: int = Query(30, ge=1, le=365)):
    since = (datetime.now() - timedelta(days=days - 1)).strftime("%Y-%m-%d")
    rows = db.query(
        """SELECT record_date,
                  SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
                  SUM(CASE WHEN status = 'skipped'   THEN 1 ELSE 0 END) AS skipped,
                  COUNT(*) AS total
           FROM daily_records
           WHERE record_date >= ?
           GROUP BY record_date
           ORDER BY record_date DESC""",
        (since,),
    )
    return {
        "days": days,
        "records": [
            {
                "date": r["record_date"],
                "completed": r["completed"],
                "skipped": r["skipped"],
                "total": r["total"],
            }
            for r in rows
        ],
    }
