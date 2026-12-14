# Linux 内核精进 · 每日一课（Kernel Mastery Daily）

一个**零大模型依赖、零构建依赖、离线秒开**的 Linux 系统原理与内核深度精进学习平台。围绕**「从 0 建立准确直觉 → 图文深入内核机制 → 动手交互实验 → 真实终端观测 → 情景自测 → 艾宾浩斯抗遗忘复习」**打造完整专家成长闭环。

## 核心特性

- **零大模型依赖 & 零费用**：全部深度文章、主题自适应 SVG 架构图与交互式原理模拟器离线内置，内容体系连贯、表述精准无幻觉。
- **60 天 Linux 专家全景路线图**：涵盖硬件启动、特权级、系统调用、进程调度、中断、虚拟/物理内存、VFS 与块 I/O、网络协议栈、并发锁与 RCU、容器底层与 eBPF 六大阶段。首批 **Day 1 – Day 10** 深度图文精讲与 10 套交互式内核模拟器已完整上线，后续可按 [`docs/LESSON-TEMPLATE.md`](./docs/LESSON-TEMPLATE.md) 无缝扩充。
- **每日按天解锁 + 自由预习切换**：默认按开始日期每天解锁 1 篇（防浮躁、重消化），也可一键开启自由预习模式提前阅读。
- **10 套交互式内核原理模拟器**：覆盖启动步进、Ring 0/3 硬件拦截、`read()` 系统调用穿层、`task_struct` 进程/线程对比、COW 写时复制、CFS 红黑树 `vruntime`、中断上下半部、进程状态机 & `kill -9` 测试、48 位四级页表与 TLB 计算器、伙伴系统拆分与合并。
- **全套学习闭环**：WSL/Linux 安全只读验证实验（一键复制）、每课情景自测题、艾宾浩斯遗忘曲线主动回忆闪卡（+1/+3/+7/+15/+30 天）、本地学习笔记（支持导出 Markdown）、28 天学习热力图与 JSON 跨设备进度备份。
- **每日自动推送（GitHub Actions）**：每天北京时间 08:30 自动通过**邮箱 SMTP / 飞书 / 钉钉 / 企业微信**推送今日课程核心摘要与直达阅读链接，同时支持 `.ics` 系统日历提醒与 RSS (`feed.xml`) 订阅。

---

## 快速开始（本地运行）

### 方式 A：直接双击打开（最简单）
直接用 Chrome / Edge 双击打开 `index.html` 即可完整使用全部功能！

### 方式 B：一键启动本地 PowerShell HTTP 服务（零 Node / Python 依赖）
在项目根目录运行：

```powershell
.\scripts\serve.ps1
```

自动启动在 `http://127.0.0.1:8765/` 并打开浏览器。

---

## 一键部署到 GitHub Pages（电脑手机随时看）

1. 在 GitHub 创建一个新仓库（如 `linux-mastery`），将本项目推送至 `main` 分支：
   ```powershell
   git init
   git add .
   git commit -m "Initial commit: Linux Mastery Daily platform"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/linux-mastery.git
   git push -u origin main
   ```
2. 进入 GitHub 仓库 → **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 推送后 `.github/workflows/deploy-pages.yml` 会自动发布你的专属学习网站，并自动生成 `feed.xml` RSS 订阅源。

---

## 开启 GitHub Actions 每日定时推送（08:30 北京时间）

进入仓库 **Settings → Secrets and variables → Actions**：

### 1. 在 **Variables** 标签页配置（可选但推荐）
| 变量名 | 示例值 | 说明 |
| --- | --- | --- |
| `START_DATE` | `2026-12-14` | 你的 Day 1 开始学习日期（决定每天推送第几课） |
| `SITE_URL` | `https://<用户名>.github.io/linux-mastery` | 你的 GitHub Pages 网址（用于推送卡片直达链接） |

### 2. 在 **Secrets** 标签页任选以下一种或多种推送通道配置

- **Telegram 机器人（最推荐：官方免费、无限条数、带一键直达文章按钮）**：
  1. 在 Telegram 搜索 **`@BotFather`**，发送 `/newbot`，按提示起名即可拿到 **`TELEGRAM_BOT_TOKEN`**（形如 `123456:ABC-DEF...`）。
  2. **重要**：搜索并打开你刚创建的机器人，点击 **`Start`** 给它发任意一条消息（激活对话权限）。
  3. 在 Telegram 搜索 **`@userinfobot`**（或 `@RawDataBot`），发送任意消息即可拿到你的数字 ID **`TELEGRAM_CHAT_ID`**。
  4. 将 `TELEGRAM_BOT_TOKEN` 和 `TELEGRAM_CHAT_ID` 填入 GitHub 仓库 Secrets 即可！
- **个人微信推送（PushPlus / Server酱，可选）**：
  - `PUSHPLUS_TOKEN`（微信扫码登录 pushplus.plus 获取）
  - `SERVERCHAN_SENDKEY`（微信扫码登录 sct.ftqq.com 获取）
- **邮箱 SMTP 推送**：
  - `SMTP_HOST`（如 QQ 邮箱 `smtp.qq.com`、Gmail `smtp.gmail.com`、Outlook `smtp.office365.com`）
  - `SMTP_PORT`（SSL 通常 `465`，STARTTLS 通常 `587`）
  - `SMTP_USER`（发件邮箱账号）
  - `SMTP_PASS`（邮箱授权码 / App Password）
  - `MAIL_TO`（收件邮箱，支持逗号分隔多个）
- **飞书机器人 Webhook**：
  - `FEISHU_WEBHOOK_URL`
- **钉钉机器人 Webhook**：
  - `DINGTALK_WEBHOOK_URL`
  - `DINGTALK_SECRET`（若开启加签安全设置）
- **企业微信机器人 Webhook**：
  - `WECOM_WEBHOOK_URL`

配置完毕后，进入仓库 **Actions → Daily Linux Mastery Push → Run workflow** 即可立即手动触发一次测试推送！
