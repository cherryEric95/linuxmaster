#!/usr/bin/env python3
"""
Linux 内核精进 · 每日自动推送引擎（零外部依赖、零大模型调用）
仅使用 Python 3 标准库，支持：
  1. Telegram Bot 推送（原生 HTML 卡片 + 内联跳转按钮，推荐！）
  2. PushPlus / Server酱（个人微信直推）
  3. SMTP 邮箱推送（精美 HTML 日报）
  4. 飞书 / 钉钉 / 企业微信机器人 Webhook
"""

from __future__ import annotations

import base64
import datetime
import hashlib
import hmac
import html
import json
import os
import smtplib
import ssl
import sys
import time
import urllib.parse
import urllib.request
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS_DIR = ROOT / "data" / "lessons"
CST = datetime.timezone(datetime.timedelta(hours=8))


def load_lesson(day: int) -> dict | None:
    path = LESSONS_DIR / f"day-{day:02d}.js"
    if not path.exists():
        return None
    raw = path.read_text(encoding="utf-8")
    start = raw.find("{")
    end = raw.rfind("}")
    if start == -1 or end == -1:
        raise ValueError(f"无法解析课程 JSON: {path}")
    return json.loads(raw[start : end + 1])


def list_published_days() -> list[int]:
    days = []
    for f in LESSONS_DIR.glob("day-*.js"):
        try:
            days.append(int(f.stem.split("-")[1]))
        except ValueError:
            pass
    return sorted(days)


def resolve_today_day() -> int:
    override = os.environ.get("OVERRIDE_DAY", "").strip()
    if override.isdigit():
        return int(override)

    today = datetime.datetime.now(CST).date()
    start_str = os.environ.get("START_DATE", "").strip()
    if start_str:
        start_date = datetime.date.fromisoformat(start_str)
    else:
        start_date = today

    elapsed = (today - start_date).days
    return max(1, elapsed + 1)


def http_post_json(url: str, payload: dict) -> str:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="replace")


def build_lesson_url(day: int) -> str:
    base = os.environ.get("SITE_URL", "").strip().rstrip("/")
    if not base:
        repo = os.environ.get("GITHUB_REPOSITORY", "")
        if "/" in repo:
            owner, name = repo.split("/", 1)
            base = f"https://{owner}.github.io/{name}"
        else:
            base = "http://127.0.0.1:8765"
    return f"{base}/#lesson/{day}"


def send_email(lesson: dict, url: str) -> None:
    host = os.environ.get("SMTP_HOST", "").strip()
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASS", "").strip()
    mail_to = os.environ.get("MAIL_TO", "").strip()
    port = int(os.environ.get("SMTP_PORT", "465").strip() or "465")

    if not all([host, user, password, mail_to]):
        return

    day_str = f"Day {lesson['day']:02d}"
    subject = f"[Linux 内核精进] {day_str}：{lesson['title']}"
    takeaways_html = "".join(
        f"<li style='margin-bottom:6px;line-height:1.6'>{html.escape(k)}</li>"
        for k in lesson.get("keyTakeaways", [])
    )
    tags_html = " ".join(
        f"<span style='display:inline-block;padding:2px 8px;border-radius:99px;background:#eef5f4;color:#0f766e;font-size:12px;margin-right:4px'>#{html.escape(t)}</span>"
        for t in lesson.get("tags", [])
    )

    body_html = f"""
    <div style="font-family:'Microsoft YaHei',-apple-system,sans-serif;max-width:640px;margin:0 auto;padding:24px;background:#f6f7f5;color:#182026;">
      <div style="background:#ffffff;border:1px solid #dde3de;border-radius:14px;padding:28px;">
        <div style="font-size:12px;color:#0f766e;font-weight:700;letter-spacing:0.06em;">LINUX 内核精进 · 今日一课 · {day_str}</div>
        <h1 style="margin:10px 0 8px;font-size:22px;line-height:1.35;">{html.escape(lesson['title'])}</h1>
        <p style="margin:0 0 14px;color:#4a5562;font-size:15px;line-height:1.65;">{html.escape(lesson['subtitle'])}</p>
        <div style="margin-bottom:18px;">{tags_html}</div>
        <div style="background:#eef1ee;border-radius:10px;padding:16px 18px;margin-bottom:22px;">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px;color:#182026;">🎯 今日核心掌握要点（阅读约 {lesson.get('readMinutes', 20)} 分钟）：</div>
          <ul style="margin:0;padding-left:18px;font-size:14px;color:#2c3640;">{takeaways_html}</ul>
        </div>
        <a href="{html.escape(url)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;">打开图文交互课程 →</a>
        <p style="margin:20px 0 0;font-size:12px;color:#6f7c8a;">提示：内含自定义 SVG 架构图、交互式原理模拟器、WSL 动手实验与掌握度自测题。</p>
      </div>
    </div>
    """

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = user
    msg["To"] = mail_to
    msg.attach(MIMEText(f"{subject}\n\n{lesson['subtitle']}\n\n立即学习：{url}", "plain", "utf-8"))
    msg.attach(MIMEText(body_html, "html", "utf-8"))

    context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=context, timeout=20) as server:
            server.login(user, password)
            server.sendmail(user, [x.strip() for x in mail_to.split(",")], msg.as_string())
    else:
        with smtplib.SMTP(host, port, timeout=20) as server:
            server.starttls(context=context)
            server.login(user, password)
            server.sendmail(user, [x.strip() for x in mail_to.split(",")], msg.as_string())
    print(f"[Email] 已发送 {day_str} 至 {mail_to}")


