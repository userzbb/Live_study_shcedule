"""首次启动写入默认数据：6 个分类 + 「考研日常 v1」模板（13 个时间槽）。"""
import sqlite3

CATEGORIES = [
    # (name, color, icon, sort_order)
    ("数学",   "#4A90D9", "📐",  1),
    ("英语",   "#50B86E", "🧠",  2),
    ("政治",   "#D94A4A", "🏛️", 3),
    ("专业课", "#9B59B6", "📖",  4),
    ("休息",   "#888888", "☕",  5),
    ("复盘",   "#D9A74A", "📋",  6),
]

# (start, end, task_name, category_name)
TEMPLATE_ITEMS = [
    ("08:00", "08:30", "英语单词",           "英语"),
    ("08:30", "10:30", "数学（上午场）",     "数学"),
    ("10:30", "10:45", "课间休息",           "休息"),
    ("10:45", "12:30", "数学（上午场·续）",  "数学"),
    ("12:30", "14:00", "午餐 / 午休",        "休息"),
    ("14:00", "16:00", "专业课（第一场）",   "专业课"),
    ("16:00", "16:15", "课间休息",           "休息"),
    ("16:15", "18:00", "英语阅读 / 真题",    "英语"),
    ("18:00", "20:00", "晚餐 / 晚休",        "休息"),
    ("20:00", "21:30", "专业课（第二场）",   "专业课"),
    ("21:30", "22:30", "政治（网课 / 刷题）", "政治"),
    ("22:30", "23:15", "数学错题复盘",       "数学"),
    ("23:15", "23:30", "当日复盘 / 明日计划", "复盘"),
]


def seed_if_empty(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT COUNT(*) FROM categories").fetchone()[0] > 0:
        return

    for name, color, icon, sort in CATEGORIES:
        conn.execute(
            "INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)",
            (name, color, icon, sort),
        )
    cat_ids = {
        row["name"]: row["id"]
        for row in conn.execute("SELECT id, name FROM categories").fetchall()
    }

    cur = conn.execute(
        "INSERT INTO schedule_templates (name, description, is_active) VALUES (?, ?, 1)",
        ("考研日常 v1", "8:00-23:30 · 午休 12:30-14:00 · 晚休 18:00-20:00"),
    )
    template_id = cur.lastrowid

    for sort, (start, end, task, cat) in enumerate(TEMPLATE_ITEMS, start=1):
        conn.execute(
            """INSERT INTO schedule_items
               (template_id, category_id, start_time, end_time, task_name, sort_order)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (template_id, cat_ids[cat], start, end, task, sort),
        )
