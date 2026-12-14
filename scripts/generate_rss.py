#!/usr/bin/env python3
"""生成零依赖 RSS 2.0 订阅文件 feed.xml，供任意 RSS 阅读器订阅每日课程。"""

from __future__ import annotations

import datetime
import email.utils
import html
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS_DIR = ROOT / "data" / "lessons"
OUT_FILE = ROOT / "feed.xml"


def load_all_lessons() -> list[dict]:
    items = []
    for path in sorted(LESSONS_DIR.glob("day-*.js")):
        raw = path.read_text(encoding="utf-8")
        obj = json.loads(raw[raw.find("{") : raw.rfind("}") + 1])
        items.append(obj)
    return sorted(items, key=lambda x: x["day"])


def main() -> None:
    base = os.environ.get("SITE_URL", "").strip().rstrip("/")
    if not base:
        repo = os.environ.get("GITHUB_REPOSITORY", "")
        if "/" in repo:
            owner, name = repo.split("/", 1)
            base = f"https://{owner}.github.io/{name}"
        else:
            base = "https://example.github.io/linux-mastery"

    start_str = os.environ.get("START_DATE", "").strip()
    start_dt = (
        datetime.date.fromisoformat(start_str)
        if start_str
        else datetime.date.today()
    )

    lessons = load_all_lessons()
    rss_items = []
    for l in reversed(lessons):
        pub_date = datetime.datetime.combine(
            start_dt + datetime.timedelta(days=l["day"] - 1),
            datetime.time(8, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=8))),
        )
        link = f"{base}/#lesson/{l['day']}"
        desc_lines = [l["subtitle"], "", "核心要点："] + [f"• {k}" for k in l.get("keyTakeaways", [])]
        rss_items.append(
            f"""    <item>
      <title>{html.escape(f"Day {l['day']:02d}：{l['title']}")}</title>
      <link>{html.escape(link)}</link>
      <guid isPermaLink="true">{html.escape(link)}</guid>
      <pubDate>{email.utils.format_datetime(pub_date)}</pubDate>
      <description>{html.escape(chr(10).join(desc_lines))}</description>
    </item>"""
        )

    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Linux 内核精进 · 每日一课</title>
    <link>{html.escape(base)}</link>
    <description>由浅入深、图文并茂的 Linux 系统原理与内核深度精进每日课程（零大模型依赖）</description>
    <language>zh-CN</language>
{chr(10).join(rss_items)}
  </channel>
</rss>
"""
    OUT_FILE.write_text(xml, encoding="utf-8")
    print(f"已生成 {OUT_FILE}（共 {len(lessons)} 篇课程）")


if __name__ == "__main__":
    main()