def send_feishu(lesson: dict, url: str) -> None:
    webhook = os.environ.get("FEISHU_WEBHOOK_URL", "").strip()
    if not webhook:
        return
    day_str = f"Day {lesson['day']:02d}"
    bullets = "\n".join(f"• {k}" for k in lesson.get("keyTakeaways", []))
    payload = {
        "msg_type": "interactive",
        "card": {
            "header": {
                "template": "turquoise",
                "title": {"tag": "plain_text", "content": f"🐧 Linux 内核精进 · {day_str}"},
            },
            "elements": [
                {
                    "tag": "markdown",
                    "content": f"**{lesson['title']}**\n\n{lesson['subtitle']}\n\n**🎯 今日掌握要点：**\n{bullets}",
                },
                {
                    "tag": "action",
                    "actions": [
                        {
                            "tag": "button",
                            "text": {"tag": "plain_text", "content": f"开始精读（约 {lesson.get('readMinutes', 20)} 分钟）→"},
                            "type": "primary",
                            "url": url,
                        }
                    ],
                },
            ],
        },
    }
    resp = http_post_json(webhook, payload)
    print(f"[Feishu] 推送结果: {resp}")


def send_dingtalk(lesson: dict, url: str) -> None:
    webhook = os.environ.get("DINGTALK_WEBHOOK_URL", "").strip()
    if not webhook:
        return
    secret = os.environ.get("DINGTALK_SECRET", "").strip()
    if secret:
        timestamp = str(round(time.time() * 1000))
        sign_str = f"{timestamp}\n{secret}".encode("utf-8")
        digest = hmac.new(secret.encode("utf-8"), sign_str, digestmod=hashlib.sha256).digest()
        sign = urllib.parse.quote_plus(base64.b64encode(digest))
        sep = "&" if "?" in webhook else "?"
        webhook = f"{webhook}{sep}timestamp={timestamp}&sign={sign}"

    day_str = f"Day {lesson['day']:02d}"
    bullets = "\n".join(f"- {k}" for k in lesson.get("keyTakeaways", []))
    payload = {
        "msgtype": "markdown",
        "markdown": {
            "title": f"Linux 内核精进 {day_str}",
            "text": (
                f"### 🐧 Linux 内核精进 · {day_str}\n\n"
                f"**{lesson['title']}**\n\n"
                f"> {lesson['subtitle']}\n\n"
                f"**今日核心要点：**\n{bullets}\n\n"
                f"👉 [打开图文交互课程（约 {lesson.get('readMinutes', 20)} 分钟）]({url})"
            ),
        },
    }
    resp = http_post_json(webhook, payload)
    print(f"[DingTalk] 推送结果: {resp}")


def send_telegram(lesson: dict, url: str) -> None:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat_id:
        return

    day_str = f"Day {lesson['day']:02d}"
    takeaways = "\n".join(f"• {html.escape(k)}" for k in lesson.get("keyTakeaways", []))
    tags = " ".join(f"#{html.escape(t.replace(' ', '_').replace('/', '_'))}" for t in lesson.get("tags", []))
    text = (
        f"🐧 <b>Linux 内核精进 · {day_str}</b>\n"
        f"<b>{html.escape(lesson['title'])}</b>\n\n"
        f"<i>{html.escape(lesson['subtitle'])}</i>\n\n"
        f"🎯 <b>今日核心掌握要点</b>（约 {lesson.get('readMinutes', 20)} 分钟）：\n"
        f"{takeaways}\n\n"
        f"{tags}"
    )

    api_url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": False,
        "reply_markup": {
            "inline_keyboard": [
                [{"text": f"📖 打开 {day_str} 图文交互课程 →", "url": url}]
            ]
        },
    }
    resp = http_post_json(api_url, payload)
    print(f"[Telegram] 推送结果: {resp}")


