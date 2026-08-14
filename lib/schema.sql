-- 直播学习作息表 DDL
CREATE TABLE IF NOT EXISTS categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL UNIQUE,
    color       TEXT    NOT NULL,                  -- #RRGGBB
    icon        TEXT    DEFAULT '',
    sort_order  INTEGER DEFAULT 0,
    created_at  TEXT    DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS schedule_templates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    description TEXT    DEFAULT '',
    is_active   INTEGER DEFAULT 0,
    created_at  TEXT    DEFAULT (datetime('now','localtime')),
    updated_at  TEXT    DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS schedule_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id  INTEGER NOT NULL,
    category_id  INTEGER,
    start_time   TEXT    NOT NULL,                 -- "08:00" HH:MM
    end_time     TEXT    NOT NULL,
    task_name    TEXT    NOT NULL,
    note         TEXT    DEFAULT '',
    sort_order   INTEGER DEFAULT 0,
    FOREIGN KEY (template_id) REFERENCES schedule_templates(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_items_template ON schedule_items(template_id, start_time);

CREATE TABLE IF NOT EXISTS daily_records (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    record_date        TEXT    NOT NULL,           -- "2026-08-15"
    schedule_item_id   INTEGER,
    category_id        INTEGER,
    task_name_snapshot TEXT    NOT NULL,
    planned_start      TEXT,
    planned_end        TEXT,
    actual_start       TEXT,                       -- ISO8601
    actual_end         TEXT,
    status             TEXT    NOT NULL DEFAULT 'pending'
                       CHECK(status IN ('pending','in_progress','completed','skipped','partial')),
    note               TEXT    DEFAULT '',
    created_at         TEXT    DEFAULT (datetime('now','localtime')),
    updated_at         TEXT    DEFAULT (datetime('now','localtime')),
    FOREIGN KEY (schedule_item_id) REFERENCES schedule_items(id) ON DELETE SET NULL,
    FOREIGN KEY (category_id)      REFERENCES categories(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_records_date   ON daily_records(record_date);
CREATE INDEX IF NOT EXISTS idx_records_status ON daily_records(record_date, status);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_record_per_day
    ON daily_records(record_date, schedule_item_id)
    WHERE schedule_item_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS app_meta (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT DEFAULT (datetime('now','localtime'))
);