def send_pushplus(lesson: dict, url: str) -> None:
    token = os.environ.get("PUSHPLUS_TOKEN", "").strip()
    if not token:
        return

    day_str = f"Day {lesson['day']:02d}"
    takeaways_html = "".join(
        f"<li style='margin-bottom:6px'>{html.escape(k)}</li>"
        for k in lesson.get("keyTakeaways", [])
    )
    content = (
        f"<h3>{html.escape(lesson['title'])}</h3>"
        f"<p style='color:#555'>{html.escape(lesson['subtitle'])}</p>"
        f"<p><b>🎯 今日核心要点（约 {lesson.get('readMinutes', 20)} 分钟）：</b></p>"
        f"<ul>{takeaways_html}</ul>"
        f"<p><a href='{html.escape(url)}'>👉 点击打开图文交互课程与模拟器</a></p>"
    )
    payload = {
        "token": token,
        "title": f"Linux 内核精进 · {day_str}：{lesson['title']}",
        "content": content,
        "template": "html",
    }
    resp = http_post_json("https://www.pushplus.plus/send", payload)
    print(f"[PushPlus] 推送结果: {resp}")


def send_serverchan(lesson: dict, url: str) -> None:
    sendkey = os.environ.get("SERVERCHAN_SENDKEY", "").strip()
    if not sendkey:
        return

    day_str = f"Day {lesson['day']:02d}"
    bullets = "\n".join(f"- {k}" for k in lesson.get("keyTakeaways", []))
    desp = (
        f"**{lesson['title']}**\n\n"
        f"> {lesson['subtitle']}\n\n"
        f"### 🎯 今日核心掌握要点\n{bullets}\n\n"
        f"👉 [打开图文交互课程（约 {lesson.get('readMinutes', 20)} 分钟）]({url})"
    )
    api_url = f"https://sctapi.ftqq.com/{urllib.parse.quote(sendkey)}.send"
    data = urllib.parse.urlencode({"title": f"Linux 内核精进 {day_str}：{lesson['title']}", "desp": desp}).encode("utf-8")
    req = urllib.request.Request(api_url, data=data, method="POST")
    with urllib.request.urlopen(req, timeout=20) as resp:
        print(f"[ServerChan] 推送结果: {resp.read().decode('utf-8', errors='replace')}")


def send_wecom(lesson: dict, url: str) -> None:
    webhook = os.environ.get("WECOM_WEBHOOK_URL", "").strip()
    if not webhook:
        return
    day_str = f"Day {lesson['day']:02d}"
    bullets = "\n".join(f"> - {k}" for k in lesson.get("keyTakeaways", []))
    payload = {
        "msgtype": "markdown",
        "markdown": {
            "content": (
                f"## 🐧 Linux 内核精进 · {day_str}\n"
                f"**{lesson['title']}**\n"
                f"{lesson['subtitle']}\n\n"
                f"{bullets}\n\n"
                f"[点击开始今日精读 →]({url})"
            )
        },
    }
    resp = http_post_json(webhook, payload)
    print(f"[WeCom] 推送结果: {resp}")


def main() -> int:
    published = list_published_days()
    if not published:
        print("未找到任何已上线课程文件！", file=sys.stderr)
        return 1

    target_day = resolve_today_day()
    if target_day > published[-1]:
        # 循环推送最新或提醒扩充课程
        print(f"今日计划 Day {target_day} 超过当前已上线最大天数 Day {published[-1]}，本次推送 Day {published[-1]}。")
        target_day = published[-1]

    lesson = load_lesson(target_day)
    if not lesson:
        print(f"未找到 Day {target_day} 课程文件。", file=sys.stderr)
        return 1

    url = build_lesson_url(target_day)
    print(f"准备推送 Day {target_day:02d}：《{lesson['title']}》 -> {url}")

    configured = any(
        [
            all(os.environ.get(k) for k in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID")),
            bool(os.environ.get("PUSHPLUS_TOKEN")),
            bool(os.environ.get("SERVERCHAN_SENDKEY")),
            all(os.environ.get(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_TO")),
            bool(os.environ.get("FEISHU_WEBHOOK_URL")),
            bool(os.environ.get("DINGTALK_WEBHOOK_URL")),
            bool(os.environ.get("WECOM_WEBHOOK_URL")),
        ]
    )
    if not configured:
        print("提示：尚未配置任何推送 Secrets（Telegram / PushPlus / Server酱 / SMTP / 飞书 / 钉钉 / 企业微信），执行干跑预览成功。")
        return 0

    send_telegram(lesson, url)
    send_pushplus(lesson, url)
    send_serverchan(lesson, url)
    send_email(lesson, url)
    send_feishu(lesson, url)
    send_dingtalk(lesson, url)
    send_wecom(lesson, url)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
